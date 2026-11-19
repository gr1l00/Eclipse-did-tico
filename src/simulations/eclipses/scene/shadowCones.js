import * as THREE from 'three';

/**
 * Material shader suave para cones de sombra (Umbra e Penumbra):
 * - Bordas macias por Fresnel (sem linhas duras ou wireframes artificiais)
 * - Atenuação gradual ao longo do comprimento do cone
 */
function createSoftShadowMaterial({ color, opacity, edgePower = 1.6 }) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
      uEdgePower: { value: edgePower },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uEdgePower;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        // vUv.y = 0 na base junto ao astro, vUv.y = 1 na ponta distante do cone
        float lengthFade = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
        float facing = abs(dot(normalize(vNormal), normalize(vViewDir)));
        float softEdge = pow(facing, uEdgePower);
        float alpha = uOpacity * lengthFade * mix(0.28, 1.0, softEdge);
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
}

function buildDualShadowCone({ baseRadius, umbraLength, umbraTip, penumbraEndRadius, penumbraLength }) {
  const group = new THREE.Group();

  // Cone de Umbra (sombra total interna, mais escura e convergente)
  // CylinderGeometry: radiusTop fica em +Y (ponta distante após rotação +PI/2 em X), radiusBottom em -Y (base no astro)
  const umbraGeo = new THREE.CylinderGeometry(umbraTip, baseRadius, umbraLength, 40, 1, true);
  const umbraMat = createSoftShadowMaterial({
    color: '#0b1224',
    opacity: 0.72,
    edgePower: 1.4,
  });
  const umbraMesh = new THREE.Mesh(umbraGeo, umbraMat);
  umbraMesh.rotation.x = Math.PI / 2;
  umbraMesh.position.z = umbraLength / 2;

  // Contorno óptico muito sutil da umbra para leitura clara em projetores
  const rimGeo = new THREE.CylinderGeometry(umbraTip, baseRadius, umbraLength, 40, 1, true);
  const rimMat = createSoftShadowMaterial({
    color: '#7aa5e8',
    opacity: 0.16,
    edgePower: 0.6,
  });
  const rimMesh = new THREE.Mesh(rimGeo, rimMat);
  rimMesh.rotation.x = Math.PI / 2;
  rimMesh.position.z = umbraLength / 2;

  // Cone de Penumbra (sombra parcial externa, levemente divergente e bem suave)
  const penumbraGeo = new THREE.CylinderGeometry(penumbraEndRadius, baseRadius, penumbraLength, 40, 1, true);
  const penumbraMat = createSoftShadowMaterial({
    color: '#1b2847',
    opacity: 0.26,
    edgePower: 1.8,
  });
  const penumbraMesh = new THREE.Mesh(penumbraGeo, penumbraMat);
  penumbraMesh.rotation.x = Math.PI / 2;
  penumbraMesh.position.z = penumbraLength / 2;

  group.add(penumbraMesh, umbraMesh, rimMesh);
  return group;
}

/**
 * Cones de sombra suaves (Umbra + Penumbra) da Terra e da Lua.
 */
export function createShadowCones() {
  const earthShadowCone = buildDualShadowCone({
    baseRadius: 3.85,
    umbraLength: 34,
    umbraTip: 0.18,
    penumbraEndRadius: 6.4,
    penumbraLength: 32,
  });

  const moonShadowCone = buildDualShadowCone({
    baseRadius: 1.22,
    umbraLength: 19,
    umbraTip: 0.14,
    penumbraEndRadius: 2.7,
    penumbraLength: 18,
  });

  return { earthShadowCone, moonShadowCone };
}
