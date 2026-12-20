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

const SPECTRUM = [
  { name: 'Vermelho', color: 0xef4444, lambdaOffset: -1.0 },
  { name: 'Laranja', color: 0xf97316, lambdaOffset: -0.66 },
  { name: 'Amarelo', color: 0xfacc15, lambdaOffset: -0.33 },
  { name: 'Verde', color: 0x22c55e, lambdaOffset: 0.0 },
  { name: 'Ciano', color: 0x06b6d4, lambdaOffset: 0.34 },
  { name: 'Azul', color: 0x3b82f6, lambdaOffset: 0.68 },
  { name: 'Violeta', color: 0x9333ea, lambdaOffset: 1.0 },
];

export const PRISM_MATERIALS = {
  crown: { label: 'Vidro comum (n ≈ 1,52)', n: 1.52, baseDev: 0.42, spread: 0.14 },
  flint: { label: 'Cristal flint (n ≈ 1,66)', n: 1.66, baseDev: 0.52, spread: 0.23 },
  diamond: { label: 'Diamante (n ≈ 2,42)', n: 2.42, baseDev: 0.68, spread: 0.36 },
};

const _dir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

function makeBeamMesh(sharedGeo, color, opacity = 0.92) {
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  return new THREE.Mesh(sharedGeo, mat);
}

function positionBeam(mesh, a, b, radius) {
  _dir.subVectors(b, a);
  const len = _dir.length();
  if (len < 0.001) {
    mesh.visible = false;
    return;
  }
  mesh.visible = true;
  mesh.position.copy(a).addScaledVector(_dir, 0.5);
  mesh.scale.set(radius, len, radius);
  mesh.quaternion.setFromUnitVectors(_up, _dir.divideScalar(len));
}

/**
 * Cena Three.js interativa de decomposição da luz branca em um prisma triangular 3D.
 */
