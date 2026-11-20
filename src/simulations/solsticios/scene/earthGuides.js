import * as THREE from 'three';
import { DEG_TO_RAD, SEASON_MARKERS } from '../physics/seasonsMath.js';

function createCircleRing(
  radius,
  color,
  opacity = 0.9,
  dashed = false,
  segments = 128,
  dashSize = 0.35,
  gapSize = 0.22
) {
  const pts = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
  }
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  const mat = dashed
    ? new THREE.LineDashedMaterial({
        color,
        transparent: true,
        opacity,
        dashSize,
        gapSize,
      })
    : new THREE.LineBasicMaterial({ color, transparent: true, opacity });
  const line = new THREE.Line(geo, mat);
  if (dashed) line.computeLineDistances();
  return line;
}

/**
 * Cria todas as guias didáticas em 3D sobre o globo da Terra:
 * - Linhas imaginárias (Equador, Trópicos de Câncer e Capricórnio, Círculos Polares)
 * - Eixo de rotação (Polo Norte e Polo Sul) + seta de rotação
 * - Anel da latitude selecionada + ponto marcador no meridiano do meio-dia
 * - Raios de luz solar paralelos (sempre alinhados na direção Sol -> Terra)
 */
export function createEarthGuides(earthRadius = 5.4) {
  const rLine = earthRadius * 1.022;

  // Grupo das linhas imaginárias (preso ao earthTilt)
  const latitudeGroup = new THREE.Group();

  const equatorRing = createCircleRing(rLine, 0xf43f5e, 0.95, false);
  latitudeGroup.add(equatorRing);

  // Anéis unitários (raio 1) escalados dinamicamente pela latitude (~5x no mundo)
  const unitCancer = createCircleRing(1, 0xf59e0b, 0.88, true, 128, 0.08, 0.05);
  const unitCapricorn = createCircleRing(1, 0xf59e0b, 0.88, true, 128, 0.08, 0.05);
  const unitArctic = createCircleRing(1, 0x38bdf8, 0.85, true, 128, 0.08, 0.05);
  const unitAntarctic = createCircleRing(1, 0x38bdf8, 0.85, true, 128, 0.08, 0.05);
  latitudeGroup.add(unitCancer, unitCapricorn, unitArctic, unitAntarctic);

  // Grupo da latitude selecionada pelo usuário
  const selectedLatGroup = new THREE.Group();
  const selectedLatRing = createCircleRing(1, 0x3dd6a3, 0.96, false);
  selectedLatGroup.add(selectedLatRing);

  const latPin = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0x3dd6a3 })
  );
  const latPinHalo = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0x3dd6a3, transparent: true, opacity: 0.28 })
  );
  latPin.add(latPinHalo);
  selectedLatGroup.add(latPin);

  // Eixo de rotação (haste atravessando Polo Norte e Polo Sul)
  const axisGroup = new THREE.Group();
  const axisLen = earthRadius * 2.95;
  const axisRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, axisLen, 16),
    new THREE.MeshBasicMaterial({ color: 0xf4f1ea, transparent: true, opacity: 0.88 })
  );
  axisGroup.add(axisRod);

  const northCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0x60a5fa })
  );
  northCap.position.set(0, axisLen * 0.5, 0);
  const southCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xf2b94b })
  );
  southCap.position.set(0, -axisLen * 0.5, 0);
  axisGroup.add(northCap, southCap);

  // Arco de rotação ao redor do Polo Norte (anti-horário visto de cima = Oeste -> Leste)
  const spinArcPts = [];
  const spinArcR = earthRadius * 0.34;
  const spinArcEnd = Math.PI * 1.45;
  for (let i = 0; i <= 32; i++) {
    const a = (i / 32) * spinArcEnd;
    spinArcPts.push(new THREE.Vector3(Math.cos(a) * spinArcR, axisLen * 0.43, -Math.sin(a) * spinArcR));
  }
  const spinArc = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(spinArcPts),
    new THREE.LineBasicMaterial({ color: 0xf4f1ea, transparent: true, opacity: 0.78 })
  );
  axisGroup.add(spinArc);

  // Ponta de seta no final do arco para indicar claramente o sentido Oeste -> Leste
  const spinArrow = new THREE.Mesh(
    new THREE.ConeGeometry(0.14, 0.36, 10),
    new THREE.MeshBasicMaterial({ color: 0xf4f1ea, transparent: true, opacity: 0.88 })
  );
  const endPt = spinArcPts[spinArcPts.length - 1];
  const tangent = new THREE.Vector3(-Math.sin(spinArcEnd), 0, -Math.cos(spinArcEnd)).normalize();
  spinArrow.position.copy(endPt);
  spinArrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
  axisGroup.add(spinArrow);

  // Raios de luz solar paralelos (presos ao earthGroup, sempre apontando do Sol para a Terra)
  const sunRaysGroup = new THREE.Group();
  const rayOffsets = [-0.82, -0.55, -0.275, 0, 0.275, 0.55, 0.82];
  const rayStartDist = earthRadius * 2.45;
  const rayEndDist = earthRadius * 1.18;

  const rayShaftMat = new THREE.MeshBasicMaterial({
    color: 0xf8c860,
    transparent: true,
    opacity: 0.72,
  });
  const rayHeadMat = new THREE.MeshBasicMaterial({
    color: 0xfde68a,
    transparent: true,
    opacity: 0.92,
  });

  // Os raios chegam ao longo de +X -> -X (local +X = direção do Sol)
  rayOffsets.forEach((frac) => {
    const y = frac * earthRadius * 0.94;
    const isCenter = Math.abs(frac) < 0.01;
    const len = rayStartDist - rayEndDist;
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(isCenter ? 0.055 : 0.036, isCenter ? 0.055 : 0.036, len, 10),
      rayShaftMat
    );
    shaft.rotation.z = Math.PI / 2;
    shaft.position.set(rayEndDist + len * 0.5, y, 0);
    sunRaysGroup.add(shaft);

    const head = new THREE.Mesh(
      new THREE.ConeGeometry(isCenter ? 0.17 : 0.13, 0.42, 12),
      rayHeadMat
    );
    head.rotation.z = Math.PI / 2; // ponta apontando para -X (em direção à Terra)
    head.position.set(rayEndDist - 0.12, y, 0);
    sunRaysGroup.add(head);
  });

  function positionUnitRing(ring, latDeg) {
    const rad = latDeg * DEG_TO_RAD;
    const r = Math.max(0.01, Math.cos(rad) * rLine);
    const y = Math.sin(rad) * rLine;
    ring.scale.set(r, 1, r);
    ring.position.y = y;
    ring.visible = Math.abs(latDeg) > 0.6 && Math.abs(latDeg) < 89.4;
  }

  function updateLatitudeRings(axialTiltDeg, latitudeDeg, toSunLocalDir) {
    // Trópicos em ±axialTiltDeg; Círculos Polares em ±(90 - axialTiltDeg)
    const showClimateCircles = axialTiltDeg >= 1.5;
    if (showClimateCircles) {
      positionUnitRing(unitCancer, axialTiltDeg);
      positionUnitRing(unitCapricorn, -axialTiltDeg);
      positionUnitRing(unitArctic, 90 - axialTiltDeg);
      positionUnitRing(unitAntarctic, -(90 - axialTiltDeg));
    } else {
      unitCancer.visible = false;
      unitCapricorn.visible = false;
      unitArctic.visible = false;
      unitAntarctic.visible = false;
    }

    // Anel da latitude selecionada
    const latRad = latitudeDeg * DEG_TO_RAD;
    const rSel = Math.max(0.02, Math.cos(latRad) * (rLine * 1.006));
    const ySel = Math.sin(latRad) * (rLine * 1.006);
    selectedLatRing.scale.set(rSel, 1, rSel);
    selectedLatRing.position.y = ySel;

    // Posiciona o pino no meridiano iluminado (meio-dia solar na latitude selecionada)
    const horizLen = Math.hypot(toSunLocalDir.x, toSunLocalDir.z) || 1;
    latPin.position.set(
      (toSunLocalDir.x / horizLen) * rSel,
      ySel,
      (toSunLocalDir.z / horizLen) * rSel
    );
  }

  return {
    latitudeGroup,
    selectedLatGroup,
    axisGroup,
    sunRaysGroup,
    northCap,
    southCap,
    latPin,
    updateLatitudeRings,
  };
}

