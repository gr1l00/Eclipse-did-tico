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

/**
 * Estados Físicos e Agitação Molecular em Câmara de Vidro 3D (Three.js InstancedMesh).
 */
export function mountParticles3D(container, options = {}) {
  const width = container.clientWidth || 560;
  const height = 310;
  const lightInit = isLightMode();

  const safe = createSafeWebGLRenderer(THREE);
  if (!safe) {
    throw new Error('WebGL 2 indisponível para a câmara de partículas 3D.');
  }
  const { renderer } = safe;
  renderer.setSize(width, height);
  container.replaceChildren(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x091120);

  const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
  camera.position.set(3.4, 2.3, 4.8);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = !isReducedMotion();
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
  boxGeo.dispose();
  scene.add(boxEdges);

  // Volume translúcido da fase líquida
  const waterBox = new THREE.Mesh(
    new THREE.BoxGeometry(HALF * 1.98, HALF * 1.05, HALF * 1.98),
    new THREE.MeshBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.14, depthWrite: false }),
  );
  waterBox.position.y = -HALF + (HALF * 1.05) / 2;
  scene.add(waterBox);

  // Bloco translúcido de gelo / sólido cristalino (sem MeshPhysicalMaterial)
  const solidBlockGroup = new THREE.Group();
  const solidBlockMat = lightInit
    ? new THREE.MeshLambertMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    : new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.24,
        roughness: 0.16,
        metalness: 0.05,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  const solidBlockMesh = new THREE.Mesh(unitBoxGeo, solidBlockMat);
  const solidBlockEdgeMat = new THREE.LineBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.72 });
  const solidBlockEdges = new THREE.LineSegments(new THREE.EdgesGeometry(unitBoxGeo), solidBlockEdgeMat);
  solidBlockGroup.add(solidBlockMesh, solidBlockEdges);
  scene.add(solidBlockGroup);

  // 64 partículas em InstancedMesh (4x4x4)
  const COUNT = 64;
  const sphereGeo = new THREE.SphereGeometry(0.13, lightInit ? 10 : 14, lightInit ? 8 : 12);
  const sphereMat = lightInit
    ? new THREE.MeshLambertMaterial({ color: 0xffffff })
    : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, metalness: 0.1 });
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

  // Ligações da rede cristalina 3D (máx. 3 arestas por vértice -> 64 * 3 * 2 = 384 vértices)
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
  let active = true;
  let contextLost = false;
  let disposed = false;
  let rafId = null;
  let lastTime;
  let elapsed = 0;

  function step(dt) {
    const { phase, normT, solidFloats, solidStyle, paused } = state;
    const speedScale = 0.5 + normT * 2.4;
    const waterTop = phase === 'boiling' ? -0.35 : -0.05;
    waterBox.visible = phase === 'liquid' || phase === 'melting' || phase === 'boiling';

    const hasSolidBlock = phase === 'solid' || phase === 'melting';
    solidBlockGroup.visible = hasSolidBlock;
    const solidDim = phase === 'melting' ? 3 : 4;
    const solidCount = hasSolidBlock ? solidDim * solidDim * solidDim : 0;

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

      const sp = solidFloats ? 0.58 : 0.48;
      const spanXZ = (solidDim - 1) * sp + 0.44;
      const stepY = phase === 'melting' ? (solidFloats ? 0.44 : 0.42) : sp;
      const spanY = (solidDim - 1) * stepY + 0.44;
      const baseY0 = phase === 'melting'
        ? (solidFloats ? waterTop - 0.35 : -HALF + 0.25)
        : -HALF + 0.3;
      const bob = phase === 'melting' && solidFloats ? Math.sin(elapsed * 2.1) * 0.04 : 0;
      solidBlockGroup.scale.set(spanXZ, spanY, spanXZ);
      solidBlockGroup.position.set(0, baseY0 + ((solidDim - 1) * stepY) / 2 + bob, 0);
    }

    const reduced = isReducedMotion();
    for (let i = 0; i < COUNT; i += 1) {
      const p = particles[i];
      const isSolid = i < solidCount;
      const isGas = phase === 'gas' || (phase === 'boiling' && i < 30);

      if (isSolid) {
        const gx = i % solidDim;
        const gy = Math.floor(i / solidDim) % solidDim;
        const gz = Math.floor(i / (solidDim * solidDim));
        const sp = solidFloats ? 0.58 : 0.48;
        const baseY = phase === 'melting'
          ? (solidFloats ? waterTop - 0.35 + gy * 0.44 : -HALF + 0.25 + gy * 0.42)
          : -HALF + 0.3 + gy * sp;
        const vib = 0.025 + normT * 0.065;
        p.x = (gx - (solidDim - 1) / 2) * sp + Math.sin(elapsed * (7 + normT * 8) + p.seed) * vib;
        p.y = baseY + Math.cos(elapsed * (7 + normT * 8) + p.seed * 1.3) * vib;
        p.z = (gz - (solidDim - 1) / 2) * sp + Math.sin(elapsed * (6 + normT * 8) + p.seed * 0.7) * vib;
      } else {
        const minY = isGas && phase === 'boiling' ? waterTop + 0.14 : -HALF + 0.15;
        const maxY = isGas ? HALF - 0.15 : waterTop - 0.14;
        const rate = isGas ? 1.8 : 0.65;
        if (!paused && !reduced && dt > 0) {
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

    // Ligações da rede cristalina 3D em O(N) via vizinhos de grade (gx+1, gy+1, gz+1)
    let ptr = 0;
    if (solidCount > 0) {
      const planeStride = solidDim * solidDim;
      for (let gz = 0; gz < solidDim; gz += 1) {
        for (let gy = 0; gy < solidDim; gy += 1) {
          for (let gx = 0; gx < solidDim; gx += 1) {
            const idx = gx + gy * solidDim + gz * planeStride;
            const a = particles[idx];
            if (gx + 1 < solidDim) {
              const b = particles[idx + 1];
              bondPositions[ptr++] = a.x;
              bondPositions[ptr++] = a.y;
              bondPositions[ptr++] = a.z;
              bondPositions[ptr++] = b.x;
              bondPositions[ptr++] = b.y;
              bondPositions[ptr++] = b.z;
            }
            if (gy + 1 < solidDim) {
              const b = particles[idx + solidDim];
              bondPositions[ptr++] = a.x;
              bondPositions[ptr++] = a.y;
              bondPositions[ptr++] = a.z;
              bondPositions[ptr++] = b.x;
              bondPositions[ptr++] = b.y;
              bondPositions[ptr++] = b.z;
            }
            if (gz + 1 < solidDim) {
              const b = particles[idx + planeStride];
              bondPositions[ptr++] = a.x;
              bondPositions[ptr++] = a.y;
              bondPositions[ptr++] = a.z;
              bondPositions[ptr++] = b.x;
              bondPositions[ptr++] = b.y;
              bondPositions[ptr++] = b.z;
            }
          }
        }
      }
    }
    bondLines.visible = ptr > 0;
    bondGeo.setDrawRange(0, ptr / 3);
    bondGeo.attributes.position.needsUpdate = true;
  }

  function renderCameraOnly() {
    if (disposed || !active || contextLost) return;
    controls.update();
    renderer.render(scene, camera);
  }

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    lastTime = undefined;
  }

  function shouldAnimate() {
    return !disposed && active && !contextLost && !document.hidden && !state.paused && !isReducedMotion();
  }

  function animate(now) {
    rafId = null;
    if (!shouldAnimate()) return;
    const dt = lastTime === undefined ? 0 : Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    elapsed += dt;
    step(dt);
    controls.update();
    renderer.render(scene, camera);
    rafId = requestAnimationFrame(animate);
  }

  function syncLoop() {
    stopLoop();
    if (disposed || !active || contextLost || document.hidden) return;
    controls.enableDamping = shouldAnimate();
    if (shouldAnimate()) {
      rafId = requestAnimationFrame(animate);
    } else {
      renderCameraOnly();
    }
  }

  const onControlsChange = () => {
    if (!shouldAnimate()) renderCameraOnly();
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
    if (!shouldAnimate()) renderCameraOnly();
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
    syncLoop();
  });

  step(0);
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
        step(0);
        syncLoop();
      }
    },
    update(nextState) {
      const prevPaused = state.paused;
      const stateChanged =
        nextState.phase !== state.phase ||
        nextState.normT !== state.normT ||
        nextState.solidFloats !== state.solidFloats ||
        nextState.solidStyle !== state.solidStyle;
      state = { ...state, ...nextState };
      if (stateChanged) {
        step(0);
        if (!shouldAnimate()) renderCameraOnly();
      }
      if (state.paused !== prevPaused) {
        syncLoop();
      }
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
