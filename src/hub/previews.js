/**
 * Motor leve de prévias dinâmicas (Canvas 2D) para o catálogo Prisma.
 * Só executa o loop de animação enquanto o painel de prévia está visível.
 */

import earthPreviewUrl from './assets/earth-preview.webp';
import moonPreviewUrl from './assets/moon-preview.webp';
import { createSafeResizeObserver, getCanvasScale } from '../shared/ui/canvasDpr.js';
import {
  getQualityProfile,
  isLightMode,
  isReducedMotion,
  onPerfChange,
} from '../shared/ui/performanceTier.js';

const W = 480;
const H = 360;
const STATIC_T = 1.2;

const STARS = Array.from({ length: 54 }, (_, i) => ({
  x: (i * 97 + 13) % W,
  y: (i * 53 + 19) % H,
  r: i % 4 === 0 ? 1.35 : 0.85,
  a: 0.16 + (i % 5) * 0.11,
}));

let earthTexture = null;
let moonTexture = null;
const textureListeners = new Set();

function notifyTextureListeners() {
  textureListeners.forEach((cb) => cb());
}

function getEarthTexture() {
  if (earthTexture) return earthTexture;
  if (typeof Image === 'undefined') return null;
  const img = new Image();
  img.decoding = 'async';
  img.onload = notifyTextureListeners;
  img.src = earthPreviewUrl;
  earthTexture = img;
  return earthTexture;
}

function getMoonTexture() {
  if (moonTexture) return moonTexture;
  if (typeof Image === 'undefined') return null;
  const img = new Image();
  img.decoding = 'async';
  img.onload = notifyTextureListeners;
  img.src = moonPreviewUrl;
  moonTexture = img;
  return moonTexture;
}

