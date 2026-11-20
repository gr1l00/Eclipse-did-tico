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
  let state = { mode: 'builder', protons: 6, neutrons: 6, electrons: 6, bohrLevel: 1 };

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
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(1.7, 36, 28),
        new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.32, metalness: 0.15 }),
      );
      world.add(m);
    } else if (mode === 'thomson') {
      const body = new THREE.Mesh(
        new THREE.SphereGeometry(1.75, 36, 28),
        new THREE.MeshPhysicalMaterial({
          color: 0xdb2777,
          transparent: true,
          opacity: 0.42,
          roughness: 0.18,
          side: THREE.DoubleSide,
        }),
      );
      world.add(body);
      const eGeo = new THREE.SphereGeometry(0.16, 14, 12);
      const pts = [
        [0.8, 0.5, 0.6], [-0.9, 0.4, 0.5], [0.2, -0.9, 0.7], [-0.5, -0.6, -0.8],
        [0.9, -0.3, -0.6], [-0.2, 1.0, -0.5], [0.1, 0.1, 1.1], [-0.3, 0.2, -1.0],
      ];
      pts.forEach(([x, y, z], idx) => {
        const m = new THREE.Mesh(eGeo, electronMat);
        m.position.set(x, y, z);
        world.add(m);
        animEntries.push({ kind: 'vibrate', obj: m, base: new THREE.Vector3(x, y, z), phase: idx });
      });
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
        nextState.bohrLevel !== state.bohrLevel;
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
