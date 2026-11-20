import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

/**
 * Estados Físicos e Agitação Molecular em Câmara de Vidro 3D (Three.js InstancedMesh a 60 fps).
 */
export function mountParticles3D(container) {
  const width = container.clientWidth || 560;
  const height = 310;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x091120);

  const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
  camera.position.set(3.4, 2.3, 4.8);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  container.replaceChildren(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.enablePan = false;
  controls.minDistance = 3.5;
  controls.maxDistance = 10;

  scene.add(new THREE.AmbientLight(0xdbeafe, 0.72));
  const key = new THREE.DirectionalLight(0xffffff, 1.35);
  key.position.set(4, 6, 5);
  scene.add(key);

  // Cubo de vidro da câmara (tamanho 3x3x3 -> -1.5 .. +1.5)
  const HALF = 1.45;
  const boxGeo = new THREE.BoxGeometry(HALF * 2, HALF * 2, HALF * 2);
  const boxEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(boxGeo),
    new THREE.LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.65 }),
  );
  scene.add(boxEdges);

  // Volume translúcido da fase líquida
  const waterBox = new THREE.Mesh(
    new THREE.BoxGeometry(HALF * 1.98, HALF * 1.05, HALF * 1.98),
    new THREE.MeshBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.14, depthWrite: false }),
  );
  waterBox.position.y = -HALF + (HALF * 1.05) / 2;
  scene.add(waterBox);

  // Bloco translúcido de gelo / sólido cristalino (visível no sólido e na fusão)
  const solidBlockGroup = new THREE.Group();
  const solidBlockMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.24,
    roughness: 0.12,
    metalness: 0.05,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const solidBlockMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), solidBlockMat);
  const solidBlockEdgeMat = new THREE.LineBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.72 });
  const solidBlockEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
    solidBlockEdgeMat,
  );
  solidBlockGroup.add(solidBlockMesh, solidBlockEdges);
  scene.add(solidBlockGroup);

  // 64 partículas em InstancedMesh (4x4x4)
  const COUNT = 64;
  const sphereGeo = new THREE.SphereGeometry(0.13, 14, 12);
  const sphereMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, metalness: 0.1 });
  const instanced = new THREE.InstancedMesh(sphereGeo, sphereMat, COUNT);
  scene.add(instanced);

  const particles = Array.from({ length: COUNT }, (_, i) => {
    const ix = i % 4;
    const iy = Math.floor(i / 4) % 4;
    const iz = Math.floor(i / 16);
    const a1 = i * 2.39996;
    const a2 = i * 1.13;
    return {
      ix, iy, iz,
      x: (ix - 1.5) * 0.52,
      y: (iy - 1.5) * 0.52,
      z: (iz - 1.5) * 0.52,
      vx: Math.cos(a1) * Math.cos(a2) * 1.4,
      vy: Math.sin(a2) * 1.4,
      vz: Math.sin(a1) * Math.cos(a2) * 1.4,
      seed: i * 1.37,
    };
  });

  // Ligações da rede cristalina 3D (visíveis no estado sólido e fusão)
  const bondPositions = new Float32Array(COUNT * 6 * 3);
  const bondGeo = new THREE.BufferGeometry();
  bondGeo.setAttribute('position', new THREE.BufferAttribute(bondPositions, 3));
  const bondLines = new THREE.LineSegments(
    bondGeo,
    new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.32 }),
  );
  scene.add(bondLines);

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  let state = { phase: 'liquid', normT: 0.32, solidFloats: true, solidStyle: 'ice', paused: false };
  let rafId = null;
  let lastTime;
  let elapsed = 0;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function step(dt) {
    const { phase, normT, solidFloats, solidStyle, paused } = state;
    const speedScale = 0.5 + normT * 2.4;
    const waterTop = phase === 'boiling' ? -0.35 : -0.05;
    waterBox.visible = phase === 'liquid' || phase === 'melting' || phase === 'boiling';

    // Posiciona e estiliza o bloco 3D de gelo / cristal no sólido e na fusão
    const hasSolidBlock = phase === 'solid' || phase === 'melting';
    solidBlockGroup.visible = hasSolidBlock;
    if (hasSolidBlock) {
      const styleColors = {
        ice: [0xbae6fd, 0xe0f2fe],
        cryo: [0x93c5fd, 0xdbeafe],
        metal: [0xcbd5e1, 0xf1f5f9],
        salt: [0xf8fafc, 0xe2e8f0],
        crystal: [0xa5f3fc, 0xcffafe],
      };
      const [fillHex, edgeHex] = styleColors[solidStyle] || styleColors.ice;
      solidBlockMat.color.setHex(fillHex);
      solidBlockEdgeMat.color.setHex(edgeHex);

      const dim = phase === 'melting' ? 3 : 4;
      const sp = solidFloats ? 0.58 : 0.48;
      const spanXZ = (dim - 1) * sp + 0.44;
      const stepY = phase === 'melting' ? (solidFloats ? 0.44 : 0.42) : sp;
      const spanY = (dim - 1) * stepY + 0.44;
      const baseY0 = phase === 'melting'
        ? (solidFloats ? waterTop - 0.35 : -HALF + 0.25)
        : -HALF + 0.3;
      const bob = phase === 'melting' && solidFloats ? Math.sin(elapsed * 2.1) * 0.04 : 0;
      solidBlockGroup.scale.set(spanXZ, spanY, spanXZ);
      solidBlockGroup.position.set(0, baseY0 + ((dim - 1) * stepY) / 2 + bob, 0);
    }

    const solidCoords = [];
    for (let i = 0; i < COUNT; i += 1) {
      const p = particles[i];
      const isSolid = phase === 'solid' || (phase === 'melting' && i < 27);
      const isGas = phase === 'gas' || (phase === 'boiling' && i < 30);

      if (isSolid) {
        const dim = phase === 'melting' ? 3 : 4;
        const gx = i % dim;
        const gy = Math.floor(i / dim) % dim;
        const gz = Math.floor(i / (dim * dim));
        const sp = solidFloats ? 0.58 : 0.48;
        const baseY = phase === 'melting'
          ? (solidFloats ? waterTop - 0.35 + gy * 0.44 : -HALF + 0.25 + gy * 0.42)
          : -HALF + 0.3 + gy * sp;
        const vib = 0.025 + normT * 0.065;
        p.x = (gx - (dim - 1) / 2) * sp + Math.sin(elapsed * (7 + normT * 8) + p.seed) * vib;
        p.y = baseY + Math.cos(elapsed * (7 + normT * 8) + p.seed * 1.3) * vib;
        p.z = (gz - (dim - 1) / 2) * sp + Math.sin(elapsed * (6 + normT * 8) + p.seed * 0.7) * vib;
        solidCoords.push(p);
      } else {
        const minY = isGas && phase === 'boiling' ? waterTop + 0.14 : -HALF + 0.15;
        const maxY = isGas ? HALF - 0.15 : waterTop - 0.14;
        const rate = isGas ? 1.8 : 0.65;
        if (!paused && !reduceMotion.matches && dt > 0) {
          p.x += p.vx * speedScale * rate * dt;
          p.y += p.vy * speedScale * rate * dt;
          p.z += p.vz * speedScale * rate * dt;
        }
        const lim = HALF - 0.16;
        if (p.x < -lim) { p.x = -lim; p.vx = Math.abs(p.vx); }
        if (p.x > lim) { p.x = lim; p.vx = -Math.abs(p.vx); }
        if (p.z < -lim) { p.z = -lim; p.vz = Math.abs(p.vz); }
        if (p.z > lim) { p.z = lim; p.vz = -Math.abs(p.vz); }
        if (p.y < minY) { p.y = minY; p.vy = Math.abs(p.vy); }
        if (p.y > maxY) { p.y = maxY; p.vy = -Math.abs(p.vy); }
      }

      dummy.position.set(p.x, p.y, p.z);
      dummy.updateMatrix();
      instanced.setMatrixAt(i, dummy.matrix);

      if (isSolid) color.setHex(0x7dd3fc);
      else if (isGas) color.setHex(normT > 0.85 ? 0xfb923c : 0xf59e0b);
      else color.setHex(0x38bdf8);
      instanced.setColorAt(i, color);
    }

    instanced.instanceMatrix.needsUpdate = true;
    if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true;

    // Atualiza ligações da rede cristalina 3D
    let ptr = 0;
    const maxDist2 = (solidFloats ? 0.68 : 0.56) ** 2;
    for (let i = 0; i < solidCoords.length && ptr < bondPositions.length - 6; i += 1) {
      for (let j = i + 1; j < solidCoords.length && ptr < bondPositions.length - 6; j += 1) {
        const dx = solidCoords[i].x - solidCoords[j].x;
        const dy = solidCoords[i].y - solidCoords[j].y;
        const dz = solidCoords[i].z - solidCoords[j].z;
        if (dx * dx + dy * dy + dz * dz < maxDist2) {
          bondPositions[ptr++] = solidCoords[i].x;
          bondPositions[ptr++] = solidCoords[i].y;
          bondPositions[ptr++] = solidCoords[i].z;
          bondPositions[ptr++] = solidCoords[j].x;
          bondPositions[ptr++] = solidCoords[j].y;
          bondPositions[ptr++] = solidCoords[j].z;
        }
      }
    }
    bondGeo.setDrawRange(0, ptr / 3);
    bondGeo.attributes.position.needsUpdate = true;
  }

  function animate(now) {
    const dt = lastTime === undefined ? 0 : Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    if (!state.paused && !reduceMotion.matches) elapsed += dt;
    step(dt);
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

  rafId = requestAnimationFrame(animate);

  return {
    update(nextState) {
      state = { ...state, ...nextState };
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
