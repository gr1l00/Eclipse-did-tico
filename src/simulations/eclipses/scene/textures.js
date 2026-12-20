import * as THREE from 'three';

/**
 * Sprite radial suave para a coroa solar e halos luminosos.
 * Quando chamado sem cores, gera um gradiente branco neutro reutilizável
 * e tingível via `SpriteMaterial.color` e `opacity`.
 */
export function createRadialGlowTexture(
  innerColor = 'rgba(255, 255, 255, 1)',
  midColor = 'rgba(255, 255, 255, 0.42)',
  outerColor = 'rgba(255, 255, 255, 0.08)'
) {
  const size = 128;
  const half = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(half, half, 2, half, half, half);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.32, midColor);
  grad.addColorStop(0.7, outerColor);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Textura solar leve pré-assada (256x128) para o Modo Leve e preferência de movimento reduzido,
 * eliminando loops de ruído 3D FBM por fragmento.
 */
export function createSunSurfaceTexture() {
  const width = 256;
  const height = 128;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // Base cromosférica quente
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#d9530c');
  bg.addColorStop(0.5, '#f29922');
  bg.addColorStop(1, '#d9530c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Gerador determinístico leve para granulação convectiva contínua em X
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const drawWrappedBlob = (x, y, rx, ry, inner, outer) => {
    for (let offset = -width; offset <= width; offset += width) {
      const cx = x + offset;
      if (cx + rx < 0 || cx - rx > width) continue;
      ctx.save();
      ctx.translate(cx, y);
      ctx.scale(1, ry / rx);
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      grad.addColorStop(0, inner);
      grad.addColorStop(1, outer);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };

  // Regiões convectivas mais escuras
  for (let i = 0; i < 65; i += 1) {
    const x = rand() * width;
    const y = rand() * height;
    const rx = 8 + rand() * 18;
    const ry = 6 + rand() * 12;
    drawWrappedBlob(x, y, rx, ry, 'rgba(182, 56, 8, 0.34)', 'rgba(182, 56, 8, 0)');
  }

  // Células douradas e pontos brilhantes de plasma
  for (let i = 0; i < 110; i += 1) {
    const x = rand() * width;
    const y = rand() * height;
    const rx = 4 + rand() * 11;
    const ry = 3 + rand() * 8;
    const hot = rand() > 0.65;
    const inner = hot ? 'rgba(255, 246, 202, 0.52)' : 'rgba(255, 198, 72, 0.42)';
    const outer = hot ? 'rgba(255, 246, 202, 0)' : 'rgba(255, 198, 72, 0)';
    drawWrappedBlob(x, y, rx, ry, inner, outer);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Textura radial de disco orbital com anéis de observatório discretos e borda suave.
 */
export function createOrbitalDiscTexture(rgbString, ringAlpha = 0.22, fillAlpha = 0.08) {
  const size = 512;
  const half = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Gradiente translúcido delicado (destaca o plano sem ofuscar Terra e Lua)
  const grad = ctx.createRadialGradient(half, half, half * 0.1, half, half, half);
  grad.addColorStop(0, `rgba(${rgbString}, ${fillAlpha * 0.2})`);
  grad.addColorStop(0.68, `rgba(${rgbString}, ${fillAlpha})`);
  grad.addColorStop(0.92, `rgba(${rgbString}, ${fillAlpha * 1.4})`);
  grad.addColorStop(1, `rgba(${rgbString}, 0)`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(half, half, half, 0, Math.PI * 2);
  ctx.fill();

  // Círculos concêntricos finos de referência astronômica
  ctx.strokeStyle = `rgba(${rgbString}, ${ringAlpha})`;
  ctx.lineWidth = 1.15;
  [0.36, 0.68, 0.91].forEach((ratio) => {
    ctx.beginPath();
    ctx.arc(half, half, half * ratio, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Marcações discretas a cada 30°
  ctx.strokeStyle = `rgba(${rgbString}, ${ringAlpha * 1.15})`;
  ctx.lineWidth = 1.3;
  for (let deg = 0; deg < 360; deg += 30) {
    const rad = (deg * Math.PI) / 180;
    const r0 = half * 0.875;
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
  grad.addColorStop(0.24, 'rgba(235, 244, 255, 0.8)');
  grad.addColorStop(0.62, 'rgba(175, 205, 255, 0.16)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  return new THREE.CanvasTexture(canvas);
}
