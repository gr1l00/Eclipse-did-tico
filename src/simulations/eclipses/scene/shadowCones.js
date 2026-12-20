import * as THREE from 'three';

/**
 * Material shader suave para cones de sombra (Umbra e Penumbra):
 * - Bordas macias por Fresnel (sem linhas duras ou wireframes artificiais)
 * - Atenuação gradual ao longo do comprimento do cone
 * - Contorno óptico opcional integrado no mesmo draw call (sem mesh duplicada)
 */
function createSoftShadowMaterial({
  color,
  opacity,
  edgePower = 1.6,
  rimColor = '#7aa5e8',
  rimOpacity = 0.0,
}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
      uEdgePower: { value: edgePower },
      uRimColor: { value: new THREE.Color(rimColor) },
      uRimOpacity: { value: rimOpacity },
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
      uniform vec3 uRimColor;
      uniform float uRimOpacity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        // vUv.y = 0 na base junto ao astro, vUv.y = 1 na ponta distante do cone
        float lengthFade = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
        float facing = abs(dot(normalize(vNormal), normalize(vViewDir)));
        float softEdge = pow(facing, uEdgePower);
        float baseAlpha = uOpacity * lengthFade * mix(0.28, 1.0, softEdge);

        float rimAlpha = uRimOpacity > 0.0
          ? uRimOpacity * lengthFade * mix(0.28, 1.0, pow(facing, 0.6))
          : 0.0;

        float alpha = clamp(baseAlpha + rimAlpha * (1.0 - baseAlpha), 0.0, 1.0);
        vec3 col = alpha > 0.001
          ? mix(uColor, uRimColor, clamp(rimAlpha / alpha, 0.0, 1.0))
          : uColor;

        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
}

function buildDualShadowCone({
  baseRadius,
  umbraLength,
  umbraTip,
  penumbraEndRadius,
  penumbraLength,
  radialSegments = 32,
}) {
  const group = new THREE.Group();

  // Cone de Umbra (sombra total interna + contorno óptico sutil integrado em 1 draw call)
  const umbraGeo = new THREE.CylinderGeometry(umbraTip, baseRadius, umbraLength, radialSegments, 1, true);
  const umbraMat = createSoftShadowMaterial({
    color: '#0b1224',
    opacity: 0.72,
    edgePower: 1.4,
    rimColor: '#7aa5e8',
    rimOpacity: 0.16,
  });
  const umbraMesh = new THREE.Mesh(umbraGeo, umbraMat);
  umbraMesh.rotation.x = Math.PI / 2;
  umbraMesh.position.z = umbraLength / 2;

  // Cone de Penumbra (sombra parcial externa, levemente divergente e bem suave)
  const penumbraGeo = new THREE.CylinderGeometry(
    penumbraEndRadius,
    baseRadius,
    penumbraLength,
    radialSegments,
    1,
    true
  );
  const penumbraMat = createSoftShadowMaterial({
    color: '#1b2847',
    opacity: 0.26,
    edgePower: 1.8,
  });
  const penumbraMesh = new THREE.Mesh(penumbraGeo, penumbraMat);
  penumbraMesh.rotation.x = Math.PI / 2;
  penumbraMesh.position.z = penumbraLength / 2;

  group.add(penumbraMesh, umbraMesh);
  return group;
}

/**
 * Cones de sombra suaves (Umbra + Penumbra) da Terra e da Lua.
 */
export function createShadowCones({ isLight = false } = {}) {
  const radialSegments = isLight ? 24 : 36;

  const earthShadowCone = buildDualShadowCone({
    baseRadius: 3.85,
    umbraLength: 34,
    umbraTip: 0.18,
    penumbraEndRadius: 6.4,
    penumbraLength: 32,
    radialSegments,
  });

  const moonShadowCone = buildDualShadowCone({
    baseRadius: 1.22,
    umbraLength: 19,
    umbraTip: 0.14,
    penumbraEndRadius: 2.7,
    penumbraLength: 18,
    radialSegments,
  });

  return { earthShadowCone, moonShadowCone };
}
