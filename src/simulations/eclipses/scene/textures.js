import * as THREE from 'three';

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
