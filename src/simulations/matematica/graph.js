import { isDarkTheme } from '../../shared/ui/theme.js';
import { ensureRoundRectPolyfill } from '../../shared/ui/canvasDpr.js';
import { blue, blueDark, emerald, emeraldDark, purple, purpleDark } from './models.js';

const INSET = 26;

function getLayout(canvas) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (width <= 2 * INSET || height <= 2 * INSET) return null;
  const units = Math.min((width - 2 * INSET) / 12, (height - 2 * INSET) / 14);
  const xLimit = (width - 2 * INSET) / (2 * units);
  const yLimit = (height - 2 * INSET) / (2 * units);
  return {
    width,
    height,
    units,
    xLimit,
    yLimit,
    screenX: (x) => width / 2 + x * units,
    screenY: (y) => height / 2 - y * units,
  };
}

export function clientToMathX(canvas, clientX) {
  const layout = getLayout(canvas);
  if (!layout) return null;
  const rect = canvas.getBoundingClientRect();
  const px = clientX - rect.left;
  return (px - layout.width / 2) / layout.units;
}

function getPalette(dark) {
  return dark
    ? {
        bg: '#1c1d22',
        gridMinor: 'rgba(255, 255, 255, 0.065)',
        gridMajor: 'rgba(255, 255, 255, 0.12)',
        axis: '#9ca3af',
        axisText: '#a1a1aa',
        guide: 'rgba(203, 213, 225, 0.42)',
        mirror: 'rgba(148, 163, 184, 0.45)',
        primary: blueDark,
        secondary: purpleDark,
        root: emeraldDark,
        vertex: '#f59e0b',
        intercept: '#e2e8f0',
        halo: '#1c1d22',
        badgeBg: 'rgba(23, 23, 28, 0.9)',
        badgeBorder: 'rgba(255, 255, 255, 0.16)',
        badgeText: '#f4f4f5',
      }
    : {
        bg: '#fafbfd',
        gridMinor: '#eceff5',
        gridMajor: '#dde3ee',
        axis: '#64748b',
        axisText: '#475569',
        guide: '#7c8799',
        mirror: '#94a3b8',
        primary: blue,
        secondary: purple,
        root: emerald,
        vertex: '#d97706',
        intercept: '#1e293b',
        halo: '#ffffff',
        badgeBg: 'rgba(255, 255, 255, 0.94)',
        badgeBorder: 'rgba(15, 23, 42, 0.14)',
        badgeText: '#1e293b',
      };
}

function pointColor(role, palette) {
  switch (role) {
    case 'probe':
      return palette.primary;
    case 'mirror':
    case 'reference':
      return palette.secondary;
    case 'root':
      return palette.root;
    case 'vertex':
      return palette.vertex;
    default:
      return palette.intercept;
  }
}