function drawBg(ctx, withStars = false) {
  const bgGrad = ctx.createRadialGradient(W * 0.5, H * 0.45, 24, W * 0.5, H * 0.5, W * 0.78);
  bgGrad.addColorStop(0, '#0d1424');
  bgGrad.addColorStop(1, '#060911');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);
  if (!withStars) return;
  for (const s of STARS) {
    ctx.fillStyle = `rgba(226, 232, 240, ${s.a})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTexturedEarth(ctx, R, t, sunOnRight = true) {
  // Halo atmosférico Rayleigh externo
  const atmo = ctx.createRadialGradient(0, 0, R * 0.88, 0, 0, R * 1.24);
  atmo.addColorStop(0, 'rgba(56, 189, 248, 0.34)');
  atmo.addColorStop(0.55, 'rgba(59, 130, 246, 0.14)');
  atmo.addColorStop(1, 'rgba(59, 130, 246, 0)');
  ctx.fillStyle = atmo;
  ctx.beginPath();
  ctx.arc(0, 0, R * 1.24, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.clip();

  const earthImg = getEarthTexture();
  if (earthImg && earthImg.complete && earthImg.naturalWidth > 0) {
    // Mapa equiretangular da NASA deslizando continuamente para simular a rotação
    const texH = R * 2.15;
    const texW = texH * 2;
    const scroll = ((t * 14) % texW + texW) % texW;
    const drawY = -texH / 2;
    ctx.drawImage(earthImg, -scroll, drawY, texW, texH);
    ctx.drawImage(earthImg, texW - scroll, drawY, texW, texH);
    ctx.drawImage(earthImg, -texW - scroll, drawY, texW, texH);
  } else {
    const fallback = ctx.createRadialGradient(sunOnRight ? R * 0.3 : -R * 0.3, -R * 0.2, R * 0.12, 0, 0, R);
    fallback.addColorStop(0, '#38bdf8');
    fallback.addColorStop(0.6, '#1d4ed8');
    fallback.addColorStop(1, '#0b1530');
    ctx.fillStyle = fallback;
    ctx.fillRect(-R, -R, R * 2, R * 2);
  }

  // Volume esférico suave + brilho solar
  const lightX = sunOnRight ? R * 0.42 : -R * 0.42;
  const spec = ctx.createRadialGradient(lightX, -R * 0.16, R * 0.08, lightX * 0.4, 0, R * 1.15);
  spec.addColorStop(0, 'rgba(255, 252, 235, 0.24)');
  spec.addColorStop(0.55, 'rgba(56, 189, 248, 0.05)');
  spec.addColorStop(1, 'rgba(2, 6, 23, 0.45)');
  ctx.fillStyle = spec;
  ctx.fillRect(-R, -R, R * 2, R * 2);

  // Anel atmosférico interno (Fresnel)
  const rim = ctx.createRadialGradient(0, 0, R * 0.74, 0, 0, R);
  rim.addColorStop(0, 'rgba(125, 211, 252, 0)');
  rim.addColorStop(0.84, 'rgba(96, 165, 250, 0.12)');
  rim.addColorStop(1, 'rgba(125, 211, 252, 0.55)');
  ctx.fillStyle = rim;
  ctx.fillRect(-R, -R, R * 2, R * 2);

  ctx.restore();
}

function drawTexturedMoon(ctx, R, sunOnLeft = true) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.clip();

  const moonImg = getMoonTexture();
  if (moonImg && moonImg.complete && moonImg.naturalWidth > 0) {
    ctx.drawImage(moonImg, -R * 1.15, -R * 1.15, R * 2.3, R * 2.3);
  } else {
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-R, -R, R * 2, R * 2);
  }

  // Sombra suave da face noturna da Lua
  const dir = sunOnLeft ? 1 : -1;
  const shade = ctx.createLinearGradient(-R * dir, 0, R * dir, 0);
  shade.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
  shade.addColorStop(0.55, 'rgba(15, 23, 42, 0.15)');
  shade.addColorStop(1, 'rgba(2, 6, 23, 0.72)');
  ctx.fillStyle = shade;
  ctx.fillRect(-R, -R, R * 2, R * 2);
  ctx.restore();
}

function drawSolsticios(ctx, t) {
  drawBg(ctx, true);

  // Brilho solar quente à direita
  const sunGrad = ctx.createRadialGradient(W + 34, H / 2, 12, W + 34, H / 2, 240);
  sunGrad.addColorStop(0, 'rgba(254, 240, 138, 0.92)');
  sunGrad.addColorStop(0.28, 'rgba(251, 191, 36, 0.34)');
  sunGrad.addColorStop(0.65, 'rgba(245, 158, 11, 0.08)');
  sunGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, W, H);

  // Raios solares paralelos sutis e fluidos
  for (let i = -2; i <= 2; i += 1) {
    const y = H / 2 + i * 33;
    const rayGrad = ctx.createLinearGradient(W, y, 252, y);
    rayGrad.addColorStop(0, 'rgba(253, 224, 71, 0.42)');
    rayGrad.addColorStop(1, 'rgba(253, 224, 71, 0.04)');
    ctx.strokeStyle = rayGrad;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(W, y);
    ctx.lineTo(252, y);
    ctx.stroke();

    const p = (t * 0.48 + (i + 3) * 0.19) % 1;
    const px = W - p * (W - 262);
    ctx.fillStyle = `rgba(254, 240, 138, ${0.85 * (1 - p * 0.65)})`;
    ctx.beginPath();
    ctx.arc(px, y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const cx = 192;
  const cy = H / 2;
  const R = 88;
  const tilt = (23.5 * Math.PI) / 180;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);

  // Eixo de rotação (porção superior e inferior)
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, -R - 26);
  ctx.lineTo(0, R + 26);
  ctx.stroke();

  // Terra texturizada (NASA)
  drawTexturedEarth(ctx, R, t, true);

  // Linhas imaginárias (frente em destaque, verso suave)
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, R + 0.5, 0, Math.PI * 2);
  ctx.clip();

  const lines = [
    { lat: 0, color: 'rgba(251, 113, 133, 0.88)', dash: [], width: 1.9 },
    { lat: 23.5, color: 'rgba(251, 191, 36, 0.72)', dash: [4, 4], width: 1.3 },
    { lat: -23.5, color: 'rgba(251, 191, 36, 0.72)', dash: [4, 4], width: 1.3 },
    { lat: 66.5, color: 'rgba(125, 211, 252, 0.66)', dash: [3, 4], width: 1.2 },
    { lat: -66.5, color: 'rgba(125, 211, 252, 0.66)', dash: [3, 4], width: 1.2 },
  ];
  for (const l of lines) {
    const y = -Math.sin((l.lat * Math.PI) / 180) * R;
    const w = Math.cos((l.lat * Math.PI) / 180) * R;
    ctx.strokeStyle = l.color;
    ctx.lineWidth = l.width;
    ctx.setLineDash(l.dash);
    ctx.beginPath();
    ctx.ellipse(0, y, w, w * 0.18, 0, 0, Math.PI);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();

  // Terminador dia/noite suave e esférico (alinhado ao Sol, sem corte duro)
  ctx.rotate(-tilt);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, R + 0.5, 0, Math.PI * 2);
  ctx.clip();
  const nightGrad = ctx.createLinearGradient(-R, 0, R * 0.42, 0);
  nightGrad.addColorStop(0, 'rgba(3, 7, 18, 0.86)');
  nightGrad.addColorStop(0.52, 'rgba(4, 10, 24, 0.74)');
  nightGrad.addColorStop(0.76, 'rgba(12, 24, 48, 0.24)');
  nightGrad.addColorStop(1, 'rgba(12, 24, 48, 0)');
  ctx.fillStyle = nightGrad;
  ctx.fillRect(-R - 2, -R - 2, R * 2 + 4, R * 2 + 4);
  ctx.restore();

  ctx.restore();
}

function drawEclipses(ctx, t) {
  drawBg(ctx, true);

  // Sol à esquerda + órbita eclíptica da Terra centrada exatamente no Sol e passando pela Terra
  const sunX = 166;
  const sunY = H / 2;
  const orbitRx = 148;
  const orbitRy = 58;
  const ex = sunX + orbitRx;
  const ey = sunY;

  // Órbita terrestre (centrada no Sol, inteiramente dentro do quadro)
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.26)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.ellipse(sunX, sunY, orbitRx, orbitRy, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Sol com coroa suave
  const pulse = 1 + Math.sin(t * 2.2) * 0.03;
  const sg = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 72 * pulse);
  sg.addColorStop(0, '#fef9c3');
  sg.addColorStop(0.32, 'rgba(253, 224, 71, 0.85)');
  sg.addColorStop(0.62, 'rgba(245, 158, 11, 0.26)');
  sg.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 72 * pulse, 0, Math.PI * 2);
  ctx.fill();

  const sunCore = ctx.createRadialGradient(sunX - 5, sunY - 5, 2, sunX, sunY, 27);
  sunCore.addColorStop(0, '#fefce8');
  sunCore.addColorStop(0.65, '#fde047');
  sunCore.addColorStop(1, '#f59e0b');
  ctx.fillStyle = sunCore;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 27, 0, Math.PI * 2);
  ctx.fill();

  // Cone de sombra (Umbra) da Terra projetado para o lado oposto ao Sol
  const shadowGrad = ctx.createLinearGradient(ex, ey, ex + 136, ey);
  shadowGrad.addColorStop(0, 'rgba(2, 6, 23, 0.78)');
  shadowGrad.addColorStop(0.75, 'rgba(15, 23, 42, 0.36)');
  shadowGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.moveTo(ex, ey - 18);
  ctx.lineTo(ex + 136, ey - 2);
  ctx.lineTo(ex + 136, ey + 2);
  ctx.lineTo(ex, ey + 18);
  ctx.closePath();
  ctx.fill();

  // Sistema Terra-Lua com órbita lunar inclinada e ordenação de profundidade
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(-0.22);

  const moonRx = 72;
  const moonRy = 24;
  const ang = t * 1.05;
  const mx = Math.cos(ang) * moonRx;
  const my = Math.sin(ang) * moonRy;
  const moonBehind = Math.sin(ang) < 0;

  // Metade traseira da órbita lunar
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.42)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, moonRx, moonRy, 0, Math.PI, Math.PI * 2);
  ctx.stroke();

  // Linha dos Nós (sutil)
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.setLineDash([3, 4]);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-moonRx, 0);
  ctx.lineTo(moonRx, 0);
  ctx.stroke();
  ctx.setLineDash([]);

  // Nós ascendente/descendente
  ctx.fillStyle = '#34d399';
  ctx.beginPath();
  ctx.arc(-moonRx, 0, 3.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fb7185';
  ctx.beginPath();
  ctx.arc(moonRx, 0, 3.6, 0, Math.PI * 2);
  ctx.fill();

  const drawMoonAt = () => {
    ctx.save();
    ctx.translate(mx, my);
    drawTexturedMoon(ctx, 7.2, true);
    // Tom avermelhado sutil quando a Lua atravessa a umbra à direita
    if (mx > 32 && Math.abs(my) < 10) {
      ctx.fillStyle = 'rgba(220, 38, 38, 0.42)';
      ctx.beginPath();
      ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  if (moonBehind) drawMoonAt();

  // Terra texturizada (NASA) iluminada pela esquerda (Sol)
  ctx.save();
  ctx.rotate(0.22);
  drawTexturedEarth(ctx, 21, t, false);
  ctx.beginPath();
  ctx.arc(0, 0, 21.5, 0, Math.PI * 2);
  ctx.clip();
  const earthNight = ctx.createLinearGradient(-21, 0, 21, 0);
  earthNight.addColorStop(0, 'rgba(3, 7, 18, 0)');
  earthNight.addColorStop(0.45, 'rgba(3, 7, 18, 0.12)');
  earthNight.addColorStop(0.72, 'rgba(3, 7, 18, 0.72)');
  earthNight.addColorStop(1, 'rgba(2, 6, 23, 0.88)');
  ctx.fillStyle = earthNight;
  ctx.fillRect(-22, -22, 44, 44);
  ctx.restore();

  // Metade frontal da órbita lunar
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.82)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(0, 0, moonRx, moonRy, 0, 0, Math.PI);
  ctx.stroke();

  if (!moonBehind) drawMoonAt();

  ctx.restore();
}

function drawShadedSphere(ctx, x, y, r, lightCol, darkCol) {
  const g = ctx.createRadialGradient(x - r * 0.32, y - r * 0.32, r * 0.12, x, y, r);
  g.addColorStop(0, lightCol);
  g.addColorStop(1, darkCol);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawArrow(ctx, x1, y1, x2, y2, color, width = 2.4) {
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const head = 8;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2 - Math.cos(ang) * 4, y2 - Math.sin(ang) * 4);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(ang - 0.48), y2 - head * Math.sin(ang - 0.48));
  ctx.lineTo(x2 - head * Math.cos(ang + 0.48), y2 - head * Math.sin(ang + 0.48));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawOptica(ctx, t) {
  drawBg(ctx, false);

  // Eixo óptico central
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(26, H / 2);
  ctx.lineTo(W - 26, H / 2);
  ctx.stroke();
  ctx.setLineDash([]);

  const lensX = 212;
  const fx = 352 + Math.sin(t * 0.95) * 34;

  // Raios paralelos convergindo no foco F com fótons fluindo
  [-82, -44, 44, 82].forEach((dy, idx) => {
    const y0 = H / 2 + dy;
    const slope = (H / 2 - y0) / (fx - lensX);
    const endX = W - 24;
    const endY = H / 2 + slope * (endX - fx);

    ctx.strokeStyle = idx % 2 === 0 ? 'rgba(251, 191, 36, 0.78)' : 'rgba(245, 158, 11, 0.56)';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(28, y0);
    ctx.lineTo(lensX, y0);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    // Fóton percorrendo o raio completo
    const p = (t * 0.52 + idx * 0.23) % 1;
    let px;
    let py;
    if (p < 0.44) {
      const u = p / 0.44;
      px = 28 + u * (lensX - 28);
      py = y0;
    } else {
      const u = (p - 0.44) / 0.56;
      px = lensX + u * (endX - lensX);
      py = y0 + u * (endY - y0);
    }
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(px, py, 2.6, 0, Math.PI * 2);
    ctx.fill();
  });

  // Lente biconvexa de vidro translúcido com reflexo especular
  const lensGrad = ctx.createLinearGradient(lensX - 30, 0, lensX + 30, 0);
  lensGrad.addColorStop(0, 'rgba(125, 211, 252, 0.28)');
  lensGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.11)');
  lensGrad.addColorStop(1, 'rgba(186, 230, 253, 0.28)');
  ctx.fillStyle = lensGrad;
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(lensX, 54);
  ctx.quadraticCurveTo(lensX + 36, H / 2, lensX, H - 54);
  ctx.quadraticCurveTo(lensX - 36, H / 2, lensX, 54);
  ctx.fill();
  ctx.stroke();

  // Brilho interno da lente
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(lensX - 5, 86);
  ctx.quadraticCurveTo(lensX - 20, H / 2, lensX - 5, H - 86);
  ctx.stroke();

  // Ponto focal luminoso
  const fGlow = ctx.createRadialGradient(fx, H / 2, 2, fx, H / 2, 24);
  fGlow.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
  fGlow.addColorStop(0.45, 'rgba(251, 191, 36, 0.25)');
  fGlow.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = fGlow;
  ctx.beginPath();
  ctx.arc(fx, H / 2, 24, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(fx, H / 2, 4.8, 0, Math.PI * 2);
  ctx.fill();
}

function drawAlavancas(ctx, t) {
  drawBg(ctx, false);

  // Base
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(44, 286);
  ctx.lineTo(W - 44, 286);
  ctx.stroke();

  // Ponto de apoio (fulcro metálico)
  const fx = 224;
  const fy = 212;
  const fulcGrad = ctx.createLinearGradient(fx, fy, fx, 286);
  fulcGrad.addColorStop(0, '#475569');
  fulcGrad.addColorStop(1, '#1e293b');
  ctx.fillStyle = fulcGrad;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(fx - 22, 286);
  ctx.lineTo(fx, fy);
  ctx.lineTo(fx + 22, 286);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Barra da alavanca oscilando suavemente
  const angle = Math.sin(t * 1.15) * 0.14;
  ctx.save();
  ctx.translate(fx, fy);
  ctx.rotate(angle);

  const barGrad = ctx.createLinearGradient(0, -5, 0, 5);
  barGrad.addColorStop(0, '#f1f5f9');
  barGrad.addColorStop(1, '#94a3b8');
  ctx.fillStyle = barGrad;
  ctx.beginPath();
  ctx.roundRect(-142, -5, 314, 10, 5);
  ctx.fill();

  // Bloco pesado (braço menor à esquerda)
  const heavyGrad = ctx.createLinearGradient(-118, -60, -64, -5);
  heavyGrad.addColorStop(0, 'rgba(56, 189, 248, 0.42)');
  heavyGrad.addColorStop(1, 'rgba(37, 99, 235, 0.22)');
  ctx.fillStyle = heavyGrad;
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-118, -61, 56, 56, 8);
  ctx.fill();
  ctx.stroke();

  // Seta de peso (para baixo)
  drawArrow(ctx, -90, -76, -90, -104, '#38bdf8', 2);

  // Bloco leve (braço maior à direita)
  const lightGrad = ctx.createLinearGradient(118, -37, 150, -5);
  lightGrad.addColorStop(0, 'rgba(251, 191, 36, 0.45)');
  lightGrad.addColorStop(1, 'rgba(217, 119, 6, 0.22)');
  ctx.fillStyle = lightGrad;
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(118, -37, 32, 32, 6);
  ctx.fill();
  ctx.stroke();

  // Seta de força aplicada (para baixo na direita)
  drawArrow(ctx, 134, -76, 134, -46, '#34d399', 2);

  ctx.restore();

  // Pino do fulcro
  drawShadedSphere(ctx, fx, fy, 7, '#7dd3fc', '#0284c7');
}

function drawCalor(ctx, t) {
  drawBg(ctx, false);

  const barX = 72;
  const barW = 336;
  const barY = 158;
  const barH = 44;
  const prog = 0.28 + 0.56 * (0.5 + 0.5 * Math.sin(t * 0.85 - 1.1));

  // Brilho térmico à esquerda
  const heatGlow = ctx.createRadialGradient(barX, barY + barH / 2, 6, barX, barY + barH / 2, 110);
  heatGlow.addColorStop(0, 'rgba(239, 68, 68, 0.45)');
  heatGlow.addColorStop(0.55, 'rgba(249, 115, 22, 0.14)');
  heatGlow.addColorStop(1, 'rgba(249, 115, 22, 0)');
  ctx.fillStyle = heatGlow;
  ctx.fillRect(0, 0, W, H);

  // Ondas sutis de radiação subindo do lado quente
  for (let w = 0; w < 3; w += 1) {
    const wx = barX + 18 + w * 22;
    ctx.strokeStyle = `rgba(251, 146, 60, ${0.38 - w * 0.1})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let dy = 0; dy <= 52; dy += 4) {
      const ox = Math.sin(dy * 0.14 - t * 4.5 + w) * 4.5;
      const py = barY - 12 - dy;
      if (dy === 0) ctx.moveTo(wx + ox, py);
      else ctx.lineTo(wx + ox, py);
    }
    ctx.stroke();
  }

  // Barra metálica com gradiente térmico contínuo
  const g = ctx.createLinearGradient(barX, 0, barX + barW, 0);
  g.addColorStop(0, '#ef4444');
  g.addColorStop(Math.min(0.92, prog), '#f59e0b');
  g.addColorStop(1, '#38bdf8');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 22);
  ctx.fill();

  // Reflexo vítreo superior
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.beginPath();
  ctx.roundRect(barX + 10, barY + 5, barW - 20, 12, 6);
  ctx.fill();

  // Átomos vibrando dentro da barra (mais rápido e amplo no lado quente)
  for (let i = 0; i < 13; i += 1) {
    const frac = i / 12;
    const localHot = Math.max(0.08, 1 - frac / Math.max(0.25, prog + 0.25));
    const amp = 1.2 + localHot * 6.5;
    const freq = 5 + localHot * 10;
    const px = barX + 24 + frac * (barW - 48) + Math.sin(t * freq + i * 2.1) * amp;
    const py = barY + barH / 2 + Math.cos(t * (freq * 0.9) + i * 3.3) * amp;
    ctx.fillStyle = `rgba(255, 255, 255, ${0.55 + localHot * 0.4})`;
    ctx.beginPath();
    ctx.arc(px, py, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCircuitos(ctx, t) {
  drawBg(ctx, false);

  const rx = 96;
  const ry = 88;
  const rw = 288;
  const rh = 184;
  const rad = 22;

  // Trilha do circuito
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.roundRect(rx, ry, rw, rh, rad);
  ctx.stroke();

  // Função paramétrica suave ao longo do retângulo com cantos arredondados
  const straightW = rw - 2 * rad;
  const straightH = rh - 2 * rad;
  const arcLen = (Math.PI / 2) * rad;
  const totalLen = 2 * straightW + 2 * straightH + 4 * arcLen;

  function pointOnLoop(dist) {
    let d = ((dist % totalLen) + totalLen) % totalLen;
    if (d < straightW) return [rx + rad + d, ry];
    d -= straightW;
    if (d < arcLen) {
      const a = -Math.PI / 2 + (d / arcLen) * (Math.PI / 2);
      return [rx + rw - rad + Math.cos(a) * rad, ry + rad + Math.sin(a) * rad];
    }
    d -= arcLen;
    if (d < straightH) return [rx + rw, ry + rad + d];
    d -= straightH;
    if (d < arcLen) {
      const a = (d / arcLen) * (Math.PI / 2);
      return [rx + rw - rad + Math.cos(a) * rad, ry + rh - rad + Math.sin(a) * rad];
    }
    d -= arcLen;
    if (d < straightW) return [rx + rw - rad - d, ry + rh];
    d -= straightW;
    if (d < arcLen) {
      const a = Math.PI / 2 + (d / arcLen) * (Math.PI / 2);
      return [rx + rad + Math.cos(a) * rad, ry + rh - rad + Math.sin(a) * rad];
    }
    d -= arcLen;
    if (d < straightH) return [rx, ry + rh - rad - d];
    d -= straightH;
    const a = Math.PI + (d / arcLen) * (Math.PI / 2);
    return [rx + rad + Math.cos(a) * rad, ry + rad + Math.sin(a) * rad];
  }

  // Elétrons fluindo continuamente pelas curvas
  for (let i = 0; i < 12; i += 1) {
    const [ex, ey] = pointOnLoop(t * 105 + (i * totalLen) / 12);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
    ctx.beginPath();
    ctx.arc(ex, ey, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(ex, ey, 3.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Lâmpada acesa no topo
  const pulse = 1 + 0.08 * Math.sin(t * 3.8);
  const bulbGlow = ctx.createRadialGradient(W / 2, ry, 4, W / 2, ry, 46 * pulse);
  bulbGlow.addColorStop(0, 'rgba(254, 240, 138, 0.88)');
  bulbGlow.addColorStop(0.45, 'rgba(250, 204, 21, 0.25)');
  bulbGlow.addColorStop(1, 'rgba(250, 204, 21, 0)');
  ctx.fillStyle = bulbGlow;
  ctx.beginPath();
  ctx.arc(W / 2, ry, 46 * pulse, 0, Math.PI * 2);
  ctx.fill();
  drawShadedSphere(ctx, W / 2, ry, 15, '#fefce8', '#f59e0b');

  // Bateria elegante na base
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#60a5fa';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(W / 2 - 30, ry + rh - 14, 60, 28, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 13px system-ui';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('−   +', W / 2, ry + rh + 0.5);
}

function drawNewton(ctx, t) {
  drawBg(ctx, false);

  const floorY = 252;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(36, floorY);
  ctx.lineTo(W - 36, floorY);
  ctx.stroke();

  // Marcas de deslocamento deslizando no piso para sensação de velocidade contínua
  const scroll = (t * 78) % 36;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 1.2;
  for (let tx = 44 - scroll; tx < W - 36; tx += 36) {
    if (tx < 36) continue;
    ctx.beginPath();
    ctx.moveTo(tx, floorY);
    ctx.lineTo(tx - 6, floorY + 8);
    ctx.stroke();
  }

  // Bloco com aceleração/oscilação suave
  const cx = 228 + Math.sin(t * 1.1) * 44;
  const fApply = 68 + Math.sin(t * 1.1) * 18;
  const fFriction = 36;

  // Sombra de contato / atrito sutil
  const fricGlow = ctx.createLinearGradient(cx - 34, floorY, cx + 34, floorY);
  fricGlow.addColorStop(0, 'rgba(251, 113, 133, 0.45)');
  fricGlow.addColorStop(1, 'rgba(251, 113, 133, 0)');
  ctx.fillStyle = fricGlow;
  ctx.fillRect(cx - 42, floorY - 2, 76, 4);

  // Bloco translúcido
  const boxGrad = ctx.createLinearGradient(cx - 34, 188, cx + 34, floorY);
  boxGrad.addColorStop(0, 'rgba(56, 189, 248, 0.36)');
  boxGrad.addColorStop(1, 'rgba(37, 99, 235, 0.16)');
  ctx.fillStyle = boxGrad;
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(cx - 34, 190, 68, 60, 10);
  ctx.fill();
  ctx.stroke();

  // Vetor força aplicada (verde, direita) e força de atrito (coral, esquerda)
  drawArrow(ctx, cx + 38, 220, cx + 38 + fApply, 220, '#34d399', 2.8);
  drawArrow(ctx, cx - 38, 236, cx - 38 - fFriction, 236, '#fb7185', 2.4);

  ctx.font = '600 12px -apple-system, BlinkMacSystemFont, Inter Variable, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#34d399';
  ctx.fillText('F', cx + 38 + fApply / 2, 206);
  ctx.fillStyle = '#fb7185';
  ctx.fillText('fₐₜ', cx - 38 - fFriction / 2, 224);
}

function drawLancamento(ctx, t) {
  drawBg(ctx, false);

  const groundY = 294;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(36, groundY);
  ctx.lineTo(W - 36, groundY);
  ctx.stroke();

  const x0 = 64;
  const range = 340 + Math.sin(t * 0.55) * 32;
  const peakY = 54 + Math.cos(t * 0.55) * 26;
  const ctrlX = x0 + range / 2;
  const ctrlY = peakY;
  const xEnd = x0 + range;

  // Trajetória parabólica tracejada
  ctx.strokeStyle = 'rgba(96, 165, 250, 0.42)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(x0, groundY - 2);
  ctx.quadraticCurveTo(ctrlX, ctrlY, xEnd, groundY - 2);
  ctx.stroke();
  ctx.setLineDash([]);

  const posAt = (u) => [
    (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * ctrlX + u * u * xEnd,
    (1 - u) * (1 - u) * (groundY - 2) + 2 * (1 - u) * u * ctrlY + u * u * (groundY - 2),
  ];

  const u = (t * 0.42) % 1;

  // Rastro suave luminoso atrás do projétil
  for (let i = 1; i <= 10; i += 1) {
    const tu = Math.max(0, u - i * 0.018);
    const [tx, ty] = posAt(tu);
    ctx.fillStyle = `rgba(56, 189, 248, ${0.42 * (1 - i / 11)})`;
    ctx.beginPath();
    ctx.arc(tx, ty, 6.5 * (1 - i / 13), 0, Math.PI * 2);
    ctx.fill();
  }

  const [x, y] = posAt(u);
  const vx = 2 * (1 - u) * (ctrlX - x0) + 2 * u * (xEnd - ctrlX);
  const vy = 2 * (1 - u) * (ctrlY - (groundY - 2)) + 2 * u * ((groundY - 2) - ctrlY);
  const scale = 46 / (Math.hypot(vx, vy) || 1);

  // Componentes vx, vy sutis + vetor velocidade resultante
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.setLineDash([3, 3]);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + vx * scale, y);
  ctx.lineTo(x + vx * scale, y + vy * scale);
  ctx.stroke();
  ctx.setLineDash([]);

  drawArrow(ctx, x, y, x + vx * scale, y + vy * scale, '#fbbf24', 2.4);
  drawShadedSphere(ctx, x, y, 8.5, '#bae6fd', '#0284c7');
}

function drawOndas(ctx, t) {
  drawBg(ctx, false);

  // Mistura aditiva RGB com halos macios
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const r = 64 + Math.sin(t * 1.2) * 4;
  const circles = [
    [212, 152, 'rgba(239, 68, 68, 0.65)', 'rgba(239, 68, 68, 0)'],
    [268, 152, 'rgba(34, 197, 94, 0.65)', 'rgba(34, 197, 94, 0)'],
    [240, 202, 'rgba(59, 130, 246, 0.72)', 'rgba(59, 130, 246, 0)'],
  ];
  for (const [cx, cy, c0, c1] of circles) {
    const grad = ctx.createRadialGradient(cx, cy, r * 0.25, cx, cy, r);
    grad.addColorStop(0, c0);
    grad.addColorStop(0.78, c0);
    grad.addColorStop(1, c1);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Onda eletromagnética luminosa cruzando suavemente
  const waveGrad = ctx.createLinearGradient(28, 0, W - 28, 0);
  waveGrad.addColorStop(0, '#38bdf8');
  waveGrad.addColorStop(0.5, '#f8fafc');
  waveGrad.addColorStop(1, '#fb7185');
  const freq = 0.036 + Math.sin(t * 0.75) * 0.012;

  ctx.save();
  ctx.beginPath();
  for (let x = 28; x <= W - 28; x += 3) {
    const env = Math.sin(((x - 28) / (W - 56)) * Math.PI);
    const y = H / 2 + Math.sin(x * freq - t * 3.4) * 34 * env;
    if (x === 28) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.22)';
  ctx.lineWidth = 6.5;
  ctx.stroke();
  ctx.strokeStyle = waveGrad;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.restore();
}

function drawMisturas(ctx, t) {
  drawBg(ctx, false);

  const cx = W / 2;
  const glassStroke = 'rgba(203, 213, 225, 0.65)';
  const glassFill = 'rgba(255, 255, 255, 0.04)';

  // Funil de separação (forma de pera elegante)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - 42, 42);
  ctx.lineTo(cx + 42, 42);
  ctx.quadraticCurveTo(cx + 76, 114, cx + 9, 178);
  ctx.lineTo(cx + 9, 216);
  ctx.lineTo(cx - 9, 216);
  ctx.lineTo(cx - 9, 178);
  ctx.quadraticCurveTo(cx - 76, 114, cx - 42, 42);
  ctx.closePath();
  ctx.fillStyle = glassFill;
  ctx.fill();

  ctx.save();
  ctx.clip();

  // Camada superior: óleo dourado com superfície ondulada
  const oilTop = 76;
  const splitY = 122 + Math.sin(t * 1.1) * 4;
  ctx.fillStyle = 'rgba(250, 204, 21, 0.76)';
  ctx.beginPath();
  ctx.moveTo(cx - 80, splitY);
  for (let px = cx - 80; px <= cx + 80; px += 8) {
    ctx.lineTo(px, oilTop + Math.sin(t * 2.2 + px * 0.07) * 2.2);
  }
  ctx.lineTo(cx + 80, splitY);
  ctx.closePath();
  ctx.fill();

  // Camada inferior: água azul luminosa
  ctx.fillStyle = 'rgba(56, 189, 248, 0.56)';
  ctx.fillRect(cx - 80, splitY, 160, 110);

  // Linha brilhante na interface óleo/água
  ctx.strokeStyle = 'rgba(254, 249, 195, 0.65)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx - 75, splitY);
  ctx.lineTo(cx + 75, splitY);
  ctx.stroke();

  ctx.restore();
  ctx.strokeStyle = glassStroke;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // Torneira do funil
  ctx.strokeStyle = '#fb7185';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 18, 196);
  ctx.lineTo(cx + 18, 196);
  ctx.stroke();

  // Gotas de água caindo continuamente no frasco inferior
  for (let i = 0; i < 3; i += 1) {
    const p = (t * 0.85 + i * 0.33) % 1;
    const dy = 218 + p * 68;
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(cx, dy, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Frasco coletor (Erlenmeyer)
  ctx.beginPath();
  ctx.moveTo(cx - 22, 238);
  ctx.lineTo(cx - 58, 316);
  ctx.quadraticCurveTo(cx - 60, 326, cx - 48, 326);
  ctx.lineTo(cx + 48, 326);
  ctx.quadraticCurveTo(cx + 60, 326, cx + 58, 316);
  ctx.lineTo(cx + 22, 238);
  ctx.closePath();
  ctx.fillStyle = glassFill;
  ctx.fill();

  ctx.save();
  ctx.clip();
  ctx.fillStyle = 'rgba(56, 189, 248, 0.5)';
  ctx.fillRect(cx - 64, 282, 128, 48);
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let px = cx - 50; px <= cx + 50; px += 8) {
    const wy = 282 + Math.sin(t * 3 + px * 0.1) * 1.8;
    if (px === cx - 50) ctx.moveTo(px, wy);
    else ctx.lineTo(px, wy);
  }
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = glassStroke;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawEstados(ctx, t) {
  drawBg(ctx, false);

  const panels = [
    { x: 34, label: 'Sólido', color: '#38bdf8' },
    { x: 178, label: 'Líquido', color: '#34d399' },
    { x: 322, label: 'Gasoso', color: '#fbbf24' },
  ];

  ctx.font = '600 12px -apple-system, BlinkMacSystemFont, Inter Variable, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  for (const p of panels) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(p.x, 56, 124, 214, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = p.color;
    ctx.fillText(p.label, p.x + 62, 282);
  }

  // Sólido: retículo organizado com ligações sutis vibrando
  const solidPts = [];
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      const px = 68 + c * 28 + Math.sin(t * 13 + r * 2 + c) * 1.5;
      const py = 186 + r * 28 + Math.cos(t * 12 + c * 2 + r) * 1.5;
      solidPts.push([px, py]);
    }
  }
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.28)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < solidPts.length; i += 1) {
    for (let j = i + 1; j < solidPts.length; j += 1) {
      if (Math.hypot(solidPts[i][0] - solidPts[j][0], solidPts[i][1] - solidPts[j][1]) < 34) {
        ctx.beginPath();
        ctx.moveTo(solidPts[i][0], solidPts[i][1]);
        ctx.lineTo(solidPts[j][0], solidPts[j][1]);
        ctx.stroke();
      }
    }
  }
  for (const [px, py] of solidPts) {
    drawShadedSphere(ctx, px, py, 6.8, '#bae6fd', '#0284c7');
  }

  // Líquido: superfície ondulada + partículas deslizando
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(179, 57, 122, 212, 13);
  ctx.clip();
  ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
  ctx.fillRect(178, 168, 124, 102);
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let lx = 178; lx <= 302; lx += 8) {
    const ly = 168 + Math.sin(t * 2.8 + lx * 0.08) * 2.4;
    if (lx === 178) ctx.moveTo(lx, ly);
    else ctx.lineTo(lx, ly);
  }
  ctx.stroke();
  ctx.restore();

  for (let i = 0; i < 9; i += 1) {
    const px = 204 + (i % 3) * 34 + Math.sin(t * 2.6 + i * 1.7) * 14;
    const py = 194 + Math.floor(i / 3) * 25 + Math.cos(t * 2.2 + i) * 9;
    drawShadedSphere(ctx, px, py, 6.8, '#a7f3d0', '#059669');
  }

  // Gasoso: partículas livres e rápidas por toda a câmara
  for (let i = 0; i < 8; i += 1) {
    const px = 384 + Math.sin(t * (1.8 + i * 0.24) + i * 2.1) * 44;
    const py = 163 + Math.cos(t * (1.6 + i * 0.21) + i * 3.1) * 84;
    drawShadedSphere(ctx, px, py, 6, '#fef08a', '#d97706');
  }
}

function drawAtomos(ctx, t) {
  drawBg(ctx, false);

  const cx = W / 2;
  const cy = H / 2;
  const shells = [
    { rot: 0.48, color: '#38bdf8', spd: 1.45, phase: 0 },
    { rot: -0.48, color: '#a78bfa', spd: 1.15, phase: 2.1 },
    { rot: Math.PI / 2, color: '#34d399', spd: 1.75, phase: 4.2 },
  ];

  // Órbitas + elétrons com rastro luminoso
  for (const s of shells) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(s.rot);
    ctx.strokeStyle = `${s.color}55`;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.ellipse(0, 0, 132, 46, 0, 0, Math.PI * 2);
    ctx.stroke();

    const ang = t * s.spd + s.phase;
    // Rastro suave do elétron
    for (let k = 1; k <= 5; k += 1) {
      const a2 = ang - k * 0.14;
      ctx.fillStyle = `${s.color}${Math.round(55 * (1 - k / 6)).toString(16).padStart(2, '0')}`;
      ctx.beginPath();
      ctx.arc(Math.cos(a2) * 132, Math.sin(a2) * 46, 5.2 * (1 - k / 7), 0, Math.PI * 2);
      ctx.fill();
    }

    const ex = Math.cos(ang) * 132;
    const ey = Math.sin(ang) * 46;
    drawGlowDot(ctx, ex, ey, s.color, 5.2);
    ctx.restore();
  }

  // Núcleo 3D composto por prótons e nêutrons
  const nGlow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 34);
  nGlow.addColorStop(0, 'rgba(251, 113, 133, 0.45)');
  nGlow.addColorStop(1, 'rgba(251, 113, 133, 0)');
  ctx.fillStyle = nGlow;
  ctx.beginPath();
  ctx.arc(cx, cy, 34, 0, Math.PI * 2);
  ctx.fill();

  const nucleons = [
    [-8, -5, true], [8, -4, false], [0, -10, false],
    [-7, 7, false], [7, 7, true], [0, 2, true],
  ];
  nucleons.forEach(([ox, oy, isProton], idx) => {
    const nx = cx + ox + Math.sin(t * 3 + idx) * 0.7;
    const ny = cy + oy + Math.cos(t * 2.8 + idx) * 0.7;
    if (isProton) drawShadedSphere(ctx, nx, ny, 7.2, '#fda4af', '#e11d48');
    else drawShadedSphere(ctx, nx, ny, 7.2, '#cbd5e1', '#475569');
  });
}