/**
 * Cria a órbita da Terra ao redor do Sol + os 4 marcos sazonais no plano da eclíptica.
 */
export function createOrbitGuides(orbitRadius = 68) {
  const group = new THREE.Group();

  // Anel orbital suave
  const orbitRing = createCircleRing(orbitRadius, 0x5ca9ff, 0.42, false, 180);
  group.add(orbitRing);

  // Plano translúcido da eclíptica
  const discGeo = new THREE.RingGeometry(16, orbitRadius + 4, 96);
  const discMat = new THREE.MeshBasicMaterial({
    color: 0x1b3a68,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
  });
  const disc = new THREE.Mesh(discGeo, discMat);
  disc.rotation.x = Math.PI / 2;
  group.add(disc);

  // 4 marcadores dos Solstícios e Equinócios na órbita
  const markerAnchors = {};
  SEASON_MARKERS.forEach((m) => {
    const rad = m.lambdaDeg * DEG_TO_RAD;
    const x = Math.cos(rad) * orbitRadius;
    const z = -Math.sin(rad) * orbitRadius;

    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(1.15, 16, 16),
      new THREE.MeshBasicMaterial({ color: m.color })
    );
    dot.position.set(x, 0, z);
    group.add(dot);

    const halo = new THREE.Mesh(
      new THREE.RingGeometry(1.5, 2.2, 32),
      new THREE.MeshBasicMaterial({
        color: m.color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.45,
      })
    );
    halo.rotation.x = Math.PI / 2;
    dot.add(halo);

    markerAnchors[m.id] = { mesh: dot, marker: m };
  });

  return { orbitGroup: group, markerAnchors };
}
