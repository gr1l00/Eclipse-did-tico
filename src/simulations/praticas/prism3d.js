import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const SPECTRUM = [
  { name: 'Vermelho', color: 0xef4444, offset: -0.024 },
  { name: 'Laranja', color: 0xf97316, offset: -0.015 },
  { name: 'Amarelo', color: 0xfacc15, offset: -0.007 },
  { name: 'Verde', color: 0x22c55e, offset: 0.002 },
  { name: 'Ciano', color: 0x06b6d4, offset: 0.012 },
  { name: 'Azul', color: 0x3b82f6, offset: 0.023 },
  { name: 'Violeta', color: 0x9333ea, offset: 0.036 },
];

export const PRISM_MATERIALS = {
  crown: { label: 'Vidro comum (n ≈ 1,52)', n: 1.52, disp: 1.0 },
  flint: { label: 'Cristal flint (n ≈ 1,66)', n: 1.66, disp: 1.55 },
  diamond: { label: 'Diamante (n ≈ 2,42)', n: 2.42, disp: 2.3 },
};

function makeBeamMesh(color, opacity = 0.92) {
  const geo = new THREE.CylinderGeometry(1, 1, 1, 12, 1, false);
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  return new THREE.Mesh(geo, mat);
}

function positionBeam(mesh, a, b, radius) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  if (len < 0.001) {
    mesh.visible = false;
    return;
  }
  mesh.visible = true;
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.scale.set(radius, len, radius);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
}

/**
 * Monta uma cena Three.js interativa de decomposição da luz branca em um prisma triangular 3D.
 */
