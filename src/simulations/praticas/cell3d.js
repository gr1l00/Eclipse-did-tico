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
 * Célula Animal e Vegetal 3D com corte transversal interativo (Three.js).
 */
export function mountCell3D(container, options = {}) {
  const width = container.clientWidth || 560;
  const height = 340;

  const safe = createSafeWebGLRenderer(THREE);
  if (!safe) {
    throw new Error('WebGL 2 indisponível para a cena celular 3D.');
  }
  const { renderer } = safe;
  renderer.setSize(width, height);
  container.replaceChildren(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070c17);

  const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
  camera.position.set(0.2, 2.2, 6.2);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = !isReducedMotion();
  controls.dampingFactor = 0.07;
  controls.enablePan = false;
  controls.minDistance = 3.6;
  controls.maxDistance = 11;

  scene.add(new THREE.AmbientLight(0xdbeafe, 0.72));
  const key = new THREE.DirectionalLight(0xffffff, 1.35);
  key.position.set(4, 6, 5);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x38bdf8, 0.65);
  fill.position.set(-5, -2, -4);
  scene.add(fill);

  const rootGroup = new THREE.Group();
  scene.add(rootGroup);

  let orgMaterials = new Map();
  let currentHighlight = 'nucleo';
  let currentType = 'plant';
  let lastBuiltLight = isLightMode();
  let active = true;
  let contextLost = false;
  let disposed = false;
  let rafId = null;
  const start = performance.now();

  function registerOrg(id, mat) {
    if (!orgMaterials.has(id)) orgMaterials.set(id, []);
    orgMaterials.get(id).push(mat);
  }

  function makeOrganelleMat(id, color, light, opts = {}) {
    const common = {
      color,
      transparent: opts.transparent ?? false,
      opacity: opts.opacity ?? 1,
      side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
      emissive: new THREE.Color(color),
      emissiveIntensity: 0.08,
    };
    const mat = light
      ? new THREE.MeshLambertMaterial(common)
      : new THREE.MeshStandardMaterial({
          ...common,
          roughness: opts.roughness ?? 0.35,
          metalness: opts.metalness ?? 0.08,
        });
    registerOrg(id, mat);
    return mat;
  }

  function buildCell(type) {
    currentType = type;
    const light = isLightMode();
    lastBuiltLight = light;

    disposeObject3D(rootGroup);
    rootGroup.clear();
    orgMaterials = new Map();

    const isPlant = type === 'plant';
    const bigSegW = light ? 20 : 32;
    const bigSegH = light ? 14 : 24;
    const medSegW = light ? 16 : 26;
    const medSegH = light ? 12 : 20;
    const capSegs = light ? 5 : 8;
    const capRad = light ? 8 : 14;

    if (isPlant) {
      const wallMat = makeOrganelleMat('parede', 0x22c55e, light, { transparent: true, opacity: 0.34, doubleSide: true, roughness: 0.4 });
      const wallGeo = new THREE.CylinderGeometry(2.05, 2.05, 2.5, 6, 1, false, Math.PI * 0.25, Math.PI * 1.5);
      rootGroup.add(new THREE.Mesh(wallGeo, wallMat));

      const wireCyl = new THREE.CylinderGeometry(2.06, 2.06, 2.52, 6);
      const wallWire = new THREE.LineSegments(
        new THREE.EdgesGeometry(wireCyl),
        new THREE.LineBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.55 }),
      );
      wireCyl.dispose();
      rootGroup.add(wallWire);

      const memMat = makeOrganelleMat('membrana', 0x38bdf8, light, { transparent: true, opacity: 0.22, doubleSide: true });
      rootGroup.add(new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 2.34, 6, 1, false, Math.PI * 0.25, Math.PI * 1.5), memMat));

      const cytoMat = makeOrganelleMat('citoplasma', 0x0f293a, light, { transparent: true, opacity: 0.38, doubleSide: true });
      const cyto = new THREE.Mesh(new THREE.CylinderGeometry(1.86, 1.86, 0.22, 6), cytoMat);
      cyto.position.y = -1.04;
      rootGroup.add(cyto);

      const vacMat = makeOrganelleMat('vacuolo', 0x38bdf8, light, { transparent: true, opacity: 0.42, roughness: 0.15 });
      const vac = new THREE.Mesh(new THREE.SphereGeometry(0.92, medSegW, medSegH), vacMat);
      vac.scale.set(1.05, 0.82, 0.85);
      vac.position.set(-0.32, -0.05, -0.1);
      rootGroup.add(vac);

      // Cloroplastos 3D compartilhando 1 única geometria
      const chloroMat = makeOrganelleMat('cloroplasto', 0x10b981, light, { roughness: 0.3 });
      const chloroGeo = new THREE.CapsuleGeometry(0.16, 0.32, capSegs, capRad);
      const chloroPositions = [
        [-1.15, 0.62, 0.35], [-1.05, -0.58, 0.52], [0.95, -0.62, 0.45],
        [0.15, 0.86, -0.45], [-0.95, 0.15, -0.82], [1.15, 0.25, -0.52],
      ];
      chloroPositions.forEach(([x, y, z], i) => {
        const m = new THREE.Mesh(chloroGeo, chloroMat);
        m.position.set(x, y, z);
        m.rotation.set(i * 0.7, i * 1.1, 0.6);
        rootGroup.add(m);
      });
    } else {
      const memMat = makeOrganelleMat('membrana', 0x38bdf8, light, { transparent: true, opacity: 0.28, doubleSide: true, roughness: 0.2 });
      rootGroup.add(new THREE.Mesh(
        new THREE.SphereGeometry(2.0, bigSegW, bigSegH, Math.PI * 0.22, Math.PI * 1.56, 0, Math.PI),
        memMat,
      ));

      const cytoMat = makeOrganelleMat('citoplasma', 0x1d4ed8, light, { transparent: true, opacity: 0.16, doubleSide: true });
      rootGroup.add(new THREE.Mesh(
        new THREE.SphereGeometry(1.9, medSegW, medSegH, Math.PI * 0.22, Math.PI * 1.56, 0, Math.PI),
        cytoMat,
      ));
    }

    const nucPos = isPlant ? new THREE.Vector3(0.85, 0.42, 0.12) : new THREE.Vector3(-0.1, 0.1, -0.05);
    const nucR = isPlant ? 0.54 : 0.68;
    const nucMat = makeOrganelleMat('nucleo', 0xa855f7, light, { roughness: 0.3, doubleSide: true });
    const nucShell = new THREE.Mesh(
      new THREE.SphereGeometry(nucR, medSegW, medSegH, Math.PI * 0.35, Math.PI * 1.55),
      nucMat,
    );
    nucShell.position.copy(nucPos);
    rootGroup.add(nucShell);

    const nucleolusMat = makeOrganelleMat('nucleo', 0x581c87, light, { roughness: 0.25 });
    const nucleolus = new THREE.Mesh(new THREE.SphereGeometry(nucR * 0.42, light ? 12 : 18, light ? 10 : 14), nucleolusMat);
    nucleolus.position.copy(nucPos);
    rootGroup.add(nucleolus);

    const erMat = makeOrganelleMat('reticulo', 0xf472b6, light, { roughness: 0.35 });
    for (let i = 0; i < 3; i += 1) {
      const torus = new THREE.Mesh(
        new THREE.TorusGeometry(nucR + 0.16 + i * 0.14, 0.045, light ? 6 : 10, light ? 18 : 28, Math.PI * 0.9),
        erMat,
      );
      torus.position.copy(nucPos);
      torus.rotation.set(0.5 + i * 0.25, -0.6 + i * 0.2, 0.2);
      rootGroup.add(torus);
    }

    // Mitocôndrias 3D compartilhando 1 única geometria
    const mitoMat = makeOrganelleMat('mitocondria', 0xfb7185, light, { roughness: 0.32 });
    const mitoGeo = new THREE.CapsuleGeometry(0.14, 0.3, capSegs, capRad);
    const mitoPositions = isPlant
      ? [[1.15, -0.25, 0.28], [-0.45, -0.82, 0.48], [0.42, -0.78, -0.55]]
      : [[1.05, 0.55, 0.42], [-1.05, -0.42, 0.58], [0.68, -0.82, 0.35], [-0.88, 0.65, -0.55]];
    mitoPositions.forEach(([x, y, z], i) => {
      const m = new THREE.Mesh(mitoGeo, mitoMat);
      m.position.set(x, y, z);
      m.rotation.set(0.4 + i, 0.8 + i * 0.6, 0.5);
      rootGroup.add(m);
    });

    // Ribossomos 3D em InstancedMesh (1 draw call para os 16)
    const riboMat = makeOrganelleMat('ribossomos', 0xfbbf24, light, { roughness: 0.25 });
    const riboGeo = new THREE.SphereGeometry(0.055, light ? 6 : 10, light ? 6 : 10);
    const riboInst = new THREE.InstancedMesh(riboGeo, riboMat, 16);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 16; i += 1) {
      const a = i * 2.39996;
      const r = 1.05 + (i % 3) * 0.24;
      dummy.position.set(Math.cos(a) * r, ((i % 5) - 2) * 0.36, Math.sin(a) * r * 0.72);
      dummy.updateMatrix();
      riboInst.setMatrixAt(i, dummy.matrix);
    }
    riboInst.instanceMatrix.needsUpdate = true;
    rootGroup.add(riboInst);

    applyHighlight(currentHighlight);
  }

  function applyHighlight(orgId) {
    currentHighlight = orgId;
    orgMaterials.forEach((mats, id) => {
      const isHighlighted = id === orgId;
      for (const m of mats) {
        m.emissiveIntensity = isHighlighted ? 0.65 : 0.06;
      }
    });
    if (isReducedMotion()) renderOnce();
  }

  function renderOnce(now = performance.now()) {
    if (disposed || !active || contextLost) return;
    const reduced = isReducedMotion();
    const t = reduced ? 0 : (now - start) / 1000;
    if (!reduced) {
      rootGroup.rotation.y = Math.sin(t * 0.28) * 0.38;
      const pulse = 0.52 + 0.25 * Math.sin(t * 4);
      const activeMats = orgMaterials.get(currentHighlight);
      if (activeMats) {
        for (const m of activeMats) m.emissiveIntensity = pulse;
      }
    }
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
      buildCell(currentType);
    }
    syncLoop();
  });

  buildCell('plant');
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
    setCellType(type) {
      if (type !== currentType) {
        buildCell(type);
        renderOnce();
      }
    },
    setHighlight: applyHighlight,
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
