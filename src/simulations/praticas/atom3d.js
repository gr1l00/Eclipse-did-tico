import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

/**
 * Modelos Atômicos 3D (Builder, Dalton, Thomson, Rutherford com partículas alfa, Bohr com salto quântico).
 */
export function mountAtom3D(container) {
  const width = container.clientWidth || 560;
  const height = 340;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x091120);

  const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
  camera.position.set(0, 1.8, 7.2);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  container.replaceChildren(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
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

  const protonMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.28, metalness: 0.1 });
  const neutronMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.15 });
  const electronMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.7,
    roughness: 0.2,
  });

  let animEntries = [];
  let photonMesh = null;
  let photonState = null;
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
    while (world.children.length) world.remove(world.children[0]);
    animEntries = [];
    photonMesh = null;
  }

  function addNucleus(protons, neutrons) {
    const total = protons + neutrons;
    const nucGroup = new THREE.Group();
    const rSphere = total > 24 ? 0.16 : total > 10 ? 0.19 : 0.23;
    const spread = total === 1 ? 0 : Math.min(0.68, 0.18 + Math.cbrt(total) * 0.22);
    const geo = new THREE.SphereGeometry(rSphere, 14, 12);

    let pLeft = protons;
    let nLeft = neutrons;
    for (let i = 0; i < total; i += 1) {
      const isP = pLeft > 0 && (nLeft === 0 || i % 2 === 0);
      if (isP) pLeft -= 1;
      else nLeft -= 1;
      const m = new THREE.Mesh(geo, isP ? protonMat : neutronMat);
      if (total > 1) {
        // Distribuição esférica Fibonacci em 3D
        const y = 1 - ((i + 0.5) / total) * 2;
        const rad = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = i * 2.39996;
        const shellR = spread * Math.cbrt((i + 1) / total);
        m.position.set(Math.cos(theta) * rad * shellR, y * shellR, Math.sin(theta) * rad * shellR);
      }
      nucGroup.add(m);
    }
    world.add(nucGroup);
    animEntries.push({ kind: 'nucleus', obj: nucGroup });
  }

  function rebuild() {
    clearWorld();
    const { mode, protons, neutrons, electrons, bohrLevel } = state;

    if (mode === 'builder') {
      addNucleus(protons, neutrons);

      let rem = electrons;
      const capacities = [2, 8, 8];
      const radii = [1.4, 2.15, 2.85];
      const tilts = [
        [0.42, 0.2, 0],
        [-0.55, 0.6, 0.35],
        [0.85, -0.45, -0.25],
      ];
      const eGeo = new THREE.SphereGeometry(0.11, 14, 12);

      capacities.forEach((cap, sIdx) => {
        const count = Math.min(cap, rem);
        rem -= count;
        const r = radii[sIdx];
        const ringGroup = new THREE.Group();
        ringGroup.rotation.set(...tilts[sIdx]);

        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(r, 0.014, 8, 64),
          new THREE.MeshBasicMaterial({ color: count > 0 ? 0x64748b : 0x1e293b, transparent: true, opacity: count > 0 ? 0.6 : 0.25 }),
        );
        ringGroup.add(ring);

        for (let i = 0; i < count; i += 1) {
          const eMesh = new THREE.Mesh(eGeo, electronMat);
          ringGroup.add(eMesh);
          animEntries.push({
            kind: 'orbit',
            obj: eMesh,
            r,
            phase: (i * Math.PI * 2) / count,
            speed: (sIdx % 2 === 0 ? 1 : -1) * (1.2 - sIdx * 0.25),
          });
        }
        world.add(ringGroup);
      });
    } else if (mode === 'dalton') {
      if (state.daltonDemo === 'elements') {
        // Comparação 3D de esferas maciças de elementos distintos (H, C, O, Au)
        const specs = [
          { x: -2.55, r: 0.34, color: 0xe2e8f0 },
          { x: -1.15, r: 0.56, color: 0x475569 },
          { x: 0.45, r: 0.68, color: 0xdc2626 },
          { x: 2.25, r: 0.92, color: 0xeab308 },
        ];
        specs.forEach((sp, idx) => {
          const m = new THREE.Mesh(
            new THREE.SphereGeometry(sp.r, 30, 22),
            new THREE.MeshStandardMaterial({ color: sp.color, roughness: 0.28, metalness: sp.color === 0xeab308 ? 0.5 : 0.15 }),
          );
          m.position.set(sp.x, 0, 0);
          world.add(m);
          animEntries.push({ kind: 'vibrate', obj: m, base: new THREE.Vector3(sp.x, 0, 0), phase: idx * 1.4 });
        });
      } else {
        // Reação 2 H₂ + O₂ -> 2 H₂O (esferas indivisíveis se rearranjando!)
        const oMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.28, metalness: 0.12 });
        const hMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25, metalness: 0.1 });
        const oGeo = new THREE.SphereGeometry(0.54, 28, 20);
        const hGeo = new THREE.SphereGeometry(0.32, 22, 16);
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
        new THREE.SphereGeometry(1.65, 36, 28),
        new THREE.MeshPhysicalMaterial({
          color: 0xdb2777,
          transparent: true,
          opacity: 0.38,
          roughness: 0.15,
          side: THREE.DoubleSide,
        }),
      );
      body.position.x = fieldOn ? -0.18 : 0;
      world.add(body);

      const eGeo = new THREE.SphereGeometry(0.15, 14, 12);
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
        // Placas do campo elétrico (- azul à esquerda, + vermelha à direita)
        const negPlate = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 3.2, 2.2),
          new THREE.MeshStandardMaterial({ color: 0x0284c7, transparent: true, opacity: 0.42 }),
        );
        negPlate.position.set(-3.1, 0, 0);
        world.add(negPlate);

        const posPlate = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 3.2, 2.2),
          new THREE.MeshStandardMaterial({ color: 0xef4444, transparent: true, opacity: 0.48 }),
        );
        posPlate.position.set(3.1, 0, 0);
        world.add(posPlate);

        // Feixe de raios catódicos (elétrons puxados para a placa positiva +)
        const beamGeo = new THREE.SphereGeometry(0.09, 10, 10);
        for (let k = 0; k < 6; k += 1) {
          const m = new THREE.Mesh(beamGeo, electronMat);
          world.add(m);
          animEntries.push({ kind: 'cathode', obj: m, laneY: (k - 2.5) * 0.34, laneZ: ((k % 3) - 1) * 0.3, phase: k * 0.17 });
        }
      }
    } else if (mode === 'rutherford') {
      const nuc = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 16), protonMat);
      world.add(nuc);

      const eGeo = new THREE.SphereGeometry(0.11, 12, 12);
      for (let k = 0; k < 3; k += 1) {
        const g = new THREE.Group();
        g.rotation.set(0.6 + k * 0.9, k * 1.1, 0.3);
        g.add(new THREE.Mesh(
          new THREE.TorusGeometry(2.15, 0.012, 8, 64),
          new THREE.MeshBasicMaterial({ color: 0x475569, transparent: true, opacity: 0.45 }),
        ));
        const e = new THREE.Mesh(eGeo, electronMat);
        g.add(e);
        world.add(g);
        animEntries.push({ kind: 'orbit', obj: e, r: 2.15, phase: k * 2.1, speed: 1.4 });
      }

      // Feixe 3D de partículas alfa atravessando e desviando no núcleo
      const alphaMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
      const alphaGeo = new THREE.SphereGeometry(0.08, 10, 10);
      const lanes = [-1.6, -0.95, -0.22, 0.24, 0.95, 1.6];
      lanes.forEach((ly, idx) => {
        const a = new THREE.Mesh(alphaGeo, alphaMat);
        world.add(a);
        animEntries.push({ kind: 'alpha', obj: a, laneY: ly, phase: idx * 0.17 });
      });
    } else if (mode === 'bohr') {
      const nuc = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 16), protonMat);
      world.add(nuc);

      const radii = [1.2, 2.0, 2.8];
      radii.forEach((r, idx) => {
        const active = idx + 1 === bohrLevel;
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(r, active ? 0.022 : 0.012, 8, 64),
          new THREE.MeshBasicMaterial({ color: active ? 0x38bdf8 : 0x475569, transparent: true, opacity: active ? 0.85 : 0.4 }),
        );
        ring.rotation.x = Math.PI * 0.35;
        world.add(ring);
      });

      const eHolder = new THREE.Group();
      eHolder.rotation.x = Math.PI * 0.35;
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 14), electronMat);
      eHolder.add(e);
      world.add(eHolder);
      animEntries.push({ kind: 'orbit', obj: e, r: radii[bohrLevel - 1], phase: 0, speed: 1.5 - bohrLevel * 0.25 });

      photonMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 14, 12),
        new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
      );
      photonMesh.visible = false;
      world.add(photonMesh);
    } else if (mode === 'cloud') {
      // Núcleo minúsculo no centro da nuvem eletrônica
      const nuc = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 14), protonMat);
      world.add(nuc);

      const orb = state.cloudOrbital || '1s';
      const count = 1500;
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
          // Distribuição esférica exponencial (mais densa perto do núcleo)
          const r = -Math.log(Math.max(0.02, 1 - u1 * 0.96)) * 0.82;
          const cosT = 2 * u2 - 1;
          const sinT = Math.sqrt(Math.max(0, 1 - cosT * cosT));
          const phi = u3 * Math.PI * 2;
          x = r * sinT * Math.cos(phi);
          y = r * cosT;
          z = r * sinT * Math.sin(phi);
          mix = Math.min(1, r / 2.8);
        } else if (orb === '2p') {
          // Dois lóbulos opostos ao longo do eixo Y (com plano nodal no centro)
          const sign = i % 2 === 0 ? 1 : -1;
          const r = 0.4 + Math.pow(u1, 0.72) * 2.35;
          const theta = Math.acos(Math.pow(u2, 0.45)); // concentrado perto dos polos
          const phi = u3 * Math.PI * 2;
          x = r * Math.sin(theta) * Math.cos(phi) * 0.65;
          y = sign * r * Math.cos(theta);
          z = r * Math.sin(theta) * Math.sin(phi) * 0.65;
          mix = sign > 0 ? 0.15 : 0.85;
        } else {
          // Orbital 3d (quatro lóbulos em trevo no plano XY com volume em Z)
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
        size: 0.085,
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

  let rafId = null;
  const start = performance.now();
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function animate(now) {
    const t = reduceMotion.matches ? 0 : (now - start) / 1000;
    for (const item of animEntries) {
      if (item.kind === 'orbit') {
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

    controls.update();
    renderer.render(scene, camera);
    rafId = requestAnimationFrame(animate);
  }

  const ro = new ResizeObserver(() => {
    const w = container.clientWidth || 560;
    camera.aspect = w / height;
    camera.updateProjectionMatrix();
    renderer.setSize(w, height);
  });
  ro.observe(container);

  rebuild();
  rafId = requestAnimationFrame(animate);

  return {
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
      if (changed) rebuild();
    },
    triggerPhoton(kind) {
      photonState = { kind, start: (performance.now() - start) / 1000 };
    },
    dispose() {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      renderer.dispose();
      container.replaceChildren();
    },
  };
}
