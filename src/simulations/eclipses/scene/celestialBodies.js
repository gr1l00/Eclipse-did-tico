import * as THREE from 'three';
import {
  createEarthTextures,
  createMoonTextures,
  createRadialGlowTexture,
  createStarSpriteTexture,
  createSunTexture,
} from './textures.js';

/**
 * Campo estelar profundo com variação de brilho e cor espectral suave.
 */
export function createStarfield() {
  const group = new THREE.Group();
  const sprite = createStarSpriteTexture();

  const makeLayer = (count, spreadMin, spreadMax, size, opacity) => {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);

    // Paleta realista de estrelas (azuis-brancas, brancas, amarelas suaves)
    const palette = [
      new THREE.Color('#dbeafe'),
      new THREE.Color('#f8fafc'),
      new THREE.Color('#fef3c7'),
      new THREE.Color('#bfdbfe'),
      new THREE.Color('#fde68a'),
    ];

    for (let i = 0; i < count; i++) {
      // Distribuição esférica ao redor da cena (nunca cruza o sistema planetário)
      const u = Math.random();
      const v = Math.random();
      const theta = 2 * Math.PI * u;
      const phi = Math.acos(2 * v - 1);
      const r = spreadMin + Math.random() * (spreadMax - spreadMin);

      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const c = palette[Math.floor(Math.random() * palette.length)];
      const dim = 0.55 + Math.random() * 0.45;
      colors[i * 3] = c.r * dim;
      colors[i * 3 + 1] = c.g * dim;
      colors[i * 3 + 2] = c.b * dim;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
      size,
      map: sprite,
      vertexColors: true,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    return new THREE.Points(geometry, material);
  };

  group.add(makeLayer(1800, 320, 780, 2.2, 0.72));
  group.add(makeLayer(420, 290, 640, 4.2, 0.9));
  return group;
}

/**
 * Sol com fotosfera granulada e coroa luminosa em camadas aditivas suaves.
 */
export function createSun(radius = 12) {
  const sunGeo = new THREE.SphereGeometry(radius, 48, 48);
  const sunMat = new THREE.MeshBasicMaterial({
    map: createSunTexture(),
  });
  const sunMesh = new THREE.Mesh(sunGeo, sunMat);
  sunMesh.userData = { name: 'Sun' };

  // Coroa interna quente
  const innerCorona = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createRadialGlowTexture(
        'rgba(255, 250, 224, 0.95)',
        'rgba(255, 198, 88, 0.42)',
        'rgba(242, 146, 36, 0.08)'
      ),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  innerCorona.scale.set(radius * 3.3, radius * 3.3, 1);
  sunMesh.add(innerCorona);

  // Halo solar externo sutil
  const outerCorona = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createRadialGlowTexture(
        'rgba(255, 212, 120, 0.35)',
        'rgba(242, 165, 62, 0.14)',
        'rgba(220, 110, 30, 0.03)'
      ),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  outerCorona.scale.set(radius * 5.6, radius * 5.6, 1);
  sunMesh.add(outerCorona);

  return { sunMesh, innerCorona, outerCorona };
}

/**
 * Terra com inclinação axial real (23,5°), nuvens em rotação suave e
 * atmosfera Fresnel iluminada.
 */
export function createEarth(radius = 3.9) {
  const earthGroup = new THREE.Group();
  const earthTilt = new THREE.Group();
  earthTilt.rotation.z = THREE.MathUtils.degToRad(23.5);
  earthGroup.add(earthTilt);

  const { map, roughnessMap, cloudsMap } = createEarthTextures();

  const earthGeo = new THREE.SphereGeometry(radius, 48, 48);
  const earthMat = new THREE.MeshStandardMaterial({
    map,
    roughnessMap,
    roughness: 0.82,
    metalness: 0.05,
  });
  const earthMesh = new THREE.Mesh(earthGeo, earthMat);
  earthMesh.castShadow = true;
  earthMesh.receiveShadow = true;
  earthMesh.userData = { name: 'Earth' };
  earthTilt.add(earthMesh);

  // Camada de nuvens ligeiramente acima da superfície
  const cloudGeo = new THREE.SphereGeometry(radius * 1.018, 40, 40);
  const cloudMat = new THREE.MeshStandardMaterial({
    map: cloudsMap,
    transparent: true,
    opacity: 0.82,
    roughness: 0.95,
    depthWrite: false,
  });
  const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
  cloudMesh.receiveShadow = true;
  earthTilt.add(cloudMesh);

  // Halo atmosférico Fresnel suave
  const atmoGeo = new THREE.SphereGeometry(radius * 1.09, 40, 40);
  const atmoMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color('#62b2ff') },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float rim = 1.0 - max(0.0, dot(vNormal, vViewDir));
        float glow = pow(rim, 3.0) * 0.78;
        gl_FragColor = vec4(uColor, glow);
      }
    `,
    transparent: true,
    side: THREE.FrontSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const atmosphereMesh = new THREE.Mesh(atmoGeo, atmoMat);
  earthTilt.add(atmosphereMesh);

  return { earthGroup, earthTilt, earthMesh, cloudMesh };
}

/**
 * Lua com relevo de crateras, mares lunares na face voltada para a Terra,
 * suporte a tom avermelhado durante eclipse lunar ("Lua de Sangue") e
 * marcador didático opcional na face visível.
 */
export function createMoon(radius = 1.25) {
  const { map, bumpMap } = createMoonTextures();

  const moonGeo = new THREE.SphereGeometry(radius, 36, 36);
  const moonMat = new THREE.MeshStandardMaterial({
    map,
    bumpMap,
    bumpScale: 0.045,
    roughness: 0.92,
    metalness: 0.02,
    emissive: new THREE.Color('#000000'),
    emissiveIntensity: 0,
  });

  const moonMesh = new THREE.Mesh(moonGeo, moonMat);
  moonMesh.castShadow = true;
  moonMesh.receiveShadow = true;
  moonMesh.userData = { name: 'Moon' };

  // Marcador didático elegante na face sempre voltada para a Terra (+X local)
  const moonMark = new THREE.Group();
  const pinDot = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 16, 16),
    new THREE.MeshBasicMaterial({ color: '#f26d6b' })
  );
  const pinRing = new THREE.Mesh(
    new THREE.RingGeometry(0.24, 0.34, 24),
    new THREE.MeshBasicMaterial({
      color: '#ffd5d4',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    })
  );
  pinRing.rotation.y = Math.PI / 2;
  pinRing.position.x = 0.06;
  moonMark.add(pinDot, pinRing);
  moonMark.position.set(radius + 0.04, 0, 0);
  moonMesh.add(moonMark);

  // Atualiza efeito visual de "Lua de Sangue" durante eclipse lunar total
  const bloodColor = new THREE.Color('#b83b1d');
  const whiteColor = new THREE.Color('#ffffff');
  const eclipsedTint = new THREE.Color('#d97856');

  function setLunarEclipseIntensity(intensity) {
    const t = THREE.MathUtils.clamp(intensity, 0, 1);
    moonMat.color.copy(whiteColor).lerp(eclipsedTint, t * 0.72);
    moonMat.emissive.copy(bloodColor);
    moonMat.emissiveIntensity = t * 0.42;
  }

  return { moonMesh, moonMark, setLunarEclipseIntensity };
}