export function mountPrism3D(container) {
  const width = container.clientWidth || 560;
  const height = 310;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070b14);

  const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
  camera.position.set(0.4, 2.5, 8.2);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  container.replaceChildren(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.enablePan = false;
  controls.minDistance = 4.5;
  controls.maxDistance = 14;
  controls.target.set(0.5, 0.1, 0);

  // Iluminação ambiente + destaque de vidro
  scene.add(new THREE.AmbientLight(0xcbd5e1, 0.65));
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.4);
  keyLight.position.set(-4, 6, 5);
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.9);
  rimLight.position.set(5, 3, -4);
  scene.add(rimLight);

  // Mesa / grade sutil de laboratório
  const grid = new THREE.GridHelper(14, 18, 0x1e293b, 0x111a2c);
  grid.position.y = -1.35;
  scene.add(grid);

  // Prisma triangular equilátero extrudado
  const side = 2.3;
  const hTri = (Math.sqrt(3) / 2) * side;
  const shape = new THREE.Shape();
  shape.moveTo(-side / 2, -hTri / 3);
  shape.lineTo(side / 2, -hTri / 3);
  shape.lineTo(0, (2 * hTri) / 3);
  shape.closePath();

  const extrudeSettings = {
    depth: 1.7,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
  };
  const prismGeo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
  prismGeo.translate(0, 0, -0.85);

  const prismMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.24,
    roughness: 0.06,
    metalness: 0.05,
    transmission: 0.35,
    side: THREE.DoubleSide,
  });
  const prismMesh = new THREE.Mesh(prismGeo, prismMat);
  scene.add(prismMesh);

  const edgesGeo = new THREE.EdgesGeometry(prismGeo, 25);
  const edgesMat = new THREE.LineBasicMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.72 });
  prismMesh.add(new THREE.LineSegments(edgesGeo, edgesMat));

  // Anteparo escuro à direita onde o arco-íris se projeta
  const screenX = 4.25;
  const screenGroup = new THREE.Group();
  const screenMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 2.7, 2.4),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85, metalness: 0.1 }),
  );
  screenMesh.position.set(screenX, 0.05, 0);
  screenGroup.add(screenMesh);
  scene.add(screenGroup);

  // Feixe incidente branco + halo
  const incidentCore = makeBeamMesh(0xffffff, 0.96);
  const incidentGlow = makeBeamMesh(0xe0f2fe, 0.3);
  scene.add(incidentCore, incidentGlow);

  // Feixes refratados internos, emergentes e faixas projetadas no anteparo
  const spectralMeshes = SPECTRUM.map((band) => {
    const inside = makeBeamMesh(band.color, 0.45);
    const outside = makeBeamMesh(band.color, 0.9);
    const glow = makeBeamMesh(band.color, 0.24);
    const spot = new THREE.Mesh(
      new THREE.PlaneGeometry(0.24, 1.55),
      new THREE.MeshBasicMaterial({
        color: band.color,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    spot.rotation.y = -Math.PI / 2;
    scene.add(inside, outside, glow, spot);
    return { band, inside, outside, glow, spot };
  });

  // Partículas luminosas fluindo pelo feixe incidente
  const photonGeo = new THREE.SphereGeometry(0.05, 10, 10);
  const photonMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const photons = Array.from({ length: 5 }, () => {
    const m = new THREE.Mesh(photonGeo, photonMat);
    scene.add(m);
    return m;
  });

  let incidentStart = new THREE.Vector3(-4.2, -0.45, 0);
  const entryPoint = new THREE.Vector3(-0.56, 0.16, 0);

  function updateRays(angleDeg, materialKey) {
    const matInfo = PRISM_MATERIALS[materialKey] || PRISM_MATERIALS.crown;
    const rad = ((angleDeg - 45) * Math.PI) / 180;
    // Direção do feixe branco incidente (vinda da esquerda-baixo em direção à face esquerda do prisma)
    const dirIn = new THREE.Vector3(Math.cos(rad * 0.75 + 0.18), Math.sin(rad * 0.75 + 0.18), 0).normalize();
    incidentStart = entryPoint.clone().addScaledVector(dirIn, -3.9);

    positionBeam(incidentCore, incidentStart, entryPoint, 0.045);
    positionBeam(incidentGlow, incidentStart, entryPoint, 0.11);

    // Lei de Snell aproximada em 2D no plano XY para as 2 faces (ângulo de ápice A = 60°)
    const nBase = matInfo.n;
    const i1 = (angleDeg * Math.PI) / 180;
    const apex = Math.PI / 3; // 60°

    let minSpotY = Infinity;
    let maxSpotY = -Infinity;

    spectralMeshes.forEach(({ band, inside, outside, glow, spot }) => {
      const nLambda = nBase + band.offset * matInfo.disp * 2.2;
      const sinR1 = Math.min(0.95, Math.sin(i1) / nLambda);
      const r1 = Math.asin(sinR1);
      const r2 = apex - r1;
      const sinI2 = Math.min(0.985, nLambda * Math.sin(r2));
      const i2 = Math.asin(sinI2);

      // Ângulo total de desvio δ = i1 + i2 - A
      const deviation = i1 + i2 - apex;
      const inAngle = dirIn.y > 0 ? Math.atan2(dirIn.y, dirIn.x) - (i1 - r1) : -(i1 - r1);
      const exitX = 0.56 + (band.offset * 1.4);
      const exitY = entryPoint.y + Math.tan(inAngle) * (exitX - entryPoint.x);
      const exitPoint = new THREE.Vector3(exitX, Math.max(-0.58, Math.min(0.95, exitY)), 0);

      const outAngle = Math.atan2(dirIn.y, dirIn.x) - deviation;
      const dx = screenX - 0.08 - exitPoint.x;
      const hitY = exitPoint.y + Math.tan(outAngle) * dx;
      const clampedHitY = Math.max(-1.25, Math.min(1.3, hitY));
      const hitPoint = new THREE.Vector3(screenX - 0.08, clampedHitY, 0);

      positionBeam(inside, entryPoint, exitPoint, 0.022);
      positionBeam(outside, exitPoint, hitPoint, 0.026);
      positionBeam(glow, exitPoint, hitPoint, 0.068);

      spot.position.set(screenX - 0.075, clampedHitY, 0);
      spot.rotation.z = Math.PI / 2;
      minSpotY = Math.min(minSpotY, clampedHitY);
      maxSpotY = Math.max(maxSpotY, clampedHitY);
    });

    const spreadDeg = Math.round(((maxSpotY - minSpotY) * 14 + 3) * 10) / 10;
    return { spreadDeg, n: nBase };
  }

  let rafId = null;
  const start = performance.now();
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function animate(now) {
    const t = reduceMotion.matches ? 0 : (now - start) / 1000;
    photons.forEach((p, idx) => {
      const u = (t * 0.65 + idx / photons.length) % 1;
      p.position.lerpVectors(incidentStart, entryPoint, u);
    });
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

  updateRays(46, 'crown');
  rafId = requestAnimationFrame(animate);

  return {
    update: updateRays,
    dispose() {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      renderer.dispose();
      container.replaceChildren();
    },
  };
}
