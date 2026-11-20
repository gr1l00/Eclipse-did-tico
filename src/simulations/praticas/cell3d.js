import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

/**
 * Célula Animal e Vegetal 3D com corte transversal interativo (Three.js).
 */
export function mountCell3D(container) {
  const width = container.clientWidth || 560;
  const height = 340;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070c17);

  const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
  camera.position.set(0.2, 2.2, 6.2);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  container.replaceChildren(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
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

  function registerOrg(id, mat) {
    if (!orgMaterials.has(id)) orgMaterials.set(id, []);
    orgMaterials.get(id).push(mat);
  }

  function makeOrganelleMat(id, color, opts = {}) {
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: opts.roughness ?? 0.35,
      metalness: opts.metalness ?? 0.08,
      transparent: opts.transparent ?? false,
      opacity: opts.opacity ?? 1,
      side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
      emissive: new THREE.Color(color),
      emissiveIntensity: 0.08,
    });
    registerOrg(id, mat);
    return mat;
  }

  function buildCell(type) {
    currentType = type;
    while (rootGroup.children.length) rootGroup.remove(rootGroup.children[0]);
    orgMaterials = new Map();

    const isPlant = type === 'plant';

    // Envoltório externo com corte frontal aberto (phiLength = 1.45 * PI) para enxergar o interior em 3D!
    if (isPlant) {
      // Parede celular hexagonal 3D aberta na frente
      const wallMat = makeOrganelleMat('parede', 0x22c55e, { transparent: true, opacity: 0.34, doubleSide: true, roughness: 0.4 });
      const wallGeo = new THREE.CylinderGeometry(2.05, 2.05, 2.5, 6, 1, false, Math.PI * 0.25, Math.PI * 1.5);
      const wall = new THREE.Mesh(wallGeo, wallMat);
      rootGroup.add(wall);

      const wallWire = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.CylinderGeometry(2.06, 2.06, 2.52, 6)),
        new THREE.LineBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.55 }),
      );
      rootGroup.add(wallWire);

      // Membrana plasmática interna
      const memMat = makeOrganelleMat('membrana', 0x38bdf8, { transparent: true, opacity: 0.22, doubleSide: true });
      const mem = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 2.34, 6, 1, false, Math.PI * 0.25, Math.PI * 1.5), memMat);
      rootGroup.add(mem);

      // Citoplasma base
      const cytoMat = makeOrganelleMat('citoplasma', 0x0f293a, { transparent: true, opacity: 0.38, doubleSide: true });
      const cyto = new THREE.Mesh(new THREE.CylinderGeometry(1.86, 1.86, 0.22, 6), cytoMat);
      cyto.position.y = -1.04;
      rootGroup.add(cyto);

      // Grande vacúolo central translúcido
      const vacMat = makeOrganelleMat('vacuolo', 0x38bdf8, { transparent: true, opacity: 0.42, roughness: 0.15 });
      const vac = new THREE.Mesh(new THREE.SphereGeometry(0.92, 28, 20), vacMat);
      vac.scale.set(1.05, 0.82, 0.85);
      vac.position.set(-0.32, -0.05, -0.1);
      rootGroup.add(vac);

      // Cloroplastos 3D (cápsulas verdes)
      const chloroMat = makeOrganelleMat('cloroplasto', 0x10b981, { roughness: 0.3 });
      const chloroPositions = [
        [-1.15, 0.62, 0.35], [-1.05, -0.58, 0.52], [0.95, -0.62, 0.45],
        [0.15, 0.86, -0.45], [-0.95, 0.15, -0.82], [1.15, 0.25, -0.52],
      ];
      chloroPositions.forEach(([x, y, z], i) => {
        const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.32, 8, 14), chloroMat);
        m.position.set(x, y, z);
        m.rotation.set(i * 0.7, i * 1.1, 0.6);
        rootGroup.add(m);
      });
    } else {
      // Célula Animal: esfera orgânica 3D com corte de 1/4 aberto na frente
      const memMat = makeOrganelleMat('membrana', 0x38bdf8, { transparent: true, opacity: 0.28, doubleSide: true, roughness: 0.2 });
      const shell = new THREE.Mesh(
        new THREE.SphereGeometry(2.0, 36, 28, Math.PI * 0.22, Math.PI * 1.56, 0, Math.PI),
        memMat,
      );
      rootGroup.add(shell);

      const cytoMat = makeOrganelleMat('citoplasma', 0x1d4ed8, { transparent: true, opacity: 0.16, doubleSide: true });
      const inner = new THREE.Mesh(
        new THREE.SphereGeometry(1.9, 32, 24, Math.PI * 0.22, Math.PI * 1.56, 0, Math.PI),
        cytoMat,
      );
      rootGroup.add(inner);
    }

    // Núcleo 3D com corte + nucléolo interno
    const nucPos = isPlant ? new THREE.Vector3(0.85, 0.42, 0.12) : new THREE.Vector3(-0.1, 0.1, -0.05);
    const nucR = isPlant ? 0.54 : 0.68;
    const nucMat = makeOrganelleMat('nucleo', 0xa855f7, { roughness: 0.3, doubleSide: true });
    const nucShell = new THREE.Mesh(
      new THREE.SphereGeometry(nucR, 28, 22, Math.PI * 0.35, Math.PI * 1.55),
      nucMat,
    );
    nucShell.position.copy(nucPos);
    rootGroup.add(nucShell);

    const nucleolusMat = makeOrganelleMat('nucleo', 0x581c87, { roughness: 0.25 });
    const nucleolus = new THREE.Mesh(new THREE.SphereGeometry(nucR * 0.42, 20, 16), nucleolusMat);
    nucleolus.position.copy(nucPos);
    rootGroup.add(nucleolus);

    // Retículo endoplasmático / Golgi (arcos toroidais rosados perto do núcleo)
    const erMat = makeOrganelleMat('reticulo', 0xf472b6, { roughness: 0.35 });
    for (let i = 0; i < 3; i += 1) {
      const torus = new THREE.Mesh(new THREE.TorusGeometry(nucR + 0.16 + i * 0.14, 0.045, 10, 28, Math.PI * 0.9), erMat);
      torus.position.copy(nucPos);
      torus.rotation.set(0.5 + i * 0.25, -0.6 + i * 0.2, 0.2);
      rootGroup.add(torus);
    }

    // Mitocôndrias 3D (cápsulas coral)
    const mitoMat = makeOrganelleMat('mitocondria', 0xfb7185, { roughness: 0.32 });
    const mitoPositions = isPlant
      ? [[1.15, -0.25, 0.28], [-0.45, -0.82, 0.48], [0.42, -0.78, -0.55]]
      : [[1.05, 0.55, 0.42], [-1.05, -0.42, 0.58], [0.68, -0.82, 0.35], [-0.88, 0.65, -0.55]];
    mitoPositions.forEach(([x, y, z], i) => {
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.3, 8, 14), mitoMat);
      m.position.set(x, y, z);
      m.rotation.set(0.4 + i, 0.8 + i * 0.6, 0.5);
      rootGroup.add(m);
    });

    // Ribossomos 3D (esferas douradas)
    const riboMat = makeOrganelleMat('ribossomos', 0xfbbf24, { roughness: 0.25 });
    for (let i = 0; i < 16; i += 1) {
      const a = i * 2.39996;
      const r = 1.05 + (i % 3) * 0.24;
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), riboMat);
      m.position.set(Math.cos(a) * r, ((i % 5) - 2) * 0.36, Math.sin(a) * r * 0.72);
      rootGroup.add(m);
    }

    applyHighlight(currentHighlight);
  }

  function applyHighlight(orgId) {
    currentHighlight = orgId;
    orgMaterials.forEach((mats, id) => {
      const active = id === orgId;
      for (const m of mats) {
        m.emissiveIntensity = active ? 0.65 : 0.06;
      }
    });
  }

  let rafId = null;
  const start = performance.now();
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function animate(now) {
    const t = reduceMotion.matches ? 0 : (now - start) / 1000;
    if (!reduceMotion.matches) {
      rootGroup.rotation.y = Math.sin(t * 0.28) * 0.38;
    }
    const pulse = 0.52 + 0.25 * Math.sin(t * 4);
    const activeMats = orgMaterials.get(currentHighlight);
    if (activeMats) {
      for (const m of activeMats) m.emissiveIntensity = pulse;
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

  buildCell('plant');
  rafId = requestAnimationFrame(animate);

  return {
    setCellType(type) {
      if (type !== currentType) buildCell(type);
    },
    setHighlight: applyHighlight,
    dispose() {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      renderer.dispose();
      container.replaceChildren();
    },
  };
}
