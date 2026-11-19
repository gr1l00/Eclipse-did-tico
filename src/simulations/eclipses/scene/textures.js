import * as THREE from 'three';

/**
 * Gerador pseudoaleatório determinístico (Mulberry32) para texturas
 * consistentes em todos os navegadores e dispositivos.
 */
function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Textura procedural da fotosfera solar com granulação quente e manchas sutis.
 */
export function createSunTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const rng = createRng(104729);

  // Base quente com leve variação latitudinal
  const baseGrad = ctx.createLinearGradient(0, 0, 0, 512);
  baseGrad.addColorStop(0, '#e87f17');
  baseGrad.addColorStop(0.25, '#f6aa2c');
  baseGrad.addColorStop(0.5, '#ffcb57');
  baseGrad.addColorStop(0.75, '#f6aa2c');
  baseGrad.addColorStop(1, '#e87f17');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 1024, 512);

  // Granulação solar (células convectivas em múltiplas escalas)
  for (let i = 0; i < 650; i++) {
    const x = rng() * 1024;
    const y = rng() * 512;
    const r = 6 + rng() * 34;
    const bright = rng() > 0.42;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    if (bright) {
      grad.addColorStop(0, 'rgba(255, 248, 200, 0.32)');
      grad.addColorStop(0.6, 'rgba(255, 206, 86, 0.12)');
      grad.addColorStop(1, 'rgba(255, 180, 50, 0)');
    } else {
      grad.addColorStop(0, 'rgba(196, 82, 12, 0.25)');
      grad.addColorStop(0.7, 'rgba(217, 104, 18, 0.08)');
      grad.addColorStop(1, 'rgba(217, 104, 18, 0)');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Pequenas manchas solares realistas nas faixas tropicais
  for (let i = 0; i < 12; i++) {
    const x = rng() * 1024;
    const y = 150 + rng() * 212;
    const r = 3 + rng() * 6;
    const spot = ctx.createRadialGradient(x, y, 0, x, y, r * 2.2);
    spot.addColorStop(0, 'rgba(120, 42, 8, 0.65)');
    spot.addColorStop(0.45, 'rgba(176, 74, 14, 0.35)');
    spot.addColorStop(1, 'rgba(232, 127, 23, 0)');
    ctx.fillStyle = spot;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
}

/**
 * Sprite radial suave para a coroa solar e halos luminosos.
 */
export function createRadialGlowTexture(innerColor, midColor, outerColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(128, 128, 4, 128, 128, 128);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.32, midColor);
  grad.addColorStop(0.7, outerColor);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Desenha um polígono orgânico suavizado (curvas quadráticas) no canvas.
 */
function drawSmoothContinent(ctx, points, fillStyle, strokeStyle = null, lineWidth = 0) {
  if (points.length < 3) return;
  ctx.beginPath();
  const last = points[points.length - 1];
  const first = points[0];
  ctx.moveTo((last[0] + first[0]) / 2, (last[1] + first[1]) / 2);

  for (let i = 0; i < points.length; i++) {
    const curr = points[i];
    const next = points[(i + 1) % points.length];
    const midX = (curr[0] + next[0]) / 2;
    const midY = (curr[1] + next[1]) / 2;
    ctx.quadraticCurveTo(curr[0], curr[1], midX, midY);
  }
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
  if (strokeStyle && lineWidth > 0) {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

/**
 * Texturas procedurais da Terra (albedo detalhado com continentes reconhecíveis,
 * mapa de rugosidade oceano/continente e camada separada de nuvens).
 */
export function createEarthTextures() {
  const width = 1024;
  const height = 512;
  const rng = createRng(42077);

  // --- 1. Mapa de Cor ---
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const ctx = colorCanvas.getContext('2d');

  // Oceano com variação batimétrica e latitudinal
  const oceanGrad = ctx.createLinearGradient(0, 0, 0, height);
  oceanGrad.addColorStop(0, '#1e4b87');
  oceanGrad.addColorStop(0.25, '#134280');
  oceanGrad.addColorStop(0.5, '#0f4c8a');
  oceanGrad.addColorStop(0.75, '#134280');
  oceanGrad.addColorStop(1, '#1c4478');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, width, height);

  // Sutis correntes oceânicas / variação de profundidade
  for (let i = 0; i < 80; i++) {
    const x = rng() * width;
    const y = rng() * height;
    const r = 20 + rng() * 75;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(38, 128, 185, 0.14)');
    g.addColorStop(1, 'rgba(15, 76, 138, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mapa de rugosidade (oceano mais reflexivo/liso, continentes foscos)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const rCtx = roughCanvas.getContext('2d');
  rCtx.fillStyle = '#5c5c5c'; // oceano semi-liso
  rCtx.fillRect(0, 0, width, height);

  // Continentes em coordenadas equiretangulares (x: 0..1024 = -180°..+180°, y: 0..512 = 90°N..90°S)
  const continents = [
    // América do Norte
    {
      pts: [
        [105, 86], [155, 72], [230, 82], [298, 108], [308, 146],
        [270, 178], [248, 212], [258, 240], [234, 248], [202, 218],
        [174, 184], [148, 148], [108, 126],
      ],
      color: '#34784d',
    },
    // Groenlândia
    {
      pts: [[342, 48], [392, 46], [404, 82], [372, 114], [344, 96]],
      color: '#cfdbe6',
    },
    // América do Sul (com formato reconhecível do Brasil!)
    {
      pts: [
        [262, 246], [306, 250], [358, 278], [386, 306], [378, 344],
        [346, 376], [322, 418], [302, 434], [288, 408], [282, 356],
        [264, 304], [254, 268],
      ],
      color: '#2e7d47',
    },
    // África
    {
      pts: [
        [462, 174], [526, 172], [574, 192], [592, 232], [612, 254],
        [588, 308], [568, 356], [538, 384], [514, 360], [504, 302],
        [466, 266], [446, 224],
      ],
      color: '#738c4e',
    },
    // Europa
    {
      pts: [
        [466, 152], [480, 118], [516, 94], [566, 86], [596, 112],
        [588, 148], [546, 162], [506, 164],
      ],
      color: '#3e8050',
    },
    // Ásia
    {
      pts: [
        [592, 82], [680, 68], [786, 76], [872, 96], [858, 144],
        [818, 182], [790, 224], [748, 246], [716, 220], [684, 242],
        [648, 212], [610, 212], [588, 162],
      ],
      color: '#4b8251',
    },
    // Austrália
    {
      pts: [
        [798, 318], [852, 308], [898, 334], [894, 378], [848, 388], [796, 364],
      ],
      color: '#a37b4b',
    },
  ];

  // Desenha plataformas costeiras rasas (azul-turquesa sutil ao redor dos continentes)
  continents.forEach(({ pts }) => {
    drawSmoothContinent(ctx, pts, 'rgba(34, 139, 178, 0.35)', 'rgba(52, 168, 198, 0.25)', 12);
  });

  // Desenha os continentes no mapa de cor e rugosidade
  continents.forEach(({ pts, color }) => {
    drawSmoothContinent(ctx, pts, color, 'rgba(218, 206, 164, 0.35)', 2);
    drawSmoothContinent(rCtx, pts, '#d6d6d6');
  });

  // Biomas: Amazônia verde profunda, Saara & Outback arenosos, Andes/Himalaia
  const biomes = [
    { x: 325, y: 294, rx: 40, ry: 28, color: 'rgba(22, 98, 48, 0.65)' }, // Amazônia
    { x: 518, y: 208, rx: 58, ry: 22, color: 'rgba(196, 162, 102, 0.72)' }, // Saara
    { x: 632, y: 204, rx: 28, ry: 18, color: 'rgba(194, 158, 104, 0.65)' }, // Arábia
    { x: 710, y: 158, rx: 60, ry: 22, color: 'rgba(166, 146, 102, 0.5)' }, // Ásia Central
    { x: 848, y: 348, rx: 32, ry: 20, color: 'rgba(186, 118, 66, 0.6)' }, // Outback
  ];
  biomes.forEach((b) => {
    const g = ctx.createRadialGradient(b.x, b.y, 4, b.x, b.y, b.rx);
    g.addColorStop(0, b.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.scale(1, b.ry / b.rx);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, b.rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Calotas polares suaves (Ártico e Antártida)
  const northCap = ctx.createLinearGradient(0, 0, 0, 44);
  northCap.addColorStop(0, '#eef4f8');
  northCap.addColorStop(0.65, 'rgba(232, 241, 248, 0.85)');
  northCap.addColorStop(1, 'rgba(232, 241, 248, 0)');
  ctx.fillStyle = northCap;
  ctx.fillRect(0, 0, width, 44);

  const southCap = ctx.createLinearGradient(0, height - 54, 0, height);
  southCap.addColorStop(0, 'rgba(232, 241, 248, 0)');
  southCap.addColorStop(0.35, 'rgba(238, 244, 248, 0.92)');
  southCap.addColorStop(1, '#f4f8fb');
  ctx.fillStyle = southCap;
  ctx.fillRect(0, height - 54, width, 54);
  rCtx.fillStyle = '#e4e4e4';
  rCtx.fillRect(0, 0, width, 30);
  rCtx.fillRect(0, height - 40, width, 40);

  // --- 2. Camada de Nuvens separada ---
  const cloudCanvas = document.createElement('canvas');
  cloudCanvas.width = width;
  cloudCanvas.height = height;
  const cCtx = cloudCanvas.getContext('2d');

  for (let i = 0; i < 160; i++) {
    const x = rng() * width;
    const y = 36 + rng() * (height - 72);
    const rx = 18 + rng() * 58;
    const ry = 6 + rng() * 16;
    const angle = (rng() - 0.5) * 0.45;
    const alpha = 0.12 + rng() * 0.28;

    cCtx.save();
    cCtx.translate(x, y);
    cCtx.rotate(angle);
    const cg = cCtx.createRadialGradient(0, 0, 2, 0, 0, rx);
    cg.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
    cg.addColorStop(0.6, `rgba(244, 248, 255, ${alpha * 0.45})`);
    cg.addColorStop(1, 'rgba(255, 255, 255, 0)');
    cCtx.scale(1, ry / rx);
    cCtx.fillStyle = cg;
    cCtx.beginPath();
    cCtx.arc(0, 0, rx, 0, Math.PI * 2);
    cCtx.fill();
    cCtx.restore();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  const cloudsMap = new THREE.CanvasTexture(cloudCanvas);
  cloudsMap.colorSpace = THREE.SRGBColorSpace;

  return { map, roughnessMap, cloudsMap };
}

/**
 * Texturas procedurais da Lua (albedo + bumpMap de crateras e mares lunares).
 * Os mares escuros ficam centralizados em torno de u=0.5 (face voltada para a Terra).
 */
export function createMoonTextures() {
  const width = 1024;
  const height = 512;
  const rng = createRng(918273);

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = width;
  albedoCanvas.height = height;
  const ctx = albedoCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bCtx = bumpCanvas.getContext('2d');

  // Regolito lunar base
  ctx.fillStyle = '#b9bfc9';
  ctx.fillRect(0, 0, width, height);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, width, height);

  // Variação sutil do solo
  for (let i = 0; i < 320; i++) {
    const x = rng() * width;
    const y = rng() * height;
    const r = 10 + rng() * 48;
    const shade = Math.floor(155 + rng() * 52);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${shade}, ${shade + 2}, ${shade + 6}, 0.25)`);
    g.addColorStop(1, 'rgba(185, 191, 201, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mares lunares escuros na face visível (u ≈ 0.5 -> x ≈ 512)
  const maria = [
    [455, 196, 86, 56, 0.2],
    [575, 214, 72, 48, -0.15],
    [522, 306, 94, 46, 0.1],
    [420, 294, 52, 38, 0.3],
    [624, 276, 48, 34, -0.25],
    [504, 152, 62, 34, 0.05],
  ];
  maria.forEach(([x, y, rx, ry, rot]) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(1, ry / rx);
    const mg = ctx.createRadialGradient(0, 0, rx * 0.15, 0, 0, rx);
    mg.addColorStop(0, 'rgba(72, 79, 92, 0.85)');
    mg.addColorStop(0.65, 'rgba(88, 96, 110, 0.55)');
    mg.addColorStop(1, 'rgba(120, 128, 140, 0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Crateras em múltiplas escalas (albedo + relevo no bumpMap)
  for (let i = 0; i < 240; i++) {
    const x = rng() * width;
    const y = 24 + rng() * (height - 48);
    const r = Math.pow(rng(), 2.2) * 26 + 2.5;

    // Aro claro da cratera
    ctx.strokeStyle = 'rgba(232, 236, 242, 0.42)';
    ctx.lineWidth = Math.max(1, r * 0.16);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();

    // Fundo levemente mais escuro
    const cg = ctx.createRadialGradient(x - r * 0.15, y - r * 0.15, 0, x, y, r);
    cg.addColorStop(0, 'rgba(92, 98, 110, 0.45)');
    cg.addColorStop(0.75, 'rgba(130, 136, 148, 0.18)');
    cg.addColorStop(1, 'rgba(210, 214, 222, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    // Bump map: borda elevada (clara) + cavidade (escura)
    bCtx.strokeStyle = 'rgba(225, 225, 225, 0.7)';
    bCtx.lineWidth = Math.max(1, r * 0.22);
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.stroke();

    bCtx.fillStyle = 'rgba(55, 55, 55, 0.65)';
    bCtx.beginPath();
    bCtx.arc(x, y, r * 0.78, 0, Math.PI * 2);
    bCtx.fill();
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);

  return { map, bumpMap };
}

/**
 * Textura radial de disco orbital com anéis de observatório discretos e borda suave.
 */
export function createOrbitalDiscTexture(rgbString, ringAlpha = 0.26, fillAlpha = 0.12) {
  const size = 512;
  const half = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Gradiente translúcido elegante (sem borda dura artificial)
  const grad = ctx.createRadialGradient(half, half, half * 0.08, half, half, half);
  grad.addColorStop(0, `rgba(${rgbString}, ${fillAlpha * 0.3})`);
  grad.addColorStop(0.68, `rgba(${rgbString}, ${fillAlpha})`);
  grad.addColorStop(0.92, `rgba(${rgbString}, ${fillAlpha * 1.45})`);
  grad.addColorStop(1, `rgba(${rgbString}, 0)`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(half, half, half, 0, Math.PI * 2);
  ctx.fill();

  // Círculos concêntricos finos de referência astronômica
  ctx.strokeStyle = `rgba(${rgbString}, ${ringAlpha})`;
  ctx.lineWidth = 1.25;
  [0.35, 0.68, 0.91].forEach((ratio) => {
    ctx.beginPath();
    ctx.arc(half, half, half * ratio, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Marcações discretas a cada 30° na borda
  ctx.strokeStyle = `rgba(${rgbString}, ${ringAlpha * 1.15})`;
  ctx.lineWidth = 1.5;
  for (let deg = 0; deg < 360; deg += 30) {
    const rad = (deg * Math.PI) / 180;
    const r0 = half * 0.87;
    const r1 = half * 0.92;
    ctx.beginPath();
    ctx.moveTo(half + Math.cos(rad) * r0, half + Math.sin(rad) * r0);
    ctx.lineTo(half + Math.cos(rad) * r1, half + Math.sin(rad) * r1);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Sprite circular macio para estrelas (evita pixels quadrados duros).
 */
export function createStarSpriteTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.28, 'rgba(235, 242, 255, 0.78)');
  grad.addColorStop(0.65, 'rgba(180, 205, 255, 0.18)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  return new THREE.CanvasTexture(canvas);
}
