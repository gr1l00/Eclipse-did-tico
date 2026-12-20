import * as THREE from 'three';
import { createOrbitalDiscTexture } from './textures.js';

/**
 * Constrói os guias geométricos didáticos:
 * - Plano da Eclíptica e trajetória da Terra
 * - Plano Orbital Lunar e anel da órbita lunar
 * - Linha dos Nós (InstancedMesh único) e marcadores luminosos Nó A (Ascendente) e Nó B (Descendente)
 * - Linha de alinhamento Sol–Terra (exibida nos passos de alinhamento/eclipse)
 */
export function createOrbitalGuides({ earthOrbitRadius, moonOrbitRadius, isLight = false }) {
  // --- 1. Plano da Eclíptica ---
  const eclipticTex = createOrbitalDiscTexture('92, 169, 255', 0.24, 0.1);
  const eclipticPlaneMesh = new THREE.Mesh(
    new THREE.CircleGeometry(earthOrbitRadius + 28, isLight ? 64 : 96),
    new THREE.MeshBasicMaterial({
      map: eclipticTex,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  eclipticPlaneMesh.rotation.x = -Math.PI / 2;

  // Trilha da órbita terrestre (torus ultrafino para espessura consistente em WebGL)
  const earthOrbitRing = new THREE.Mesh(
    new THREE.TorusGeometry(earthOrbitRadius, 0.16, 8, isLight ? 96 : 160),
    new THREE.MeshBasicMaterial({
      color: '#5ca9ff',
      transparent: true,
      opacity: 0.55,
    })
  );
  earthOrbitRing.rotation.x = Math.PI / 2;

  // --- 2. Grupo do Plano Orbital Lunar ---
  const lunarOrbitGroup = new THREE.Group();

  const lunarTex = createOrbitalDiscTexture('242, 185, 75', 0.34, 0.16);
  const lunarPlaneMesh = new THREE.Mesh(
    new THREE.CircleGeometry(moonOrbitRadius + 2.4, isLight ? 48 : 72),
    new THREE.MeshBasicMaterial({
      map: lunarTex,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  lunarPlaneMesh.rotation.x = -Math.PI / 2;
  lunarOrbitGroup.add(lunarPlaneMesh);

  // Anel brilhante da órbita lunar (garante leitura nítida no projetor)
  const lunarOrbitRing = new THREE.Mesh(
    new THREE.TorusGeometry(moonOrbitRadius, 0.11, 8, isLight ? 72 : 120),
    new THREE.MeshBasicMaterial({
      color: '#f8e6ba',
      transparent: true,
      opacity: 0.88,
    })
  );
  lunarOrbitRing.rotation.x = Math.PI / 2;
  lunarOrbitGroup.add(lunarOrbitRing);

  // --- 3. Linha dos Nós + Nó A e Nó B ---
  const nodeLineGroup = new THREE.Group();

  // Linha dos nós tracejada em 1 único InstancedMesh (1 draw call em vez de 21)
  const halfLen = moonOrbitRadius + 6.5;
  const dashLen = 1.3;
  const gapLen = 0.85;
  const dashGeo = new THREE.CylinderGeometry(0.085, 0.085, dashLen, 8);
  dashGeo.rotateZ(Math.PI / 2);
  const dashMat = new THREE.MeshBasicMaterial({
    color: '#3dd6a3',
    transparent: true,
    opacity: 0.85,
  });

  const dashPositions = [];
  for (let x = -halfLen; x <= halfLen; x += dashLen + gapLen) {
    // Deixa um respiro limpo exatamente sobre a Terra
    if (Math.abs(x) < 4.5) continue;
    dashPositions.push(x);
  }

  const dashInstanced = new THREE.InstancedMesh(dashGeo, dashMat, dashPositions.length);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < dashPositions.length; i += 1) {
    dummy.position.set(dashPositions[i], 0, 0);
    dummy.updateMatrix();
    dashInstanced.setMatrixAt(i, dummy.matrix);
  }
  dashInstanced.instanceMatrix.needsUpdate = true;
  nodeLineGroup.add(dashInstanced);

  const nodeCoreGeo = new THREE.SphereGeometry(0.72, 16, 16);
  const nodeHaloGeo = new THREE.RingGeometry(0.95, 1.32, 28);

  const createNodeMarker = (colorHex, emissiveHex, xPos, userName) => {
    const holder = new THREE.Group();
    holder.position.set(xPos, 0, 0);

    const core = new THREE.Mesh(
      nodeCoreGeo,
      new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: emissiveHex,
        emissiveIntensity: 0.65,
        roughness: 0.35,
      })
    );
    core.userData = { name: userName };

    const halo = new THREE.Mesh(
      nodeHaloGeo,
      new THREE.MeshBasicMaterial({
        color: colorHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      })
    );
    halo.rotation.x = -Math.PI / 2;

    holder.add(core, halo);
    return { holder, core, halo };
  };

  const nodeA = createNodeMarker('#3dd6a3', '#159e72', moonOrbitRadius, 'NodeA');
  const nodeB = createNodeMarker('#f26d6b', '#b83232', -moonOrbitRadius, 'NodeB');
  nodeLineGroup.add(nodeA.holder, nodeB.holder);

  // --- 4. Linha guia de alinhamento Sol–Terra (eixo dos nós) ---
  const alignGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-(earthOrbitRadius + 38), 0, 0),
    new THREE.Vector3(earthOrbitRadius + 38, 0, 0),
  ]);
  const alignMat = new THREE.LineDashedMaterial({
    color: '#f2b94b',
    dashSize: 2.5,
    gapSize: 1.5,
    transparent: true,
    opacity: 0.45,
  });
  const alignmentLineMesh = new THREE.Line(alignGeo, alignMat);
  alignmentLineMesh.computeLineDistances();

  return {
    eclipticPlaneMesh,
    earthOrbitRing,
    lunarOrbitGroup,
    lunarPlaneMesh,
    lunarOrbitRing,
    nodeLineGroup,
    nodeAMesh: nodeA.core,
    nodeBMesh: nodeB.core,
    nodeAHalo: nodeA.halo,
    nodeBHalo: nodeB.halo,
    alignmentLineMesh,
  };
}