function drawReacoes(ctx, t) {
  drawBg(ctx, false);

  const cx = W / 2;
  const pivotY = 128;

  // Base e coluna central da balança de Lavoisier
  ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.beginPath();
  ctx.moveTo(cx - 56, 304);
  ctx.lineTo(cx + 56, 304);
  ctx.lineTo(cx + 38, 290);
  ctx.lineTo(cx - 38, 290);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(148, 163, 184, 0.34)';
  ctx.beginPath();
  ctx.roundRect(cx - 5, pivotY, 10, 162, 5);
  ctx.fill();

  // Travessão equilibrado com leve respiração suave
  const tilt = Math.sin(t * 1.4) * 0.025;
  ctx.save();
  ctx.translate(cx, pivotY);
  ctx.rotate(tilt);

  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-132, 0);
  ctx.lineTo(132, 0);
  ctx.stroke();

  // Prato esquerdo (Reagentes: 2 H₂ + O₂)
  ctx.save();
  ctx.translate(-122, 0);
  ctx.rotate(-tilt);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-34, 62);
  ctx.moveTo(0, 0);
  ctx.lineTo(34, 62);
  ctx.stroke();
  ctx.fillStyle = 'rgba(52, 211, 153, 0.22)';
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-42, 62);
  ctx.quadraticCurveTo(0, 80, 42, 62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // O₂ (dois oxigênios ligados) + 2 H₂ (dois pares de hidrogênios)
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-12, 48);
  ctx.lineTo(12, 48);
  ctx.stroke();
  drawShadedSphere(ctx, -11, 48, 10, '#fca5a5', '#dc2626');
  drawShadedSphere(ctx, 11, 48, 10, '#fca5a5', '#dc2626');
  drawShadedSphere(ctx, -20, 26, 6.2, '#e0f2fe', '#0284c7');
  drawShadedSphere(ctx, -8, 26, 6.2, '#e0f2fe', '#0284c7');
  drawShadedSphere(ctx, 10, 26, 6.2, '#e0f2fe', '#0284c7');
  drawShadedSphere(ctx, 22, 26, 6.2, '#e0f2fe', '#0284c7');
  ctx.restore();

  // Prato direito (Produtos: 2 H₂O — exatamente os mesmos 4 H e 2 O!)
  ctx.save();
  ctx.translate(122, 0);
  ctx.rotate(-tilt);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-34, 62);
  ctx.moveTo(0, 0);
  ctx.lineTo(34, 62);
  ctx.stroke();
  ctx.fillStyle = 'rgba(52, 211, 153, 0.22)';
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-42, 62);
  ctx.quadraticCurveTo(0, 80, 42, 62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  for (const mx of [-17, 17]) {
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(mx, 44);
    ctx.lineTo(mx - 10, 54);
    ctx.moveTo(mx, 44);
    ctx.lineTo(mx + 10, 54);
    ctx.stroke();
    drawShadedSphere(ctx, mx - 10, 54, 6.2, '#e0f2fe', '#0284c7');
    drawShadedSphere(ctx, mx + 10, 54, 6.2, '#e0f2fe', '#0284c7');
    drawShadedSphere(ctx, mx, 42, 10, '#fca5a5', '#dc2626');
  }
  ctx.restore();

  ctx.restore();

  // Pivô verde (massa conservada)
  drawGlowDot(ctx, cx, pivotY, '#34d399', 5.5);
}

