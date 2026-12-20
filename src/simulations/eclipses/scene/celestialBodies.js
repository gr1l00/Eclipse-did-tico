import * as THREE from 'three';
import earthCloudsUrl from '../assets/textures/earth_clouds.webp';
import earthDayUrl from '../assets/textures/earth_day.webp';
import earthDayLowUrl from '../assets/textures/earth_day_low.webp';
import earthNormalUrl from '../assets/textures/earth_normal.webp';
import earthSpecularUrl from '../assets/textures/earth_specular.webp';
import moonUrl from '../assets/textures/moon.webp';
import {
  createRadialGlowTexture,
  createStarSpriteTexture,
  createSunSurfaceTexture,
} from './textures.js';

const textureLoader = new THREE.TextureLoader();

function resolveAnisotropy(isLight, maxAnisotropy = 4) {
  const cap = Math.max(1, Number(maxAnisotropy) || 1);
  return Math.min(isLight ? 1 : 4, cap);
}

function loadColorTexture(url, anisotropy, onLoad) {
  const tex = textureLoader.load(url, onLoad);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function loadDataTexture(url, anisotropy, onLoad) {
  const tex = textureLoader.load(url, onLoad);
  tex.anisotropy = anisotropy;
  return tex;
}

/**
 * Campo estelar profundo com suporte a Modo Leve (~900 estrelas em 1 camada)
 * e alternância dinâmica sem recriar a cena.
 */
export function createStarfield({ isLight = false } = {}) {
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

    for (let i = 0; i < count; i += 1) {
      const u = Math.random();
      const v = Math.random();
      const theta = 2 * Math.PI * u;
      const r = spreadMin + Math.random() * (spreadMax - spreadMin);

      if (galacticBand) {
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

  const primaryCount = isLight ? 900 : 2000;
  const baseLayer = makeLayer(primaryCount, 380, 920, isLight ? 2.2 : 1.9, isLight ? 0.78 : 0.72, false);
  group.add(baseLayer);

  let extraLayers = [];
  const ensureFullLayers = () => {
    if (extraLayers.length > 0) return;
    extraLayers = [
      makeLayer(1100, 420, 860, 2.6, 0.45, true),
      makeLayer(280, 340, 740, 4.4, 0.92, false),
    ];
    extraLayers.forEach((layer) => group.add(layer));
  };

  if (!isLight) {
    ensureFullLayers();
  }

  group.userData.setLightMode = (nextIsLight) => {
    if (nextIsLight) {
      baseLayer.geometry.setDrawRange(0, Math.min(900, primaryCount));
      extraLayers.forEach((layer) => {
        layer.visible = false;
      });
    } else {
      baseLayer.geometry.setDrawRange(0, Infinity);
      ensureFullLayers();
      extraLayers.forEach((layer) => {
        layer.visible = true;
      });
    }
  };

  return group;
}

/**
 * Sol com shader GLSL otimizado (3 oitavas no modo completo) ou textura 256x128
 * pré-assada + escurecimento de bordo no Modo Leve / movimento reduzido.
 * Reutiliza 1 único canvas radial de brilho tingido via SpriteMaterial.color.
 */
export function createSun(radius = 11.5, { isLight = false, reducedMotion = false } = {}) {
  const segW = isLight ? 32 : 48;
  const segH = isLight ? 24 : 36;
  const sunGeo = new THREE.SphereGeometry(radius, segW, segH);

  const sunUniforms = {
    uTime: { value: 0 },
  };

  let lightSunTex = null;
  let useLightShader = Boolean(isLight || reducedMotion);
  let currentReducedMotion = Boolean(reducedMotion);

  const createLightSunMaterial = () => {
    if (!lightSunTex) {
      lightSunTex = createSunSurfaceTexture();
    }
    return new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: lightSunTex },
        uTime: sunUniforms.uTime,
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
        uniform sampler2D uMap;
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vec2 uv = vec2(vUv.x + uTime * 0.008, vUv.y);
          vec3 baseCol = texture2D(uMap, uv).rgb;
          float ndv = clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0);
          float limb = pow(ndv, 0.46);
          vec3 col = baseCol * mix(0.74, 1.18, limb);
          col += vec3(1.0, 0.58, 0.16) * (pow(1.0 - ndv, 3.0) * 0.34);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
  };

  const createFullSunMaterial = () =>
    new THREE.ShaderMaterial({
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

        // Otimizado para 3 oitavas + 1 camada de detalhe (~60% menos custo de shader)
        float fbm(vec3 p) {
          float v = 0.0;
          float a = 0.54;
          for (int i = 0; i < 3; i++) {
            v += a * noise(p);
            p = p * 2.08 + vec3(0.13, -0.09, 0.17);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          float t = uTime * 0.16;
          vec3 p = vLocalPos * 4.2;
          float n1 = fbm(p + vec3(t, -t * 0.6, t * 0.4));
          float n2 = noise(p * 3.1 - vec3(t * 0.8, t * 0.5, -t * 0.3) + n1 * 1.45);
          float plasma = clamp(n1 * 0.62 + n2 * 0.46, 0.0, 1.0);

          float ndv = clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0);
          float limb = pow(ndv, 0.48);

          vec3 deepOrange = vec3(0.84, 0.28, 0.04);
          vec3 richGold   = vec3(0.99, 0.66, 0.14);
          vec3 hotCore    = vec3(1.00, 0.96, 0.78);

          vec3 col = mix(deepOrange, richGold, smoothstep(0.2, 0.75, plasma));
          col = mix(col, hotCore, smoothstep(0.55, 0.96, plasma * limb + 0.18));
          col *= mix(0.76, 1.18, limb);

          float rimFlare = pow(1.0 - ndv, 3.0) * 0.35;
          col += vec3(1.0, 0.58, 0.16) * rimFlare;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

  const sunMesh = new THREE.Mesh(
    sunGeo,
    useLightShader ? createLightSunMaterial() : createFullSunMaterial()
  );
  sunMesh.userData = { name: 'Sun' };

  // 1 único canvas radial compartilhado entre coroa interna e halo externo (tingido via SpriteMaterial.color)
  const sharedGlowTex = createRadialGlowTexture();

  const innerCorona = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: sharedGlowTex,
      color: new THREE.Color('#ffd98a'),
      opacity: 0.92,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  innerCorona.scale.set(radius * 3.4, radius * 3.4, 1);
  sunMesh.add(innerCorona);

  const outerCorona = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: sharedGlowTex,
      color: new THREE.Color('#f29e38'),
      opacity: 0.34,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  outerCorona.scale.set(radius * 6.0, radius * 6.0, 1);
  sunMesh.add(outerCorona);

  function updateSun(elapsedTime, animate = true) {
    if (!animate || currentReducedMotion) return;
    sunUniforms.uTime.value = elapsedTime;
    const pulse = 1 + Math.sin(elapsedTime * 1.35) * 0.024;
    innerCorona.scale.set(radius * 3.4 * pulse, radius * 3.4 * pulse, 1);
  }

  function setQuality({ isLight: nextLight = false, reducedMotion: nextReduced = false } = {}) {
    currentReducedMotion = Boolean(nextReduced);
    const nextUseLight = Boolean(nextLight || nextReduced);
    if (nextUseLight !== useLightShader) {
      const oldMat = sunMesh.material;
      useLightShader = nextUseLight;
      sunMesh.material = useLightShader ? createLightSunMaterial() : createFullSunMaterial();
      oldMat.dispose();
    }
    if (currentReducedMotion) {
      innerCorona.scale.set(radius * 3.4, radius * 3.4, 1);
    }
  }

  function disposeExtra() {
    if (lightSunTex) {
      lightSunTex.dispose();
      lightSunTex = null;
    }
  }

  return { sunMesh, updateSun, setQuality, disposeExtra };
}

/**
 * Terra com mapas WebP otimizados (versão 1024x512 + MeshLambertMaterial no Modo Leve;
 * normal/specular/nuvens + atmosfera Rayleigh no modo completo).
 */
export function createEarth(
  radius = 3.9,
  { isLight = false, maxAnisotropy = 4, onTextureLoad } = {}
) {
  const earthGroup = new THREE.Group();
  const earthTilt = new THREE.Group();
  earthTilt.rotation.z = THREE.MathUtils.degToRad(23.5);
  earthGroup.add(earthTilt);

  let currentIsLight = Boolean(isLight);
  let aniso = resolveAnisotropy(currentIsLight, maxAnisotropy);

  let dayHighMap = null;
  let dayLowMap = null;
  let normalMap = null;
  let specularMap = null;
  let cloudsMap = null;

  const ensureDayLow = () => {
    if (!dayLowMap) {
      dayLowMap = loadColorTexture(earthDayLowUrl, aniso, onTextureLoad);
    }
    return dayLowMap;
  };

  const ensureFullTextures = () => {
    if (!dayHighMap) dayHighMap = loadColorTexture(earthDayUrl, aniso, onTextureLoad);
    if (!normalMap) normalMap = loadDataTexture(earthNormalUrl, aniso, onTextureLoad);
    if (!specularMap) specularMap = loadDataTexture(earthSpecularUrl, aniso, onTextureLoad);
    if (!cloudsMap) cloudsMap = loadColorTexture(earthCloudsUrl, aniso, onTextureLoad);
  };

  const buildEarthMaterial = (lightMode) => {
    if (lightMode) {
      const map = dayLowMap || dayHighMap || ensureDayLow();
      return new THREE.MeshLambertMaterial({ map });
    }
    ensureFullTextures();
    return new THREE.MeshPhongMaterial({
      map: dayHighMap,
      normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      specularMap,
      specular: new THREE.Color('#6fa9dc'),
      shininess: 24,
    });
  };

  const segW = currentIsLight ? 32 : 64;
  const segH = currentIsLight ? 24 : 48;
  const earthGeo = new THREE.SphereGeometry(radius, segW, segH);
  const earthMesh = new THREE.Mesh(earthGeo, buildEarthMaterial(currentIsLight));
  earthMesh.castShadow = true;
  earthMesh.receiveShadow = true;
  earthMesh.userData = { name: 'Earth' };
  earthTilt.add(earthMesh);

  // Camada de nuvens: receiveShadow sempre false (elimina artefato e custo de shadow pass)
  const cloudGeo = new THREE.SphereGeometry(radius * 1.015, segW, segH);
  const cloudMat = new THREE.MeshLambertMaterial({
    map: cloudsMap,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
  cloudMesh.receiveShadow = false;
  cloudMesh.castShadow = false;
  cloudMesh.visible = !currentIsLight;
  earthTilt.add(cloudMesh);

  const atmoUniforms = {
    uSunDir: { value: new THREE.Vector3(-1, 0, 0) },
  };

  const atmoSegW = currentIsLight ? 24 : 44;
  const atmoSegH = currentIsLight ? 16 : 32;

  // Atmosfera interna (desativada no Modo Leve)
  const innerAtmoGeo = new THREE.SphereGeometry(radius * 1.028, atmoSegW, atmoSegH);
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
  innerAtmoMesh.visible = !currentIsLight;
  earthTilt.add(innerAtmoMesh);

  // Halo atmosférico externo (leve, mantido para silhueta contra o espaço)
  const outerAtmoGeo = new THREE.SphereGeometry(radius * 1.135, atmoSegW, atmoSegH);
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

  function setQuality({ isLight: nextLight = false, maxAnisotropy: nextMaxAniso = maxAnisotropy } = {}) {
    aniso = resolveAnisotropy(nextLight, nextMaxAniso);
    const loaded = [dayHighMap, dayLowMap, normalMap, specularMap, cloudsMap];
    loaded.forEach((tex) => {
      if (tex) {
        tex.anisotropy = aniso;
        tex.needsUpdate = true;
      }
    });

    const changed = Boolean(nextLight) !== currentIsLight;
    currentIsLight = Boolean(nextLight);

    if (changed) {
      const oldMat = earthMesh.material;
      earthMesh.material = buildEarthMaterial(currentIsLight);
      oldMat.dispose();
    } else {
      earthMesh.material.needsUpdate = true;
    }

    if (!currentIsLight && cloudsMap && cloudMat.map !== cloudsMap) {
      cloudMat.map = cloudsMap;
      cloudMat.needsUpdate = true;
    }
    cloudMesh.visible = !currentIsLight;
    innerAtmoMesh.visible = !currentIsLight;
  }

  function disposeExtra() {
    [dayHighMap, dayLowMap, normalMap, specularMap, cloudsMap].forEach((tex) => {
      if (tex) tex.dispose();
    });
    dayHighMap = null;
    dayLowMap = null;
    normalMap = null;
    specularMap = null;
    cloudsMap = null;
  }

  return {
    earthGroup,
    earthTilt,
    earthMesh,
    cloudMesh,
    innerAtmoMesh,
    outerAtmoMesh,
    setSunDirection,
    setQuality,
    disposeExtra,
  };
}

/**
 * Lua com upload único de `moon.webp` (deduplicado entre mapa de cor e bumpMap no modo completo;
 * MeshLambertMaterial sem bumpMap no Modo Leve).
 */
export function createMoon(
  radius = 1.25,
  { isLight = false, maxAnisotropy = 4, onTextureLoad } = {}
) {
  let currentIsLight = Boolean(isLight);
  let aniso = resolveAnisotropy(currentIsLight, maxAnisotropy);
  const moonMap = loadColorTexture(moonUrl, aniso, onTextureLoad);

  const buildMoonMaterial = (lightMode) => {
    if (lightMode) {
      return new THREE.MeshLambertMaterial({
        map: moonMap,
        emissive: new THREE.Color('#000000'),
        emissiveIntensity: 0,
      });
    }
    return new THREE.MeshStandardMaterial({
      map: moonMap,
      bumpMap: moonMap,
      bumpScale: 0.038,
      roughness: 0.94,
      metalness: 0.0,
      emissive: new THREE.Color('#000000'),
      emissiveIntensity: 0,
    });
  };

  const segW = currentIsLight ? 24 : 48;
  const segH = currentIsLight ? 16 : 32;
  const moonGeo = new THREE.SphereGeometry(radius, segW, segH);
  let moonMat = buildMoonMaterial(currentIsLight);

  const moonMesh = new THREE.Mesh(moonGeo, moonMat);
  moonMesh.castShadow = true;
  moonMesh.receiveShadow = true;
  moonMesh.userData = { name: 'Moon' };

  // Marcador discreto na face sempre voltada para a Terra (+X local)
  const moonMark = new THREE.Group();
  const pinDot = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 14, 14),
    new THREE.MeshBasicMaterial({ color: '#f26d6b' })
  );
  const pinRing = new THREE.Mesh(
    new THREE.RingGeometry(0.22, 0.31, 20),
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
  let lastIntensity = 0;

  function setLunarEclipseIntensity(intensity) {
    lastIntensity = THREE.MathUtils.clamp(intensity, 0, 1);
    moonMat.color.copy(whiteColor).lerp(eclipsedTint, lastIntensity * 0.72);
    moonMat.emissive.copy(bloodColor);
    moonMat.emissiveIntensity = lastIntensity * 0.44;
  }

  function setQuality({ isLight: nextLight = false, maxAnisotropy: nextMaxAniso = maxAnisotropy } = {}) {
    aniso = resolveAnisotropy(nextLight, nextMaxAniso);
    moonMap.anisotropy = aniso;
    moonMap.needsUpdate = true;

    const changed = Boolean(nextLight) !== currentIsLight;
    currentIsLight = Boolean(nextLight);

    if (changed) {
      const oldMat = moonMat;
      moonMat = buildMoonMaterial(currentIsLight);
      moonMesh.material = moonMat;
      oldMat.dispose();
      setLunarEclipseIntensity(lastIntensity);
    } else {
      moonMat.needsUpdate = true;
    }
  }

  return { moonMesh, moonMark, setLunarEclipseIntensity, setQuality };
}