export function drawGraph(canvas, model) {
  if (!model) return;
  const layout = getLayout(canvas);
  if (!layout) return;

  const { width, height, xLimit, yLimit, screenX, screenY } = layout;
  const { curves = [], points = [], guides = [], reflect = false } = model;

  ensureRoundRectPolyfill();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const palette = getPalette(isDarkTheme());
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Fundo limpo
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, width, height);

  function line(x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(screenX(x1), screenY(y1));
    ctx.lineTo(screenX(x2), screenY(y2));
    ctx.stroke();
  }

  // Grade
  ctx.font = '500 11px -apple-system, BlinkMacSystemFont, Inter Variable, system-ui, sans-serif';
  ctx.lineWidth = 1;

  for (let x = -Math.floor(xLimit); x <= xLimit; x += 1) {
    ctx.strokeStyle = x % 2 === 0 ? palette.gridMajor : palette.gridMinor;
    line(x, -yLimit, x, yLimit);
  }
  for (let y = -Math.floor(yLimit); y <= yLimit; y += 1) {
    ctx.strokeStyle = y % 2 === 0 ? palette.gridMajor : palette.gridMinor;
    line(-xLimit, y, xLimit, y);
  }

  // Rótulos dos eixos
  ctx.fillStyle = palette.axisText;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let x = -Math.floor(xLimit); x <= xLimit; x += 1) {
    if (x !== 0 && x % 2 === 0) {
      ctx.fillText(String(x), screenX(x), screenY(0) + 6);
    }
  }

  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let y = -2 * Math.floor(yLimit / 2); y <= yLimit; y += 2) {
    if (y !== 0) {
      ctx.fillText(String(y), screenX(0) - 7, screenY(y));
    }
  }

  // Eixos x e y com setas
  ctx.strokeStyle = palette.axis;
  ctx.fillStyle = palette.axis;
  ctx.lineWidth = 1.4;
  line(-xLimit, 0, xLimit, 0);
  line(0, -yLimit, 0, yLimit);

  // Seta +x
  const axX = screenX(xLimit);
  const axY0 = screenY(0);
  ctx.beginPath();
  ctx.moveTo(axX + 5, axY0);
  ctx.lineTo(axX - 2, axY0 - 3.5);
  ctx.lineTo(axX - 2, axY0 + 3.5);
  ctx.closePath();
  ctx.fill();

  // Seta +y
  const axX0 = screenX(0);
  const axY = screenY(yLimit);
  ctx.beginPath();
  ctx.moveTo(axX0, axY - 5);
  ctx.lineTo(axX0 - 3.5, axY + 2);
  ctx.lineTo(axX0 + 3.5, axY + 2);
  ctx.closePath();
  ctx.fill();

  ctx.font = '600 12px -apple-system, BlinkMacSystemFont, Inter Variable, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('x', Math.min(width - 12, axX + 8), axY0);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('y', axX0 + 8, Math.max(4, axY - 6));

  // Área recortada do gráfico
  ctx.save();
  ctx.beginPath();
  ctx.rect(INSET, INSET, width - 2 * INSET, height - 2 * INSET);
  ctx.clip();

  // Linha de simetria y = x (para inversas)
  if (reflect) {
    const limit = Math.min(xLimit, yLimit);
    ctx.strokeStyle = palette.mirror;
    ctx.lineWidth = 1.3;
    ctx.setLineDash([5, 5]);
    line(-limit, -limit, limit, limit);
    ctx.setLineDash([]);

    const labelPos = limit * 0.72;
    ctx.font = '600 11px -apple-system, BlinkMacSystemFont, Inter Variable, system-ui, sans-serif';
    ctx.fillStyle = palette.axisText;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText('y = x', screenX(labelPos) + 6, screenY(labelPos) - 4);
  }

  // Guias tracejadas (projeções / segmento de simetria)
  ctx.strokeStyle = palette.guide;
  ctx.lineWidth = 1.25;
  ctx.setLineDash([4, 4]);
  for (const guide of guides) {
    if (guide.every(Number.isFinite)) {
      line(...guide);
    }
  }
  ctx.setLineDash([]);

  // Curvas
  const yClamp = yLimit * 3.5;
  for (const curve of curves) {
    const { evaluate, role = 'primary', positiveX = false, dashed = false } = curve;
    const color = curve.color || (role === 'secondary' ? palette.secondary : palette.primary);

    ctx.strokeStyle = color;
    ctx.lineWidth = dashed ? 2.2 : 2.8;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.setLineDash(dashed ? [7, 5] : []);

    const sampleXs = [];
    if (positiveX) {
      // Amostragem logarítmica densa perto da assíntota x -> 0+
      const logMin = Math.log(1e-4);
      const logMax = Math.log(Math.max(xLimit, 0.1));
      const logSteps = 160;
      for (let i = 0; i <= logSteps; i += 1) {
        sampleXs.push(Math.exp(logMin + (i / logSteps) * (logMax - logMin)));
      }
      const linSteps = Math.ceil(width * 0.8);
      for (let i = 1; i <= linSteps; i += 1) {
        sampleXs.push(0.05 + (i / linSteps) * (xLimit - 0.05));
      }
      sampleXs.sort((a, b) => a - b);
    } else {
      const steps = Math.max(240, Math.ceil(width * 1.1));
      for (let i = 0; i <= steps; i += 1) {
        sampleXs.push(-xLimit + (i / steps) * (2 * xLimit));
      }
    }

    ctx.beginPath();
    let penDown = false;
    let prevY = 0;

    for (let i = 0; i < sampleXs.length; i += 1) {
      const x = sampleXs[i];
      const y = evaluate(x);
      if (!Number.isFinite(y) || Math.abs(y) > yClamp) {
        penDown = false;
        continue;
      }
      if (penDown && Math.abs(y - prevY) > yLimit * 1.8) {
        penDown = false;
      }
      const sx = screenX(x);
      const sy = screenY(y);
      if (!penDown) {
        ctx.moveTo(sx, sy);
        penDown = true;
      } else {
        ctx.lineTo(sx, sy);
      }
      prevY = y;
    }
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Pontos notáveis com anel de destaque + rótulos sem sobreposição
  const placedBoxes = [];
  const prioritized = [...points].sort((a, b) => {
    const order = { probe: 0, mirror: 1, vertex: 2, root: 3, reference: 4, intercept: 5 };
    return (order[a.role] ?? 9) - (order[b.role] ?? 9);
  });

  // Desenha marcadores primeiro (para não ficarem atrás de etiquetas)
  for (const pt of points) {
    if (!Number.isFinite(pt.x) || !Number.isFinite(pt.y)) continue;
    if (Math.abs(pt.x) > xLimit + 0.4 || Math.abs(pt.y) > yLimit + 0.4) continue;
    const sx = screenX(pt.x);
    const sy = screenY(pt.y);
    const col = pt.color || pointColor(pt.role, palette);
    const radius = pt.role === 'probe' || pt.role === 'mirror' ? 5.5 : 4.5;

    ctx.fillStyle = palette.halo;
    ctx.beginPath();
    ctx.arc(sx, sy, radius + 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(sx, sy, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Etiquetas de coordenadas
  ctx.font = '600 11px -apple-system, BlinkMacSystemFont, Inter Variable, system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  for (const pt of prioritized) {
    if (!pt.label || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) continue;
    if (Math.abs(pt.x) > xLimit - 0.1 || Math.abs(pt.y) > yLimit - 0.1) continue;

    const sx = screenX(pt.x);
    const sy = screenY(pt.y);
    const textW = ctx.measureText(pt.label).width;
    const boxW = textW + 10;
    const boxH = 19;

    const candidates = [
      [sx + 9, sy - boxH - 6],
      [sx + 9, sy + 7],
      [sx - boxW - 9, sy - boxH - 6],
      [sx - boxW - 9, sy + 7],
    ];

    let chosen = null;
    for (const [bx, by] of candidates) {
      if (bx < INSET + 2 || bx + boxW > width - INSET - 2) continue;
      if (by < INSET + 2 || by + boxH > height - INSET - 2) continue;
      const overlaps = placedBoxes.some(
        (other) =>
          bx < other.x + other.w + 3 &&
          bx + boxW + 3 > other.x &&
          by < other.y + other.h + 3 &&
          by + boxH + 3 > other.y,
      );
      if (!overlaps) {
        chosen = { x: bx, y: by, w: boxW, h: boxH };
        break;
      }
    }

    if (!chosen) continue;
    placedBoxes.push(chosen);

    const col = pt.color || pointColor(pt.role, palette);
    ctx.fillStyle = palette.badgeBg;
    ctx.strokeStyle = palette.badgeBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(chosen.x, chosen.y, chosen.w, chosen.h, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pt.role === 'probe' || pt.role === 'mirror' || pt.role === 'vertex' ? col : palette.badgeText;
    ctx.fillText(pt.label, chosen.x + 5, chosen.y + chosen.h / 2 + 0.5);
  }

  ctx.restore();
}