export function mountPrism3D(container, options = {}) {
  const width = container.clientWidth || 560;
  const height = 310;
  const lightInit = isLightMode();

  const safe = createSafeWebGLRenderer(THREE);
  if (!safe) {
    throw new Error('WebGL 2 indisponível para a cena do prisma 3D.');
  }
  const { renderer } = safe;
  renderer.setSize(width, height);
  container.replaceChildren(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070b14);

  const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
  camera.position.set(0.3, 2.3, 8.2);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = !isReducedMotion();
  controls.dampingFactor = 0.07;
  controls.enablePan = false;
  controls.minDistance = 4.5;
  controls.maxDistance = 14;
  controls.target.set(0.55, 0.05, 0);

  scene.add(new THREE.AmbientLight(0xcbd5e1, 0.7));
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.45);
  keyLight.position.set(-4, 6, 5);
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.9);
  rimLight.position.set(5, 3, -4);
  scene.add(rimLight);

  const grid = new THREE.GridHelper(14, 18, 0x1e293b, 0x111a2c);
  grid.position.y = -1.38;
  scene.add(grid);

  // Prisma triangular equilátero translúcido (sem transmission / segundo render pass)
  const side = 2.35;
  const hTri = (Math.sqrt(3) / 2) * side;
  const shape = new THREE.Shape();
  shape.moveTo(-side / 2, -hTri / 3);
  shape.lineTo(side / 2, -hTri / 3);
  shape.lineTo(0, (2 * hTri) / 3);
  shape.closePath();

  const prismGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.75,
    bevelEnabled: !lightInit,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  prismGeo.translate(0, 0, -0.875);

  const prismMat = lightInit
    ? new THREE.MeshLambertMaterial({
        color: 0xdbeafe,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
      })
    : new THREE.MeshStandardMaterial({
        color: 0xdbeafe,
        transparent: true,
        opacity: 0.24,
        roughness: 0.08,
        metalness: 0.06,
        side: THREE.DoubleSide,
      });
  const prismMesh = new THREE.Mesh(prismGeo, prismMat);
  scene.add(prismMesh);

  const edgesMat = new THREE.LineBasicMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.75 });
  prismMesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(prismGeo, 25), edgesMat));

  // Anteparo escuro à direita
  const screenX = 4.25;
  const screenMat = lightInit
    ? new THREE.MeshLambertMaterial({ color: 0x0f172a })
    : new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85, metalness: 0.1 });
  const screenMesh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.0, 2.5), screenMat);
  screenMesh.position.set(screenX, 0.05, 0);
  scene.add(screenMesh);

  // Geometrias compartilhadas para feixes e faixas no anteparo
  const sharedBeamGeo = new THREE.CylinderGeometry(1, 1, 1, lightInit ? 8 : 12, 1, false);
  const sharedSpotGeo = new THREE.PlaneGeometry(0.22, 1.55);

  const incidentCore = makeBeamMesh(sharedBeamGeo, 0xffffff, 0.96);
  const incidentGlow = makeBeamMesh(sharedBeamGeo, 0xe0f2fe, 0.28);
  scene.add(incidentCore, incidentGlow);

  const spectralMeshes = SPECTRUM.map((band) => {
    const inside = makeBeamMesh(sharedBeamGeo, band.color, 0.48);
    const outside = makeBeamMesh(sharedBeamGeo, band.color, 0.92);
    const glow = makeBeamMesh(sharedBeamGeo, band.color, 0.24);
    const spot = new THREE.Mesh(
      sharedSpotGeo,
      new THREE.MeshBasicMaterial({
        color: band.color,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    spot.rotation.y = -Math.PI / 2;
    scene.add(inside, outside, glow, spot);
    return { band, inside, outside, glow, spot };
  });

  const photonGeo = new THREE.SphereGeometry(0.05, lightInit ? 6 : 10, lightInit ? 6 : 10);
  const photonMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const photons = Array.from({ length: 5 }, () => {
    const m = new THREE.Mesh(photonGeo, photonMat);
    scene.add(m);
    return m;
  });

  let incidentStart = new THREE.Vector3(-4.1, -0.5, 0);
  const entryPoint = new THREE.Vector3(-0.56, 0.2, 0);
  const exitPoint = new THREE.Vector3();
  const hitPoint = new THREE.Vector3();

  let active = true;
  let contextLost = false;
  let disposed = false;
  let rafId = null;
  const start = performance.now();

  function updatePhotons(t) {
    for (let idx = 0; idx < photons.length; idx += 1) {
      const u = (t * 0.65 + idx / photons.length) % 1;
      photons[idx].position.lerpVectors(incidentStart, entryPoint, u);
    }
  }

  function renderOnce(now = performance.now()) {
    if (disposed || !active || contextLost) return;
    const t = isReducedMotion() ? 0 : (now - start) / 1000;
    updatePhotons(t);
    controls.update();
    renderer.render(scene, camera);
  }

  function updateRays(angleDeg, materialKey) {
    const matInfo = PRISM_MATERIALS[materialKey] || PRISM_MATERIALS.crown;

    prismMat.color.setHex(
      materialKey === 'diamond' ? 0xf0f9ff : materialKey === 'flint' ? 0xe0e7ff : 0xdbeafe,
    );
    edgesMat.color.setHex(
      materialKey === 'diamond' ? 0xe0f2fe : materialKey === 'flint' ? 0xa5b4fc : 0x93c5fd,
    );

    const normAng = (angleDeg - 47) / 19;
    const inElev = 0.28 - normAng * 0.32;
    const dirIn = _dir.set(Math.cos(inElev), Math.sin(inElev), 0).normalize();
    incidentStart.copy(entryPoint).addScaledVector(dirIn, -3.95);

    positionBeam(incidentCore, incidentStart, entryPoint, 0.044);
    positionBeam(incidentGlow, incidentStart, entryPoint, 0.11);

    const angleFactor = 1 + Math.abs(normAng) * 0.22;
    const centerDev = matInfo.baseDev * angleFactor - normAng * 0.14;
    const halfFan = matInfo.spread * (0.88 + Math.abs(normAng) * 0.28);

    spectralMeshes.forEach(({ band, inside, outside, glow, spot }) => {
      const internalAngle = inElev * 0.3 - 0.08 - band.lambdaOffset * matInfo.spread * 0.45;
      const exitX = 0.56 + band.lambdaOffset * 0.04;
      const exitY = Math.max(-0.56, Math.min(0.88, entryPoint.y + Math.tan(internalAngle) * (exitX - entryPoint.x)));
      exitPoint.set(exitX, exitY, 0);

      const outAngle = inElev - centerDev - band.lambdaOffset * halfFan;
      const dx = screenX - 0.08 - exitPoint.x;
      const hitY = Math.max(-1.26, Math.min(1.32, exitPoint.y + Math.tan(outAngle) * dx));
      hitPoint.set(screenX - 0.08, hitY, 0);

      positionBeam(inside, entryPoint, exitPoint, 0.02);
      positionBeam(outside, exitPoint, hitPoint, 0.024);
      positionBeam(glow, exitPoint, hitPoint, 0.062);

      spot.position.set(screenX - 0.075, hitY, 0);
      spot.rotation.z = Math.PI / 2;
      const bandWidth = Math.max(0.16, Math.min(0.32, (halfFan * dx * 2) / 6.2));
      spot.scale.set(bandWidth / 0.22, 1, 1);
    });

    if (isReducedMotion()) renderOnce();

    const spreadDeg = Math.round(((halfFan * 2 * 180) / Math.PI) * 10) / 10;
    return { spreadDeg, n: matInfo.n };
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
    syncLoop();
  });

  updateRays(46, 'crown');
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
    update: updateRays,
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