function drawMathGrid(ctx, originY = H / 2) {
  drawBg(ctx, false);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1;
  for (let x = 40; x < W; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 20);
    ctx.lineTo(x, H - 20);
    ctx.stroke();
  }
  for (let y = 20; y < H; y += 40) {
    ctx.beginPath();
    ctx.moveTo(20, y);
    ctx.lineTo(W - 20, y);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(W / 2, 22);
  ctx.lineTo(W / 2, H - 22);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(24, originY);
  ctx.lineTo(W - 24, originY);
  ctx.stroke();
}

function drawGlowDot(ctx, x, y, color, r = 5) {
  ctx.fillStyle = `${color}44`;
  ctx.beginPath();
  ctx.arc(x, y, r * 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#090d16';
  ctx.beginPath();
  ctx.arc(x, y, r + 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawFuncoes(ctx, t) {
  drawMathGrid(ctx, H / 2 + 12);
  const oy = H / 2 + 12;

  const a = 0.0046 + Math.sin(t * 0.95) * 0.0021;
  const cShift = Math.cos(t * 0.7) * 26;
  const evalQuad = (dx) => oy + 46 + cShift - a * dx * dx;

  // Brilho suave da parábola
  ctx.save();
  ctx.beginPath();
  for (let x = 44; x <= W - 44; x += 3) {
    const y = evalQuad(x - W / 2);
    if (x === 44) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  // Reta afim oscilando suavemente
  const slope = -0.34 - Math.sin(t * 0.8) * 0.14;
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(52, oy - 18 - slope * (52 - W / 2));
  ctx.lineTo(W - 52, oy - 18 - slope * (W - 52 - W / 2));
  ctx.stroke();

  // Ponto de análise deslizando continuamente na parábola com projeções
  const px = W / 2 + Math.sin(t * 1.15) * 130;
  const py = evalQuad(px - W / 2);
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.28)';
  ctx.setLineDash([4, 4]);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(px, oy);
  ctx.lineTo(px, py);
  ctx.lineTo(W / 2, py);
  ctx.stroke();
  ctx.setLineDash([]);

  // Vértice + ponto móvel
  drawGlowDot(ctx, W / 2, evalQuad(0), '#f59e0b', 4.5);
  drawGlowDot(ctx, px, py, '#38bdf8', 5);
}

function drawPolinomios(ctx, t) {
  drawMathGrid(ctx, H / 2);

  // Duas raízes se aproximam até coincidir (multiplicidade 2) e afastam novamente
  const sep = 1.45 * (0.5 + 0.5 * Math.cos(t * 1.05));
  const r1 = -1.65;
  const r2 = 0.65 - sep * 0.48;
  const r3 = 0.65 + sep * 0.48;
  const evalPoly = (x) => 0.46 * (x - r1) * (x - r2) * (x - r3);

  ctx.save();
  ctx.beginPath();
  let started = false;
  for (let px = 36; px <= W - 36; px += 3) {
    const x = (px - W / 2) / 74;
    const py = H / 2 - evalPoly(x) * 56;
    if (py < 18 || py > H - 18) {
      started = false;
      continue;
    }
    if (!started) {
      ctx.moveTo(px, py);
      started = true;
    } else {
      ctx.lineTo(px, py);
    }
  }
  ctx.strokeStyle = 'rgba(167, 139, 250, 0.22)';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.strokeStyle = '#a78bfa';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  // Pontos nas raízes sobre o eixo x
  for (const r of [r1, r2, r3]) {
    drawGlowDot(ctx, W / 2 + r * 74, H / 2, '#34d399', 4.6);
  }
}

function drawExponenciais(ctx, t) {
  const oy = H / 2 + 24;
  drawMathGrid(ctx, oy);

  // Diagonal de simetria y = x
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 1.3;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(W / 2 - 140, oy + 140);
  ctx.lineTo(W / 2 + 165, oy - 165);
  ctx.stroke();
  ctx.setLineDash([]);

  // Base respira suavemente entre 1.75 e 2.85
  const base = 2.3 + Math.sin(t * 0.65) * 0.55;
  const unit = 48;

  // Exponencial f(x) = a^x
  ctx.save();
  ctx.beginPath();
  let pen = false;
  for (let px = 38; px <= W - 38; px += 3) {
    const x = (px - W / 2) / unit;
    const y = base ** x;
    const py = oy - y * unit;
    if (py < 20 || py > H - 20) { pen = false; continue; }
    if (!pen) { ctx.moveTo(px, py); pen = true; }
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.2)';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 2.8;
  ctx.stroke();
  ctx.restore();

  // Logaritmo g(x) = log_a(x)
  ctx.save();
  ctx.beginPath();
  pen = false;
  for (let py = H - 22; py >= 22; py -= 3) {
    const y = (oy - py) / unit;
    const x = base ** y;
    const px = W / 2 + x * unit;
    if (px < 24 || px > W - 24) { pen = false; continue; }
    if (!pen) { ctx.moveTo(px, py); pen = true; }
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = 'rgba(167, 139, 250, 0.2)';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.strokeStyle = '#a78bfa';
  ctx.lineWidth = 2.8;
  ctx.stroke();
  ctx.restore();

  // Par de pontos simétricos (u, v) <-> (v, u) ligados por segmento perpendicular
  const u = -0.6 + 1.85 * (0.5 + 0.5 * Math.sin(t * 1.05));
  const v = base ** u;
  const p1x = W / 2 + u * unit;
  const p1y = oy - v * unit;
  const p2x = W / 2 + v * unit;
  const p2y = oy - u * unit;

  if (p1y > 22 && p2x < W - 22) {
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(p1x, p1y);
    ctx.lineTo(p2x, p2y);
    ctx.stroke();
    ctx.setLineDash([]);

    drawGlowDot(ctx, p1x, p1y, '#34d399', 5);
    drawGlowDot(ctx, p2x, p2y, '#a78bfa', 5);
  }
}

function drawFracoes(ctx, t) {
  drawBg(ctx, false);

  // Desliza suavemente a fração pintada entre 1/4 e 3/4 de forma contínua e fluida
  const wave = 0.5 - 0.5 * Math.cos(t * 0.9);
  const fraction = 0.25 + wave * 0.5;
  const barX = 64;
  const barW = 352;
  const barH = 38;
  const rows = [
    { denom: 2, color: '#38bdf8', glow: 'rgba(56, 189, 248, 0.35)' },
    { denom: 4, color: '#34d399', glow: 'rgba(52, 211, 153, 0.35)' },
    { denom: 8, color: '#a78bfa', glow: 'rgba(167, 139, 250, 0.35)' },
  ];

  rows.forEach((row, idx) => {
    const y = 66 + idx * 66;
    const cellW = barW / row.denom;

    // Trilho da barra (vidro escuro elegante)
    ctx.fillStyle = 'rgba(30, 41, 59, 0.72)';
    ctx.beginPath();
    ctx.roundRect(barX, y, barW, barH, 10);
    ctx.fill();

    // Preenchimento recortado com gradiente suave
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(barX, y, barW, barH, 10);
    ctx.clip();

    const fillGrad = ctx.createLinearGradient(barX, y, barX + barW * fraction, y);
    fillGrad.addColorStop(0, row.color);
    fillGrad.addColorStop(1, `${row.color}cc`);
    ctx.fillStyle = fillGrad;
    ctx.fillRect(barX, y, barW * fraction, barH);

    // Divisórias das frações
    ctx.strokeStyle = 'rgba(6, 9, 17, 0.78)';
    ctx.lineWidth = 2;
    for (let i = 1; i < row.denom; i += 1) {
      ctx.beginPath();
      ctx.moveTo(barX + i * cellW, y);
      ctx.lineTo(barX + i * cellW, y + barH);
      ctx.stroke();
    }
    ctx.restore();

    // Contorno sutil
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(barX, y, barW, barH, 10);
    ctx.stroke();
  });

  // Linha vertical luminosa de equivalência + reta numérica 0..1 na base
  const alignX = barX + barW * fraction;
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.65)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(alignX, 50);
  ctx.lineTo(alignX, 294);
  ctx.stroke();
  ctx.setLineDash([]);

  const nlY = 294;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(barX, nlY);
  ctx.lineTo(barX + barW, nlY);
  ctx.stroke();

  ctx.fillStyle = 'rgba(148, 163, 184, 0.75)';
  ctx.font = '600 12px -apple-system, BlinkMacSystemFont, Inter Variable, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (const [pos, lbl] of [[0, '0'], [0.5, '½'], [1, '1']]) {
    const tx = barX + pos * barW;
    ctx.fillRect(tx - 0.75, nlY - 5, 1.5, 10);
    ctx.fillText(lbl, tx, nlY + 10);
  }
  drawGlowDot(ctx, alignX, nlY, '#f8fafc', 4.8);
}

function drawAreaPerimetro(ctx, t) {
  drawBg(ctx, false);

  // Retângulo da esquerda transforma-se continuamente mantendo perímetro constante = 16 (w + h = 8)
  const unit = 28;
  const morphW = 4 + 2.4 * Math.sin(t * 0.95);
  const morphH = 8 - morphW;

  const drawShape = (cx, cy, wUnits, hUnits, color, fillTint) => {
    const rw = wUnits * unit;
    const rh = hUnits * unit;
    const x = cx - rw / 2;
    const y = cy - rh / 2;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, rw, rh, 6);
    ctx.fillStyle = fillTint;
    ctx.fill();
    ctx.clip();

    // Grade unitária 1x1 limpa dentro do retângulo
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1;
    for (let gx = x + unit; gx < x + rw - 1; gx += unit) {
      ctx.beginPath();
      ctx.moveTo(gx, y);
      ctx.lineTo(gx, y + rh);
      ctx.stroke();
    }
    for (let gy = y + unit; gy < y + rh - 1; gy += unit) {
      ctx.beginPath();
      ctx.moveTo(x, gy);
      ctx.lineTo(x + rw, gy);
      ctx.stroke();
    }
    ctx.restore();

    // Contorno brilhante (representando o perímetro constante)
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, rw, rh, 6);
    ctx.strokeStyle = `${color}30`;
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();
  };

  // Esquerda: retângulo dinâmico (perímetro 16); Direita: quadrado ótimo 4×4 (perímetro 16)
  drawShape(146, 152, morphW, morphH, '#38bdf8', 'rgba(56, 189, 248, 0.16)');
  drawShape(352, 152, 4, 4, '#34d399', 'rgba(52, 211, 153, 0.16)');

  // Barra de comparação de área na parte inferior (mostrando o pico no quadrado)
  const area = morphW * morphH;
  const barX = 72;
  const barW = 336;
  const barY = 286;

  ctx.fillStyle = 'rgba(30, 41, 59, 0.72)';
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, 8, 4);
  ctx.fill();

  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW * (area / 16), 8, 4);
  ctx.fill();

  // Marcador do máximo (quadrado = 16 u²)
  ctx.fillStyle = '#34d399';
  ctx.beginPath();
  ctx.arc(barX + barW, barY + 4, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = '500 12px -apple-system, BlinkMacSystemFont, Inter Variable, system-ui, sans-serif';
  ctx.fillStyle = 'rgba(203, 213, 225, 0.75)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText(`Área ${area.toFixed(1).replace('.', ',')} u²`, barX, barY - 8);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#34d399';
  ctx.fillText('Máximo: 16 u² (quadrado)', barX + barW, barY - 8);
}

