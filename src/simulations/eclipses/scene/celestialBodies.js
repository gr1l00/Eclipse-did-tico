import * as THREE from 'three';
import earthCloudsUrl from '../assets/textures/earth_clouds.png';
import earthDayUrl from '../assets/textures/earth_day.jpg';
import earthNormalUrl from '../assets/textures/earth_normal.jpg';
import earthSpecularUrl from '../assets/textures/earth_specular.jpg';
import moonUrl from '../assets/textures/moon.jpg';
import { createRadialGlowTexture, createStarSpriteTexture } from './textures.js';

const textureLoader = new THREE.TextureLoader();

function loadColorTexture(url, anisotropy = 8) {
  const tex = textureLoader.load(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function loadDataTexture(url, anisotropy = 8) {
  const tex = textureLoader.load(url);
  tex.anisotropy = anisotropy;
  return tex;
}

/**
 * Campo estelar profundo com múltiplas magnitudes e faixa sutil da Via Láctea.
 */
export function createStarfield() {
  const group = new THREE.Group();
  const sprite = createStarSpriteTexture();

  const palette = [
    new THREE.Color('#dbeafe'),
    new THREE.Color('#ffffff'),
    new THREE.Color('#fef3c7'),
    new THREE.Color('#bfdbfe'),
    new THREE.Color('#fde68a'),
    new THREE.Color('#e0e7ff'),
  ];

  const makeLayer = (count, spreadMin, spreadMax, size, opacity, galacticBand = false) => {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);

    const bandTilt = new THREE.Euler(0.62, 0.35, -0.45);
    const vec = new THREE.Vector3();

    for (let i = 0; i < count; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = 2 * Math.PI * u;
      const r = spreadMin + Math.random() * (spreadMax - spreadMin);

      if (galacticBand) {
        // Distribuição concentrada em uma faixa suave (Via Láctea)
        const lat = (Math.random() + Math.random() + Math.random() - 1.5) * 0.24;
        vec.set(
          r * Math.cos(lat) * Math.cos(theta),
          r * Math.sin(lat),
          r * Math.cos(lat) * Math.sin(theta)
        );
        vec.applyEuler(bandTilt);
      } else {
        const phi = Math.acos(2 * v - 1);
        vec.set(
          r * Math.sin(phi) * Math.cos(theta),
          r * Math.cos(phi),
          r * Math.sin(phi) * Math.sin(theta)
        );
      }

      positions[i * 3] = vec.x;
      positions[i * 3 + 1] = vec.y;
      positions[i * 3 + 2] = vec.z;

      const c = palette[Math.floor(Math.random() * palette.length)];
      const dim = galacticBand ? 0.28 + Math.random() * 0.42 : 0.5 + Math.random() * 0.5;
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

  group.add(makeLayer(2000, 380, 920, 1.9, 0.72, false));
  group.add(makeLayer(1100, 420, 860, 2.6, 0.45, true));
  group.add(makeLayer(280, 340, 740, 4.4, 0.92, false));
  return group;
}

/**
 * Sol com shader GLSL animado de plasma convectivo, escurecimento de bordo realista
 * e coroa volumétrica em camadas aditivas.
 */
export function createSun(radius = 11.5) {
  const sunGeo = new THREE.SphereGeometry(radius, 64, 64);

  const sunUniforms = {
    uTime: { value: 0 },
  };

  const sunMat = new THREE.ShaderMaterial({
    uniforms: sunUniforms,
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vLocalPos;
      varying vec3 vViewDir;
      void main() {
        vLocalPos = normalize(position);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vNormal;
      varying vec3 vLocalPos;
      varying vec3 vViewDir;

      // Ruído 3D leve para granulação solar contínua sem costuras UV
      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(
            mix(hash(i + vec3(0, 0, 0)), hash(i + vec3(1, 0, 0)), f.x),
            mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x),
            f.y
          ),
          mix(
            mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x),
            mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x),
            f.y
          ),
          f.z
        );
      }

      float fbm(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 5; i++) {
          v += a * noise(p);
          p = p * 2.04 + vec3(0.13, -0.09, 0.17);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        float t = uTime * 0.16;
        vec3 p = vLocalPos * 4.2;
        float n1 = fbm(p + vec3(t, -t * 0.6, t * 0.4));
        float n2 = fbm(p * 2.1 - vec3(t * 0.8, t * 0.5, -t * 0.3) + n1 * 1.4);
        float plasma = clamp(n1 * 0.55 + n2 * 0.6, 0.0, 1.0);

        // Escurecimento de bordo físico (centro branco-dourado, borda laranja-intensa)
        float ndv = clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0);
        float limb = pow(ndv, 0.48);

        vec3 deepOrange = vec3(0.84, 0.28, 0.04);
        vec3 richGold   = vec3(0.99, 0.66, 0.14);
        vec3 hotCore    = vec3(1.00, 0.96, 0.78);

        vec3 col = mix(deepOrange, richGold, smoothstep(0.2, 0.75, plasma));
        col = mix(col, hotCore, smoothstep(0.55, 0.96, plasma * limb + 0.18));
        col *= mix(0.76, 1.18, limb);

        // Brilho quente sutil na cromosfera da borda
        float rimFlare = pow(1.0 - ndv, 3.0) * 0.35;
        col += vec3(1.0, 0.58, 0.16) * rimFlare;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const sunMesh = new THREE.Mesh(sunGeo, sunMat);
  sunMesh.userData = { name: 'Sun' };

  // Coroa interna luminosa
  const innerCorona = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createRadialGlowTexture(
        'rgba(255, 252, 232, 0.95)',
        'rgba(255, 194, 86, 0.42)',
        'rgba(240, 134, 28, 0.08)'
      ),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  innerCorona.scale.set(radius * 3.4, radius * 3.4, 1);
  sunMesh.add(innerCorona);

  // Halo solar externo amplo e sutil
  const outerCorona = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createRadialGlowTexture(
        'rgba(255, 214, 128, 0.32)',
        'rgba(242, 160, 56, 0.12)',
        'rgba(216, 102, 24, 0.025)'
      ),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  outerCorona.scale.set(radius * 6.0, radius * 6.0, 1);
  sunMesh.add(outerCorona);

  function updateSun(elapsedTime) {
    sunUniforms.uTime.value = elapsedTime;
    const pulse = 1 + Math.sin(elapsedTime * 1.35) * 0.024;
    innerCorona.scale.set(radius * 3.4 * pulse, radius * 3.4 * pulse, 1);
  }

  return { sunMesh, updateSun };
}

/**
 * Terra fotorrealista baseada em mapas reais da NASA (Blue Marble, relevo normal,
 * máscara especular oceânica e camada de nuvens de satélite), com atmosfera Rayleigh
 * sensível à direção do Sol (incluindo leve brilho azulado diurno e crepúsculo sutil).
 */
export function createEarth(radius = 3.9) {
  const earthGroup = new THREE.Group();
  const earthTilt = new THREE.Group();
  earthTilt.rotation.z = THREE.MathUtils.degToRad(23.5);
  earthGroup.add(earthTilt);

  const dayMap = loadColorTexture(earthDayUrl, 8);
  const normalMap = loadDataTexture(earthNormalUrl, 8);
  const specularMap = loadDataTexture(earthSpecularUrl, 8);
  const cloudsMap = loadColorTexture(earthCloudsUrl, 8);

  const earthGeo = new THREE.SphereGeometry(radius, 64, 64);
  const earthMat = new THREE.MeshPhongMaterial({
    map: dayMap,
    normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    specularMap,
    specular: new THREE.Color('#6fa9dc'),
    shininess: 24,
  });
  const earthMesh = new THREE.Mesh(earthGeo, earthMat);
  earthMesh.castShadow = true;
  earthMesh.receiveShadow = true;
  earthMesh.userData = { name: 'Earth' };
  earthTilt.add(earthMesh);

  // Camada real de nuvens de satélite ligeiramente acima da superfície
  const cloudGeo = new THREE.SphereGeometry(radius * 1.015, 64, 64);
  const cloudMat = new THREE.MeshLambertMaterial({
    map: cloudsMap,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
  cloudMesh.receiveShadow = true;
  earthTilt.add(cloudMesh);

  const atmoUniforms = {
    uSunDir: { value: new THREE.Vector3(-1, 0, 0) },
  };

  // Atmosfera interna (espalhamento Rayleigh no bordo diurno + toque quente no crepúsculo)
  const innerAtmoGeo = new THREE.SphereGeometry(radius * 1.028, 48, 48);
  const innerAtmoMat = new THREE.ShaderMaterial({
    uniforms: atmoUniforms,
    vertexShader: `
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float rim = pow(1.0 - max(0.0, dot(N, V)), 2.8);
        float sunDot = dot(N, normalize(uSunDir));
        float daySide = smoothstep(-0.22, 0.55, sunDot);
        float twilight = smoothstep(-0.28, 0.04, sunDot) * (1.0 - smoothstep(0.0, 0.32, sunDot));

        vec3 dayBlue = vec3(0.38, 0.72, 1.0);
        vec3 sunsetGlow = vec3(0.96, 0.56, 0.34);
        vec3 color = mix(dayBlue, sunsetGlow, twilight * 0.42);
        float alpha = rim * (0.12 + 0.78 * daySide);
        gl_FragColor = vec4(color, alpha);
      }
    `,
    transparent: true,
    side: THREE.FrontSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const innerAtmoMesh = new THREE.Mesh(innerAtmoGeo, innerAtmoMat);
  earthTilt.add(innerAtmoMesh);

  // Halo atmosférico externo (silhueta azul etérea contra o espaço)
  const outerAtmoGeo = new THREE.SphereGeometry(radius * 1.135, 48, 48);
  const outerAtmoMat = new THREE.ShaderMaterial({
    uniforms: atmoUniforms,
    vertexShader: `
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float edge = pow(max(0.0, 0.62 - dot(N, V)), 3.2);
        float sunDot = dot(N, normalize(uSunDir));
        float dayFactor = smoothstep(-0.35, 0.5, sunDot);
        vec3 skyBlue = vec3(0.32, 0.66, 1.0);
        gl_FragColor = vec4(skyBlue, edge * (0.1 + 0.62 * dayFactor));
      }
    `,
    transparent: true,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const outerAtmoMesh = new THREE.Mesh(outerAtmoGeo, outerAtmoMat);
  earthTilt.add(outerAtmoMesh);

  function setSunDirection(dir) {
    atmoUniforms.uSunDir.value.copy(dir);
  }

  return { earthGroup, earthTilt, earthMesh, cloudMesh, setSunDirection };
}

/**
 * Lua fotorrealista com textura real da NASA (crateras e mares lunares),
 * relevo via bumpMap, efeito "Lua de Sangue" no eclipse lunar e marcador didático opcional.
 */
export function createMoon(radius = 1.25) {
  const moonColorMap = loadColorTexture(moonUrl, 8);
  const moonBumpMap = loadDataTexture(moonUrl, 8);

  const moonGeo = new THREE.SphereGeometry(radius, 48, 48);
  const moonMat = new THREE.MeshStandardMaterial({
    map: moonColorMap,
    bumpMap: moonBumpMap,
    bumpScale: 0.038,
    roughness: 0.94,
    metalness: 0.0,
    emissive: new THREE.Color('#000000'),
    emissiveIntensity: 0,
  });

  const moonMesh = new THREE.Mesh(moonGeo, moonMat);
  moonMesh.castShadow = true;
  moonMesh.receiveShadow = true;
  moonMesh.userData = { name: 'Moon' };

  // Marcador discreto na face sempre voltada para a Terra (+X local)
  const moonMark = new THREE.Group();
  const pinDot = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 16, 16),
    new THREE.MeshBasicMaterial({ color: '#f26d6b' })
  );
  const pinRing = new THREE.Mesh(
    new THREE.RingGeometry(0.22, 0.31, 24),
    new THREE.MeshBasicMaterial({
      color: '#ffd5d4',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    })
  );
  pinRing.rotation.y = Math.PI / 2;
  pinRing.position.x = 0.05;
  moonMark.add(pinDot, pinRing);
  moonMark.position.set(radius + 0.03, 0, 0);
  moonMesh.add(moonMark);

  const bloodColor = new THREE.Color('#b8381a');
  const whiteColor = new THREE.Color('#ffffff');
  const eclipsedTint = new THREE.Color('#d97652');

  function setLunarEclipseIntensity(intensity) {
    const t = THREE.MathUtils.clamp(intensity, 0, 1);
    moonMat.color.copy(whiteColor).lerp(eclipsedTint, t * 0.72);
    moonMat.emissive.copy(bloodColor);
    moonMat.emissiveIntensity = t * 0.44;
  }

  return { moonMesh, moonMark, setLunarEclipseIntensity };
}
