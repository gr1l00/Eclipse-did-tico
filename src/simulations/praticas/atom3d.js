import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createSafeResizeObserver } from '../../shared/ui/canvasDpr.js';
import {
  getQualityProfile,
  isLightMode,
  isReducedMotion,
  onPerfChange,
} from '../../shared/ui/performanceTier.js';
import {
  attachContextLossHandlers,
  createSafeWebGLRenderer,
  disposeObject3D,
  disposeRenderer,
} from '../../shared/ui/webgl.js';

function makeSurfaceMaterial(light, opts) {
  if (light) {
    const lambertOpts = {
      color: opts.color,
      transparent: opts.transparent ?? false,
      opacity: opts.opacity ?? 1,
      side: opts.side ?? THREE.FrontSide,
    };
    if (opts.emissive !== undefined) {
      lambertOpts.emissive = opts.emissive;
      lambertOpts.emissiveIntensity = opts.emissiveIntensity ?? 1;
    }
    return new THREE.MeshLambertMaterial(lambertOpts);
  }
  return new THREE.MeshStandardMaterial(opts);
}

/**
 * Modelos Atômicos 3D (Builder, Dalton, Thomson, Rutherford com partículas alfa, Bohr com salto quântico).
 */
export function mountAtom3D(container, options = {}) {
  const width = container.clientWidth || 560;
  const height = 340;

  const safe = createSafeWebGLRenderer(THREE);
  if (!safe) {
    throw new Error('WebGL 2 indisponível para a cena atômica 3D.');
  }
  const { renderer } = safe;
  renderer.setSize(width, height);
  container.replaceChildren(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x091120);

  const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
  camera.position.set(0, 1.8, 7.2);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = !isReducedMotion();
  controls.dampingFactor = 0.07;
  controls.enablePan = false;
  controls.minDistance = 3.8;
  controls.maxDistance = 13;

  scene.add(new THREE.AmbientLight(0xe2e8f0, 0.72));
  const key = new THREE.DirectionalLight(0xffffff, 1.35);
  key.position.set(4, 6, 6);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x38bdf8, 0.75);
  rim.position.set(-5, -3, -4);
  scene.add(rim);

  const world = new THREE.Group();
  scene.add(world);

  const tempObj = new THREE.Object3D();
  let animEntries = [];
  let photonMesh = null;
  let photonState = null;
  let lastBuiltLight = isLightMode();
  let active = true;
  let contextLost = false;
  let disposed = false;
  let rafId = null;
  const start = performance.now();

  let state = {
    mode: 'builder',
    protons: 6,
    neutrons: 6,
    electrons: 6,
    bohrLevel: 1,
    daltonDemo: 'reaction',
    thomsonField: false,
    cloudOrbital: '1s',
  };

  function clearWorld() {
    disposeObject3D(world);
    world.clear();
    animEntries = [];
    photonMesh = null;
  }

  function addNucleus(protons, neutrons, light, protonMat, neutronMat) {
    const total = protons + neutrons;
    const nucGroup = new THREE.Group();
    const rSphere = total > 24 ? 0.16 : total > 10 ? 0.19 : 0.23;
    const spread = total === 1 ? 0 : Math.min(0.68, 0.18 + Math.cbrt(total) * 0.22);
    const geo = new THREE.SphereGeometry(rSphere, light ? 9 : 14, light ? 7 : 12);

    const pCoords = [];
    const nCoords = [];
    let pLeft = protons;
    let nLeft = neutrons;
    for (let i = 0; i < total; i += 1) {
      const isP = pLeft > 0 && (nLeft === 0 || i % 2 === 0);
      if (isP) pLeft -= 1;
      else nLeft -= 1;

      let x = 0;
      let y = 0;
      let z = 0;
      if (total > 1) {
        // Distribuição esférica Fibonacci em 3D
        const fy = 1 - ((i + 0.5) / total) * 2;
        const rad = Math.sqrt(Math.max(0, 1 - fy * fy));
        const theta = i * 2.39996;
        const shellR = spread * Math.cbrt((i + 1) / total);
        x = Math.cos(theta) * rad * shellR;
        y = fy * shellR;
        z = Math.sin(theta) * rad * shellR;
      }
      if (isP) pCoords.push([x, y, z]);
      else nCoords.push([x, y, z]);
    }

    if (pCoords.length > 0) {
      const pInst = new THREE.InstancedMesh(geo, protonMat, pCoords.length);
      for (let i = 0; i < pCoords.length; i += 1) {
        tempObj.position.set(pCoords[i][0], pCoords[i][1], pCoords[i][2]);
        tempObj.scale.set(1, 1, 1);
        tempObj.rotation.set(0, 0, 0);
        tempObj.updateMatrix();
        pInst.setMatrixAt(i, tempObj.matrix);
      }
      pInst.instanceMatrix.needsUpdate = true;
      nucGroup.add(pInst);
    }

    if (nCoords.length > 0) {
      const nInst = new THREE.InstancedMesh(geo, neutronMat, nCoords.length);
      for (let i = 0; i < nCoords.length; i += 1) {
        tempObj.position.set(nCoords[i][0], nCoords[i][1], nCoords[i][2]);
        tempObj.scale.set(1, 1, 1);
        tempObj.rotation.set(0, 0, 0);
        tempObj.updateMatrix();
        nInst.setMatrixAt(i, tempObj.matrix);
      }
      nInst.instanceMatrix.needsUpdate = true;
      nucGroup.add(nInst);
    }

    world.add(nucGroup);
    animEntries.push({ kind: 'nucleus', obj: nucGroup });
  }

  function rebuild() {
    clearWorld();
    const light = isLightMode();
    lastBuiltLight = light;
    const { mode, protons, neutrons, electrons, bohrLevel } = state;

    const protonMat = makeSurfaceMaterial(light, { color: 0xef4444, roughness: 0.28, metalness: 0.1 });
    const neutronMat = makeSurfaceMaterial(light, { color: 0x94a3b8, roughness: 0.35, metalness: 0.15 });
    const electronMat = makeSurfaceMaterial(light, {
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.7,
      roughness: 0.2,
    });

    const torusSegs = light ? 36 : 64;
    const smallW = light ? 8 : 12;
    const smallH = light ? 6 : 10;

    if (mode === 'builder') {
      addNucleus(protons, neutrons, light, protonMat, neutronMat);

      let rem = electrons;
      const capacities = [2, 8, 8];
      const radii = [1.4, 2.15, 2.85];
      const tilts = [
        [0.42, 0.2, 0],
        [-0.55, 0.6, 0.35],
        [0.85, -0.45, -0.25],
      ];
      const eGeo = new THREE.SphereGeometry(0.11, smallW, smallH);

      capacities.forEach((cap, sIdx) => {
        const count = Math.min(cap, rem);
        rem -= count;
        const r = radii[sIdx];
        const ringGroup = new THREE.Group();
        ringGroup.rotation.set(...tilts[sIdx]);

        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(r, 0.014, 6, torusSegs),
          new THREE.MeshBasicMaterial({
            color: count > 0 ? 0x64748b : 0x1e293b,
            transparent: true,
            opacity: count > 0 ? 0.6 : 0.25,
          }),
        );
        ringGroup.add(ring);

        if (count > 0) {
          const eInst = new THREE.InstancedMesh(eGeo, electronMat, count);
          ringGroup.add(eInst);
          animEntries.push({
            kind: 'orbitInstanced',
            mesh: eInst,
            count,
            r,
            speed: (sIdx % 2 === 0 ? 1 : -1) * (1.2 - sIdx * 0.25),
          });
        }
        world.add(ringGroup);
      });
    } else if (mode === 'dalton') {
      const segW = light ? 16 : 28;
      const segH = light ? 12 : 20;
      if (state.daltonDemo === 'elements') {
        const specs = [
          { x: -2.55, r: 0.34, color: 0xe2e8f0 },
          { x: -1.15, r: 0.56, color: 0x475569 },
          { x: 0.45, r: 0.68, color: 0xdc2626 },
          { x: 2.25, r: 0.92, color: 0xeab308 },
        ];
        specs.forEach((sp, idx) => {
          const m = new THREE.Mesh(
            new THREE.SphereGeometry(sp.r, segW, segH),
            makeSurfaceMaterial(light, {
              color: sp.color,
              roughness: 0.28,
              metalness: sp.color === 0xeab308 ? 0.5 : 0.15,
            }),
          );
          m.position.set(sp.x, 0, 0);
          world.add(m);
          animEntries.push({ kind: 'vibrate', obj: m, base: new THREE.Vector3(sp.x, 0, 0), phase: idx * 1.4 });
        });
      } else {
        const oMat = makeSurfaceMaterial(light, { color: 0xdc2626, roughness: 0.28, metalness: 0.12 });
        const hMat = makeSurfaceMaterial(light, { color: 0x38bdf8, roughness: 0.25, metalness: 0.1 });
        const oGeo = new THREE.SphereGeometry(0.54, segW, segH);
        const hGeo = new THREE.SphereGeometry(0.32, light ? 12 : 20, light ? 10 : 14);
        const specs = [
          { geo: oGeo, mat: oMat, from: [1.35, 0.54, 0], to: [-1.45, 0, 0] },
          { geo: oGeo, mat: oMat, from: [1.35, -0.54, 0], to: [1.45, 0, 0] },
          { geo: hGeo, mat: hMat, from: [-1.85, 1.05, 0.25], to: [-2.05, 0.55, 0.2] },
          { geo: hGeo, mat: hMat, from: [-1.2, 1.05, 0.25], to: [-2.05, -0.55, -0.2] },
          { geo: hGeo, mat: hMat, from: [-1.85, -1.05, -0.25], to: [2.05, 0.55, -0.2] },
          { geo: hGeo, mat: hMat, from: [-1.2, -1.05, -0.25], to: [2.05, -0.55, 0.2] },
        ];
        specs.forEach((sp) => {
          const m = new THREE.Mesh(sp.geo, sp.mat);
          world.add(m);
          animEntries.push({
            kind: 'daltonReact',
            obj: m,
            from: new THREE.Vector3(...sp.from),
            to: new THREE.Vector3(...sp.to),
          });
        });
      }
    } else if (mode === 'thomson') {
      const fieldOn = Boolean(state.thomsonField);
      const body = new THREE.Mesh(
        new THREE.SphereGeometry(1.65, light ? 20 : 32, light ? 14 : 24),
        makeSurfaceMaterial(light, {
          color: 0xdb2777,
          transparent: true,
          opacity: 0.38,
          roughness: 0.18,
          metalness: 0.05,
          side: THREE.DoubleSide,
        }),
      );
      body.position.x = fieldOn ? -0.18 : 0;
      world.add(body);

      const eGeo = new THREE.SphereGeometry(0.15, smallW, smallH);
      const pts = [
        [0.75, 0.45, 0.55], [-0.82, 0.38, 0.45], [0.2, -0.82, 0.65], [-0.48, -0.55, -0.72],
        [0.82, -0.28, -0.55], [-0.18, 0.92, -0.45], [0.1, 0.1, 1.02], [-0.28, 0.18, -0.92],
      ];
      pts.forEach(([x, y, z], idx) => {
        const m = new THREE.Mesh(eGeo, electronMat);
        const sx = x + (fieldOn ? 0.55 : 0);
        m.position.set(sx, y, z);
        world.add(m);
        animEntries.push({ kind: 'vibrate', obj: m, base: new THREE.Vector3(sx, y, z), phase: idx });
      });

      if (fieldOn) {
        const plateGeo = new THREE.BoxGeometry(0.14, 3.2, 2.2);
        const negPlate = new THREE.Mesh(
          plateGeo,
          makeSurfaceMaterial(light, { color: 0x0284c7, transparent: true, opacity: 0.42 }),
        );
        negPlate.position.set(-3.1, 0, 0);
        world.add(negPlate);

        const posPlate = new THREE.Mesh(
          plateGeo,
          makeSurfaceMaterial(light, { color: 0xef4444, transparent: true, opacity: 0.48 }),
        );
        posPlate.position.set(3.1, 0, 0);
        world.add(posPlate);

        const beamGeo = new THREE.SphereGeometry(0.09, smallW, smallH);
        for (let k = 0; k < 6; k += 1) {
          const m = new THREE.Mesh(beamGeo, electronMat);
          world.add(m);
          animEntries.push({ kind: 'cathode', obj: m, laneY: (k - 2.5) * 0.34, laneZ: ((k % 3) - 1) * 0.3, phase: k * 0.17 });
        }
      }
    } else if (mode === 'rutherford') {
      const nuc = new THREE.Mesh(new THREE.SphereGeometry(0.24, light ? 12 : 18, light ? 10 : 14), protonMat);
      world.add(nuc);

      const eGeo = new THREE.SphereGeometry(0.11, smallW, smallH);
      const orbitGeo = new THREE.TorusGeometry(2.15, 0.012, 6, torusSegs);
      const orbitMat = new THREE.MeshBasicMaterial({ color: 0x475569, transparent: true, opacity: 0.45 });
      for (let k = 0; k < 3; k += 1) {
        const g = new THREE.Group();
        g.rotation.set(0.6 + k * 0.9, k * 1.1, 0.3);
        g.add(new THREE.Mesh(orbitGeo, orbitMat));
        const e = new THREE.Mesh(eGeo, electronMat);
        g.add(e);
        world.add(g);
        animEntries.push({ kind: 'orbit', obj: e, r: 2.15, phase: k * 2.1, speed: 1.4 });
      }

      const alphaMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
      const alphaGeo = new THREE.SphereGeometry(0.08, smallW, smallH);
      const lanes = [-1.6, -0.95, -0.22, 0.24, 0.95, 1.6];
      lanes.forEach((ly, idx) => {
        const a = new THREE.Mesh(alphaGeo, alphaMat);
        world.add(a);
        animEntries.push({ kind: 'alpha', obj: a, laneY: ly, phase: idx * 0.17 });
      });
    } else if (mode === 'bohr') {
      const nuc = new THREE.Mesh(new THREE.SphereGeometry(0.28, light ? 12 : 18, light ? 10 : 14), protonMat);
      world.add(nuc);

      const radii = [1.2, 2.0, 2.8];
      radii.forEach((r, idx) => {
        const activeRing = idx + 1 === bohrLevel;
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(r, activeRing ? 0.022 : 0.012, 6, torusSegs),
          new THREE.MeshBasicMaterial({
            color: activeRing ? 0x38bdf8 : 0x475569,
            transparent: true,
            opacity: activeRing ? 0.85 : 0.4,
          }),
        );
        ring.rotation.x = Math.PI * 0.35;
        world.add(ring);
      });

      const eHolder = new THREE.Group();
      eHolder.rotation.x = Math.PI * 0.35;
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.14, smallW, smallH), electronMat);
      eHolder.add(e);
      world.add(eHolder);
      animEntries.push({ kind: 'orbit', obj: e, r: radii[bohrLevel - 1], phase: 0, speed: 1.5 - bohrLevel * 0.25 });

      photonMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, smallW, smallH),
        new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
      );
      photonMesh.visible = false;
      world.add(photonMesh);
    } else if (mode === 'cloud') {
      const nuc = new THREE.Mesh(new THREE.SphereGeometry(0.16, light ? 12 : 16, light ? 10 : 14), protonMat);
      world.add(nuc);

      const orb = state.cloudOrbital || '1s';
      const count = light ? 500 : 1500;
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      const cA = new THREE.Color(0x38bdf8);
      const cB = new THREE.Color(0xa855f7);
      const tmp = new THREE.Color();

      for (let i = 0; i < count; i += 1) {
        const u1 = Math.random();
        const u2 = Math.random();
        const u3 = Math.random();
        let x;
        let y;
        let z;
        let mix = 0;

        if (orb === '1s') {
          const r = -Math.log(Math.max(0.02, 1 - u1 * 0.96)) * 0.82;
          const cosT = 2 * u2 - 1;
          const sinT = Math.sqrt(Math.max(0, 1 - cosT * cosT));
          const phi = u3 * Math.PI * 2;
          x = r * sinT * Math.cos(phi);
          y = r * cosT;
          z = r * sinT * Math.sin(phi);
          mix = Math.min(1, r / 2.8);
        } else if (orb === '2p') {
          const sign = i % 2 === 0 ? 1 : -1;
          const r = 0.4 + Math.pow(u1, 0.72) * 2.35;
          const theta = Math.acos(Math.pow(u2, 0.45));
          const phi = u3 * Math.PI * 2;
          x = r * Math.sin(theta) * Math.cos(phi) * 0.65;
          y = sign * r * Math.cos(theta);
          z = r * Math.sin(theta) * Math.sin(phi) * 0.65;
          mix = sign > 0 ? 0.15 : 0.85;
        } else {
          const lobe = i % 4;
          const baseAng = lobe * (Math.PI / 2) + Math.PI / 4;
          const r = 0.45 + Math.pow(u1, 0.75) * 2.4;
          const spread = (u2 - 0.5) * 0.68;
          const zOff = (u3 - 0.5) * 0.85 * (r / 2.4);
          x = Math.cos(baseAng + spread) * r;
          y = Math.sin(baseAng + spread) * r;
          z = zOff;
          mix = lobe % 2 === 0 ? 0.15 : 0.85;
        }

        positions[i * 3] = x;
        positions[i * 3 + 1] = y;
        positions[i * 3 + 2] = z;
        tmp.copy(cA).lerp(cB, mix);
        colors[i * 3] = tmp.r;
        colors[i * 3 + 1] = tmp.g;
        colors[i * 3 + 2] = tmp.b;
      }

      const cloudGeo = new THREE.BufferGeometry();
      cloudGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      cloudGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      const cloudMat = new THREE.PointsMaterial({
        size: light ? 0.11 : 0.085,
        vertexColors: true,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const cloudPoints = new THREE.Points(cloudGeo, cloudMat);
      world.add(cloudPoints);
      animEntries.push({ kind: 'cloud', obj: cloudPoints });
    }
  }

  function updateAnimation(t) {
    for (const item of animEntries) {
      if (item.kind === 'orbitInstanced') {
        for (let i = 0; i < item.count; i += 1) {
          const a = t * item.speed + (i * Math.PI * 2) / item.count;
          tempObj.position.set(Math.cos(a) * item.r, Math.sin(a) * item.r, 0);
          tempObj.scale.set(1, 1, 1);
          tempObj.rotation.set(0, 0, 0);
          tempObj.updateMatrix();
          item.mesh.setMatrixAt(i, tempObj.matrix);
        }
        item.mesh.instanceMatrix.needsUpdate = true;
      } else if (item.kind === 'orbit') {
        const a = t * item.speed + item.phase;
        item.obj.position.set(Math.cos(a) * item.r, Math.sin(a) * item.r, 0);
      } else if (item.kind === 'nucleus') {
        item.obj.rotation.y = t * 0.35;
      } else if (item.kind === 'vibrate') {
        item.obj.position.set(
          item.base.x + Math.sin(t * 3 + item.phase) * 0.06,
          item.base.y + Math.cos(t * 2.6 + item.phase) * 0.06,
          item.base.z,
        );
      } else if (item.kind === 'alpha') {
        const u = (t * 0.45 + item.phase) % 1;
        const x = -3.8 + u * 7.6;
        const near = Math.abs(item.laneY) < 0.35;
        if (near && x > -0.4) {
          const prog = (x + 0.4) / 4.2;
          const sign = item.laneY < 0 ? -1 : 1;
          item.obj.position.set(-0.4 - prog * 2.4, item.laneY + sign * prog * 2.8, sign * prog * 0.8);
        } else {
          item.obj.position.set(x, item.laneY, 0);
        }
      } else if (item.kind === 'daltonReact') {
        const phase = (Math.sin(t * 0.9 - Math.PI / 2) + 1) / 2;
        const ease = phase * phase * (3 - 2 * phase);
        item.obj.position.lerpVectors(item.from, item.to, ease);
      } else if (item.kind === 'cathode') {
        const u = (t * 0.75 + item.phase) % 1;
        item.obj.position.set(0.6 + u * 2.35, item.laneY * (1 - u * 0.3), item.laneZ * (1 - u * 0.3));
      } else if (item.kind === 'cloud') {
        item.obj.rotation.y = t * 0.26;
        item.obj.rotation.x = Math.sin(t * 0.18) * 0.16;
      }
    }

    if (photonMesh && photonState) {
      const elapsed = t - photonState.start;
      if (elapsed >= 0 && elapsed < 1.2) {
        const p = elapsed / 1.2;
        const r = [1.2, 2.0, 2.8][state.bohrLevel - 1];
        const dist = photonState.kind === 'emit' ? r + p * 3.2 : r + (1 - p) * 3.2;
        photonMesh.visible = true;
        photonMesh.material.color.setHex(photonState.kind === 'emit' ? 0x34d399 : 0xfbbf24);
        photonMesh.position.set(dist * 0.85, dist * 0.35, 0);
      } else {
        photonMesh.visible = false;
      }
    }
  }

  function renderOnce(now = performance.now()) {
    if (disposed || !active || contextLost) return;
    const t = isReducedMotion() ? 0 : (now - start) / 1000;
    updateAnimation(t);
    controls.update();
    renderer.render(scene, camera);
  }

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function animate(now) {
    rafId = null;
    if (disposed || !active || contextLost || document.hidden || isReducedMotion()) return;
    renderOnce(now);
    rafId = requestAnimationFrame(animate);
  }

  function syncLoop() {
    stopLoop();
    if (disposed || !active || contextLost || document.hidden) return;
    if (isReducedMotion()) {
      renderOnce();
      return;
    }
    rafId = requestAnimationFrame(animate);
  }

  const onControlsChange = () => {
    if (isReducedMotion()) renderOnce();
  };
  controls.addEventListener('change', onControlsChange);

  const onVisibilityChange = () => {
    if (document.hidden) stopLoop();
    else syncLoop();
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  const syncSize = () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / height;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, getQualityProfile().maxDpr));
    renderer.setSize(w, height);
    if (isReducedMotion()) renderOnce();
  };

  const ro = createSafeResizeObserver(container, syncSize);

  const detachContext = attachContextLossHandlers(renderer.domElement, {
    container,
    onLost: (ev) => {
      contextLost = true;
      stopLoop();
      if (typeof options.onContextLost === 'function') options.onContextLost(ev);
    },
    onRestored: () => {
      contextLost = false;
      syncLoop();
    },
  });

  const stopPerf = onPerfChange((detail) => {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, detail.profile.maxDpr));
    controls.enableDamping = !detail.reducedMotion;
    if (detail.isLight !== lastBuiltLight) {
      rebuild();
    }
    syncLoop();
  });

  rebuild();
  updateAnimation(0);
  syncLoop();

  return {
    setActive(nextActive) {
      const flag = Boolean(nextActive);
      if (flag === active) return;
      active = flag;
      if (!active) {
        stopLoop();
      } else {
        syncSize();
        syncLoop();
      }
    },
    update(nextState) {
      const changed =
        nextState.mode !== state.mode ||
        nextState.protons !== state.protons ||
        nextState.neutrons !== state.neutrons ||
        nextState.electrons !== state.electrons ||
        nextState.bohrLevel !== state.bohrLevel ||
        nextState.daltonDemo !== state.daltonDemo ||
        nextState.thomsonField !== state.thomsonField ||
        nextState.cloudOrbital !== state.cloudOrbital;
      state = { ...state, ...nextState };
      if (changed) {
        rebuild();
        renderOnce();
      }
    },
    triggerPhoton(kind) {
      photonState = { kind, start: (performance.now() - start) / 1000 };
      if (isReducedMotion()) renderOnce();
    },
    dispose() {
      disposed = true;
      active = false;
      stopLoop();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      controls.removeEventListener('change', onControlsChange);
      ro.disconnect();
      detachContext();
      stopPerf();
      controls.dispose();
      disposeObject3D(scene);
      disposeRenderer(renderer);
      container.replaceChildren();
    },
  };
}