function buildDiceFrames() {
  let seed = 673;
  const counts = [0, 0, 0, 0, 0, 0];
  return Array.from({ length: 60 }, (_, i) => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const face = Math.floor((seed / 2 ** 32) * 6) + 1;
    counts[face - 1] += 1;
    return { face, counts: [...counts], rolls: i + 1 };
  });
}

const DICE_FRAMES = buildDiceFrames();
const DICE_PIPS = [
  [[0, 0]],
  [[-1, -1], [1, 1]],
  [[-1, -1], [0, 0], [1, 1]],
  [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
];

function drawProbabilidade(ctx, t) {
  drawBg(ctx, false);

  // Interpolação contínua entre quadros para que as barras cresçam suavemente a 60fps
  const pos = (t * 2.6) % DICE_FRAMES.length;
  const idx = Math.floor(pos);
  const frac = pos - idx;
  const curr = DICE_FRAMES[idx];
  const prev = DICE_FRAMES[(idx - 1 + DICE_FRAMES.length) % DICE_FRAMES.length];
  const smooth = 1 - (1 - frac) * (1 - frac);

  const interpCounts = curr.counts.map((c, i) =>
    idx === 0 ? c * smooth : prev.counts[i] + (c - prev.counts[i]) * smooth);
  const rolls = idx === 0 ? Math.max(1, smooth) : prev.rolls + smooth;

  const bottom = 276;
  const chartH = 148;
  const maxCount = Math.max(6, ...interpCounts, rolls / 4.2);
  const unit = chartH / maxCount;

  // Base sutil do gráfico
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(164, bottom);
  ctx.lineTo(432, bottom);
  ctx.stroke();

  // Barras arredondadas elegantes
  ctx.font = '600 13px -apple-system, BlinkMacSystemFont, Inter Variable, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let i = 0; i < 6; i += 1) {
    const x = 176 + i * 42;
    const h = Math.max(4, interpCounts[i] * unit);
    const active = i + 1 === curr.face;

    const grad = ctx.createLinearGradient(x, bottom - h, x, bottom);
    if (active) {
      grad.addColorStop(0, '#c084fc');
      grad.addColorStop(1, '#7c3aed');
    } else {
      grad.addColorStop(0, '#38bdf8');
      grad.addColorStop(1, '#0284c7');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x, bottom - h, 26, h, [6, 6, 0, 0]);
    ctx.fill();

    ctx.fillStyle = active ? '#e9d5ff' : 'rgba(148, 163, 184, 0.78)';
    ctx.fillText(String(i + 1), x + 13, bottom + 10);
  }

  // Linha teórica média (1/6)
  const expectedY = bottom - (rolls / 6) * unit;
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(166, expectedY);
  ctx.lineTo(432, expectedY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Dado 3D-shaded flutuando suavemente à esquerda
  const bob = Math.sin(t * 2.6) * 5;
  const tilt = -0.1 + Math.sin(t * 1.9) * 0.08;
  ctx.save();
  ctx.translate(94, 182 + bob);
  ctx.rotate(tilt);

  // Sombra translúcida leve sob o dado
  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
  ctx.beginPath();
  ctx.roundRect(-41, -33, 82, 82, 19);
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.roundRect(-38, -31, 76, 76, 16);
  ctx.fill();

  const dieGrad = ctx.createLinearGradient(-40, -40, 40, 40);
  dieGrad.addColorStop(0, '#f8fafc');
  dieGrad.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = dieGrad;
  ctx.beginPath();
  ctx.roundRect(-38, -38, 76, 76, 16);
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  for (const [px, py] of DICE_PIPS[curr.face - 1]) {
    ctx.beginPath();
    ctx.arc(px * 19, py * 19, 5.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCelula(ctx, t) {
  drawBg(ctx, false);

  // Esquerda: Célula Animal (arredondada)
  const ax = 138;
  const ay = H / 2;
  const pulse = 1 + Math.sin(t * 1.4) * 0.02;

  ctx.save();
  ctx.translate(ax, ay);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 74, 64, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Núcleo + mitocôndrias
  drawShadedSphere(ctx, -8, -4, 20, '#c084fc', '#6d28d9');
  for (const [mx, my, rot] of [[34, -22, 0.6], [-42, 26, -0.5], [26, 30, 0.2]]) {
    ctx.save();
    ctx.translate(mx + Math.sin(t * 1.6 + mx) * 2.5, my + Math.cos(t * 1.5 + my) * 2.5);
    ctx.rotate(rot);
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Direita: Célula Vegetal (parede celular hexagonal + cloroplastos + vacúolo)
  const px = 342;
  const py = H / 2;
  ctx.save();
  ctx.translate(px, py);
  const hex = (r) => {
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i * Math.PI) / 3 - Math.PI / 6;
      const hx = Math.cos(a) * r;
      const hy = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
  };
  hex(76);
  ctx.fillStyle = 'rgba(34, 197, 94, 0.14)';
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 3;
  ctx.fill();
  ctx.stroke();

  // Vacúolo central translúcido
  ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(-6, 10, 32, 24, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Núcleo deslocado
  drawShadedSphere(ctx, 28, -22, 16, '#c084fc', '#6d28d9');

  // Cloroplastos verdes pulsando
  for (const [cx0, cy0, rot] of [[-36, -24, 0.4], [-34, 34, -0.3], [32, 28, 0.7], [4, -44, 0.1]]) {
    ctx.save();
    ctx.translate(cx0 + Math.sin(t * 1.4 + cx0) * 2, cy0 + Math.cos(t * 1.3 + cy0) * 2);
    ctx.rotate(rot);
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.ellipse(0, 0, 11, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawEcossistema(ctx, t) {
  drawMathGrid(ctx, H - 56);

  // Curvas ecológicas em oscilação (Plantas -> Herbívoros -> Predadores)
  const series = [
    { color: '#34d399', phase: 0, base: 140, amp: 52 },
    { color: '#38bdf8', phase: -1.1, base: 196, amp: 44 },
    { color: '#fb7185', phase: -2.2, base: 248, amp: 34 },
  ];

  for (const s of series) {
    ctx.save();
    ctx.beginPath();
    let lastX = 44;
    let lastY = s.base;
    for (let x = 44; x <= W - 44; x += 4) {
      const u = (x - 44) * 0.022 - t * 1.4;
      const y = s.base - Math.sin(u + s.phase) * s.amp;
      if (x === 44) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      lastX = x;
      lastY = y;
    }
    ctx.strokeStyle = `${s.color}28`;
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 2.8;
    ctx.stroke();
    ctx.restore();
    drawGlowDot(ctx, lastX, lastY, s.color, 4.8);
  }
}

function drawCirculatorio(ctx, t) {
  drawBg(ctx, false);

  const cx = W / 2;
  const cy = H / 2;

  // Pequena circulação (pulmões - topo) e grande circulação (corpo - base)
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(99, 102, 241, 0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, cy - 68, 72, 54, 0, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(244, 63, 94, 0.38)';
  ctx.beginPath();
  ctx.ellipse(cx, cy - 68, 72, 54, 0, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(244, 63, 94, 0.38)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 72, 92, 58, 0, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(99, 102, 241, 0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 72, 92, 58, 0, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();

  // Hemácias fluindo nos dois circuitos
  for (let i = 0; i < 8; i += 1) {
    const a1 = t * 1.8 + (i * Math.PI * 2) / 8;
    const x1 = cx + Math.cos(a1) * 72;
    const y1 = cy - 68 + Math.sin(a1) * 54;
    const oxy1 = Math.cos(a1) > 0;
    drawShadedSphere(ctx, x1, y1, 5.2, oxy1 ? '#fda4af' : '#a5b4fc', oxy1 ? '#e11d48' : '#4f46e5');

    const a2 = t * 1.45 + (i * Math.PI * 2) / 8;
    const x2 = cx + Math.cos(a2) * 92;
    const y2 = cy + 72 + Math.sin(a2) * 58;
    const oxy2 = Math.cos(a2) > 0;
    drawShadedSphere(ctx, x2, y2, 5.2, oxy2 ? '#fda4af' : '#a5b4fc', oxy2 ? '#e11d48' : '#4f46e5');
  }

  // Coração pulsando no centro
  const beat = 1 + Math.pow(Math.max(0, Math.sin(t * 4.5)), 6) * 0.16;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(beat, beat);
  drawGlowDot(ctx, 0, 0, '#fb7185', 16);
  ctx.restore();
}

function drawSelecaoNatural(ctx, t) {
  drawBg(ctx, false);

  // Fundo dividido (ambiente claro à esquerda, escuro à direita)
  ctx.fillStyle = 'rgba(226, 232, 240, 0.1)';
  ctx.fillRect(24, 34, W / 2 - 28, 174);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fillRect(W / 2 + 4, 34, W / 2 - 28, 174);

  // Indivíduos camuflados vs expostos
  const moths = [
    [76, 84, true], [132, 134, true], [186, 92, true], [104, 166, true], [174, 164, false],
    [296, 86, false], [354, 132, false], [408, 96, false], [326, 168, false], [388, 162, true],
  ];
  moths.forEach(([mx, my, light], idx) => {
    const fl = Math.sin(t * 4.2 + idx) * 2.5;
    ctx.save();
    ctx.translate(mx, my + Math.sin(t * 1.4 + idx) * 3);
    ctx.fillStyle = light ? '#e2e8f0' : '#475569';
    ctx.strokeStyle = light ? '#94a3b8' : '#94a3b8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(-7, 0, 8, 5 + fl * 0.4, -0.35, 0, Math.PI * 2);
    ctx.ellipse(7, 0, 8, 5 + fl * 0.4, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  });

  // Curvas de frequência alélica (A vs a) evoluindo na base
  const shift = 0.5 + 0.42 * Math.sin(t * 0.75);
  const barX = 48;
  const barW = W - 96;
  const barY = 264;
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW * shift, 24, [8, 0, 0, 8]);
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.roundRect(barX + barW * shift, barY, barW * (1 - shift), 24, [0, 8, 8, 0]);
  ctx.fill();

  ctx.font = '600 12px -apple-system, BlinkMacSystemFont, Inter Variable, system-ui, sans-serif';
  ctx.fillStyle = 'rgba(203, 213, 225, 0.8)';
  ctx.textAlign = 'left';
  ctx.fillText(`Mariposas escuras (A_): ${Math.round(shift * 100)}%`, barX, barY - 12);
  ctx.textAlign = 'right';
  ctx.fillText(`Mariposas claras (aa): ${Math.round((1 - shift) * 100)}%`, barX + barW, barY - 12);
}

const RENDERERS = {
  'solsticios-equinocios': drawSolsticios,
  eclipses: drawEclipses,
  'optica-lentes-corretivas': drawOptica,
  'maquinas-simples': drawAlavancas,
  'calor-equilibrio-termico': drawCalor,
  'circuitos-energia-eletrica': drawCircuitos,
  'leis-de-newton-forcas': drawNewton,
  lancamentos: drawLancamento,
  'ondas-luz-cores': drawOndas,
  'misturas-separacao': drawMisturas,
  'estados-fisicos-particulas': drawEstados,
  'modelos-atomicos': drawAtomos,
  'conservacao-massas-reacoes': drawReacoes,
  'celula-animal-vegetal': drawCelula,
  'ecossistema-cadeia-alimentar': drawEcossistema,
  'sistema-circulatorio': drawCirculatorio,
  'selecao-natural-genetica': drawSelecaoNatural,
  'funcoes-e-graficos': drawFuncoes,
  'polinomios-raizes': drawPolinomios,
  'exponenciais-logaritmos': drawExponenciais,
  'fracoes-equivalentes': drawFracoes,
  'area-perimetro': drawAreaPerimetro,
  'probabilidade-dados': drawProbabilidade,
};

export function createPreviewEngine(
  canvas,
  { minScale = 1, maxScale, targetFps = 30 } = {},
) {
  const ctx = canvas.getContext('2d');
  let appliedScale = 0;
  let currentId = null;
  let wantAnimate = false;
  let rafId = null;
  let startTime = performance.now();
  let lastFrameTime = 0;
  let disposed = false;

  const motionMql =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;
  let reduceMotion = motionMql ? motionMql.matches : isReducedMotion();

  function getEffectiveFps() {
    if (reduceMotion || isLightMode()) return 0;
    const profileFps = getQualityProfile().targetFps || 30;
    const requested = typeof targetFps === 'number' && Number.isFinite(targetFps) ? targetFps : 30;
    return Math.max(0, Math.min(requested, profileFps, 30));
  }

  function shouldAnimate() {
    return !disposed && Boolean(currentId) && wantAnimate && getEffectiveFps() > 0;
  }

  function syncCanvasResolution() {
    if (disposed || !ctx) return false;
    const profile = getQualityProfile();
    const effectiveMax =
      typeof maxScale === 'number' && Number.isFinite(maxScale) && maxScale > 0
        ? Math.min(maxScale, profile.canvasMaxScale)
        : profile.canvasMaxScale;
    const scale = getCanvasScale(canvas, W, { minScale, maxScale: effectiveMax });
    const targetW = Math.round(W * scale);
    const targetH = Math.round(H * scale);
    if (canvas.width !== targetW || canvas.height !== targetH || appliedScale !== scale) {
      appliedScale = scale;
      canvas.width = targetW;
      canvas.height = targetH;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.imageSmoothingEnabled = true;
      return true;
    }
    return false;
  }

  function cancelLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function renderAt(t) {
    if (disposed || !currentId || !ctx) return;
    syncCanvasResolution();
    const render = Object.prototype.hasOwnProperty.call(RENDERERS, currentId)
      ? RENDERERS[currentId]
      : null;
    if (!render) {
      drawBg(ctx);
      return;
    }

    ctx.save();
    render(ctx, t);
    ctx.restore();
  }

  function tick(now) {
    rafId = null;
    if (!shouldAnimate()) return;

    const fps = getEffectiveFps();
    const frameInterval = 1000 / Math.max(1, fps);
    if (lastFrameTime === 0 || now - lastFrameTime >= frameInterval - 1) {
      lastFrameTime = now;
      const t = Math.max(0, now - startTime) / 1000;
      renderAt(t);
    }

    if (shouldAnimate()) {
      rafId = requestAnimationFrame(tick);
    }
  }

  function handleEnvironmentChange() {
    if (disposed) return;
    reduceMotion = motionMql ? motionMql.matches : isReducedMotion();
    if (!currentId) return;

    const resized = canvas.clientWidth > 0 ? syncCanvasResolution() : false;
    if (shouldAnimate()) {
      if (rafId === null) {
        lastFrameTime = 0;
        rafId = requestAnimationFrame(tick);
      }
    } else {
      cancelLoop();
      if (resized || !wantAnimate || reduceMotion || isLightMode()) {
        renderAt(STATIC_T);
      }
    }
  }

  const resizeObserver = createSafeResizeObserver(canvas, () => {
    if (disposed || !currentId || canvas.clientWidth <= 0) return;
    if (syncCanvasResolution() && rafId === null) {
      renderAt(STATIC_T);
    }
  });

  const onMotionChange = () => handleEnvironmentChange();
  if (motionMql) {
    if (typeof motionMql.addEventListener === 'function') {
      motionMql.addEventListener('change', onMotionChange);
    } else if (typeof motionMql.addListener === 'function') {
      motionMql.addListener(onMotionChange);
    }
  }

  const unsubscribePerf = onPerfChange(handleEnvironmentChange);

  const onTextureReady = () => {
    if (
      !disposed &&
      currentId &&
      rafId === null &&
      (currentId === 'eclipses' || currentId === 'solsticios-equinocios')
    ) {
      renderAt(STATIC_T);
    }
  };
  textureListeners.add(onTextureReady);

  return {
    show(simId) {
      if (disposed) return;
      const changed = currentId !== simId;
      currentId = simId;
      wantAnimate = true;
      if (changed) {
        startTime = performance.now();
      }
      cancelLoop();

      if (shouldAnimate()) {
        const now = performance.now();
        lastFrameTime = now;
        renderAt(Math.max(0, now - startTime) / 1000);
        rafId = requestAnimationFrame(tick);
      } else {
        renderAt(STATIC_T);
      }
    },
    renderStatic(simId) {
      if (disposed) return;
      currentId = simId;
      wantAnimate = false;
      cancelLoop();
      renderAt(STATIC_T);
    },
    pause() {
      wantAnimate = false;
      cancelLoop();
    },
    stop() {
      currentId = null;
      wantAnimate = false;
      cancelLoop();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      currentId = null;
      wantAnimate = false;
      cancelLoop();
      resizeObserver.disconnect();
      textureListeners.delete(onTextureReady);
      unsubscribePerf();
      if (motionMql) {
        if (typeof motionMql.removeEventListener === 'function') {
          motionMql.removeEventListener('change', onMotionChange);
        } else if (typeof motionMql.removeListener === 'function') {
          motionMql.removeListener(onMotionChange);
        }
      }
    },
  };
}
