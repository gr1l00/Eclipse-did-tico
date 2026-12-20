import { isDarkTheme, onThemeChange } from '../../shared/ui/theme.js';
import { createSafeResizeObserver, syncCanvasResolution } from '../../shared/ui/canvasDpr.js';
import { isReducedMotion, onPerfChange } from '../../shared/ui/performanceTier.js';
import { select } from './ui.js';

const methods = [
  ['filter', 'Filtração'],
  ['decant', 'Decantação (funil de separação)'],
  ['distill', 'Destilação simples'],
  ['fractional', 'Destilação fracionada'],
  ['magnet', 'Imantação (separação magnética)'],
];

const materials = {
  saltySand: {
    label: 'Água, sal dissolvido e areia',
    type: 'Heterogênea: solução salina + areia no fundo',
    layers: [['Solução salina', 'saltwater', 66], ['Areia', 'sand', 18]],
    steps: [
      {
        expected: 'filter',
        collected: [{ name: 'Areia retida no filtro', kind: 'sand' }],
        message: 'A areia (sólido insolúvel) fica retida no papel de filtro. A água com sal dissolvido atravessa os poros.',
        remaining: [['Solução salina', 'saltwater', 72]],
      },
      {
        expected: 'distill',
        collected: [
          { name: 'Água pura no coletor', kind: 'water' },
          { name: 'Sal cristalizado no balão', kind: 'salt' },
        ],
        message: 'A água entra em ebulição (pouco acima de 100 °C, por causa do sal dissolvido), condensa no tubo resfriado e cai no coletor. O sal sólido permanece no balão.',
        remaining: [],
      },
    ],
    hints: [
      'Recupere primeiro o sólido insolúvel (areia) sem separar a água do sal.',
      'O sal está dissolvido e passa pelo filtro. Use uma técnica térmica que evapore e condense a água, deixando o sal.',
    ],
  },
  ironSandSalt: {
    label: 'Água, sal, areia e limalha de ferro',
    type: 'Heterogênea: solução salina + areia + ferro metálico',
    layers: [['Solução salina', 'saltwater', 60], ['Areia', 'sand', 15], ['Limalha de ferro', 'iron', 12]],
    steps: [
      {
        expected: 'magnet',
        collected: [{ name: 'Limalha de ferro atraída pelo ímã', kind: 'iron' }],
        message: 'O ímã atrai seletivamente as partículas metálicas de ferro, deixando água, sal e areia no recipiente.',
        remaining: [['Solução salina', 'saltwater', 66], ['Areia', 'sand', 18]],
      },
      {
        expected: 'filter',
        collected: [{ name: 'Areia retida no filtro', kind: 'sand' }],
        message: 'A areia fica retida no filtro enquanto a solução de água com sal passa para o recipiente.',
        remaining: [['Solução salina', 'saltwater', 72]],
      },
      {
        expected: 'distill',
        collected: [
          { name: 'Água pura no coletor', kind: 'water' },
          { name: 'Sal cristalizado no balão', kind: 'salt' },
        ],
        message: 'A água evapora e condensa no coletor; o sal sólido permanece no fundo do balão.',
        remaining: [],
      },
    ],
    hints: [
      'Um dos sólidos é metálico e ferromagnético. Aproveite essa propriedade física primeiro.',
      'Restam areia (insolúvel) e água com sal. Qual técnica retém sólidos suspensos?',
      'Agora resta apenas uma solução homogênea de sólido dissolvido em líquido.',
    ],
  },
  oil: {
    label: 'Água e óleo',
    type: 'Heterogênea: dois líquidos imiscíveis (densidades diferentes)',
    layers: [['Óleo (menos denso)', 'oil', 36], ['Água (mais densa)', 'water', 48]],
    steps: [
      {
        expected: 'decant',
        collected: [
          { name: 'Água recolhida na saída inferior', kind: 'water' },
          { name: 'Óleo mantido no funil', kind: 'oil' },
        ],
        message: 'No funil de separação, a água (mais densa) escoa primeiro pela torneira; ao fechar no limite das fases, o óleo fica separado.',
        remaining: [],
      },
    ],
    hints: ['Os dois líquidos formam camadas distintas por diferença de densidade. Use o funil de separação.'],
  },
  waterAlcohol: {
    label: 'Água e etanol',
    type: 'Homogênea: líquidos miscíveis com pontos de ebulição distintos',
    layers: [['Solução água + etanol (78 °C / 100 °C)', 'alcohol', 76]],
    steps: [
      {
        expected: 'fractional',
        collected: [
          { name: 'Destilado enriquecido em etanol (~78 °C)', kind: 'alcohol' },
          { name: 'Fração restante mais rica em água', kind: 'water' },
        ],
        message: 'A coluna de fracionamento favorece a subida do vapor mais volátil (etanol, ~78 °C), separando frações enriquecidas.',
        remaining: [],
      },
    ],
    hints: ['Os dois líquidos se misturam em uma única fase e têm pontos de ebulição próximos. Uma coluna de fracionamento melhora a separação.'],
  },
};

const LAYER_COLORS = {
  saltwater: '#60a5fa',
  water: '#38bdf8',
  sand: '#d9a05b',
  oil: '#facc15',
  alcohol: '#a78bfa',
  iron: '#475569',
  salt: '#e2e8f0',
};

const W = 520;
const H = 260;

function drawBeaker(ctx, x, y, w, h, layers, t, ink, glassFill) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, [0, 0, 14, 14]);
  ctx.fillStyle = glassFill;
  ctx.fill();
  ctx.clip();

  let bottom = y + h;
  for (let i = layers.length - 1; i >= 0; i -= 1) {
    const [label, kind, pct] = layers[i];
    const lh = (pct / 100) * (h - 10);
    const top = bottom - lh;

    ctx.fillStyle = LAYER_COLORS[kind] || '#60a5fa';
    ctx.globalAlpha = kind === 'saltwater' || kind === 'water' || kind === 'alcohol' ? 0.58 : 0.9;
    ctx.fillRect(x, top, w, lh);

    if (kind === 'sand' || kind === 'iron') {
      ctx.fillStyle = kind === 'iron' ? '#1e293b' : '#92400e';
      ctx.globalAlpha = 0.45;
      for (let g = 0; g < 26; g += 1) {
        const gx = x + 8 + ((g * 37) % (w - 16));
        const gy = top + 4 + ((g * 19) % Math.max(8, lh - 8));
        ctx.fillRect(gx, gy, kind === 'iron' ? 4 : 2.5, 2.5);
      }
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let px = x; px <= x + w; px += 8) {
        const wy = top + Math.sin(t * 2.2 + px * 0.08) * 1.6;
        if (px === x) ctx.moveTo(px, wy);
        else ctx.lineTo(px, wy);
      }
      ctx.stroke();
    }

    ctx.globalAlpha = 1;
    ctx.fillStyle = kind === 'iron' ? '#f8fafc' : '#0f172a';
    ctx.font = '600 11px -apple-system, BlinkMacSystemFont, Inter Variable, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (lh >= 18) {
      ctx.fillText(label, x + w / 2, top + lh / 2);
    }

    bottom = top;
  }
  ctx.restore();

  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 5, y);
  ctx.lineTo(x, y + 4);
  ctx.lineTo(x, y + h - 14);
  ctx.quadraticCurveTo(x, y + h, x + 14, y + h);
  ctx.lineTo(x + w - 14, y + h);
  ctx.quadraticCurveTo(x + w, y + h, x + w, y + h - 14);
  ctx.lineTo(x + w, y);
  ctx.stroke();

  ctx.strokeStyle = ink;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 1;
  for (let m = 1; m <= 3; m += 1) {
    const my = y + h - m * (h / 4);
    ctx.beginPath();
    ctx.moveTo(x + w - 12, my);
    ctx.lineTo(x + w - 2, my);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawApparatus(ctx, technique, remaining, t, activeAnim, complete, products) {
  const dark = isDarkTheme();
  const bg = dark ? '#101827' : '#f4f7fb';
  const glassStroke = dark ? '#94a3b8' : '#475569';
  const glassFill = dark ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.75)';
  const textCol = dark ? '#cbd5e1' : '#334155';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.12)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(24, H - 22);
  ctx.lineTo(W - 24, H - 22);
  ctx.stroke();

  drawBeaker(ctx, 42, 74, 152, 162, remaining, t, glassStroke, glassFill);
  ctx.fillStyle = textCol;
  ctx.font = '600 11.5px -apple-system, BlinkMacSystemFont, Inter Variable, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(remaining.length ? 'Recipiente atual' : 'Mistura separada ✓', 118, 56);

  if (complete) {
    ctx.fillStyle = '#22c55e';
    ctx.font = '700 12.5px -apple-system, BlinkMacSystemFont, Inter Variable, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✓ Todos os componentes separados!', 370, 40);

    const n = Math.max(1, products.length);
    const areaX = 232;
    const areaW = W - areaX - 20;
    const slotW = areaW / n;
    const bw = Math.min(62, slotW - 14);
    products.forEach((item, idx) => {
      const bx = areaX + slotW * idx + (slotW - bw) / 2;
      drawBeaker(ctx, bx, 126, bw, 110, [[item.short || item.name.split(' ')[0], item.kind, 62]], t, glassStroke, glassFill);
      ctx.fillStyle = textCol;
      ctx.font = '600 10px -apple-system, BlinkMacSystemFont, Inter Variable, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(item.short || item.name.split(' ')[0], bx + bw / 2, 114);
    });
    return;
  }

  ctx.strokeStyle = dark ? '#475569' : '#94a3b8';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(208, 154);
  ctx.lineTo(246, 154);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = dark ? '#64748b' : '#94a3b8';
  ctx.beginPath();
  ctx.moveTo(252, 154);
  ctx.lineTo(244, 149);
  ctx.lineTo(244, 159);
  ctx.closePath();
  ctx.fill();

  const tech = activeAnim || technique;
  const rx = 266;
  const cx = 382;

  ctx.fillStyle = textCol;
  ctx.font = '600 11.5px -apple-system, BlinkMacSystemFont, Inter Variable, system-ui, sans-serif';
  ctx.textAlign = 'center';

  if (tech === 'filter') {
    ctx.fillText('Aparato: Filtração', cx, 30);
    ctx.fillStyle = glassFill;
    ctx.strokeStyle = glassStroke;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 46, 54);
    ctx.lineTo(cx + 46, 54);
    ctx.lineTo(cx + 7, 114);
    ctx.lineTo(cx + 7, 146);
    ctx.lineTo(cx - 7, 146);
    ctx.lineTo(cx - 7, 114);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = dark ? '#e2e8f0' : '#cbd5e1';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - 38, 56);
    ctx.lineTo(cx, 108);
    ctx.lineTo(cx + 38, 56);
    ctx.stroke();

    ctx.fillStyle = '#d9a05b';
    ctx.beginPath();
    ctx.moveTo(cx - 18, 86);
    ctx.lineTo(cx + 18, 86);
    ctx.lineTo(cx, 107);
    ctx.closePath();
    ctx.fill();

    for (let i = 0; i < 3; i += 1) {
      const p = (t * 0.9 + i * 0.33) % 1;
      const dy = 148 + p * 48;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(cx, dy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.beginPath();
    ctx.moveTo(cx - 18, 152);
    ctx.lineTo(cx - 48, 236);
    ctx.lineTo(cx + 48, 236);
    ctx.lineTo(cx + 18, 152);
    ctx.closePath();
    ctx.fillStyle = glassFill;
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.fillRect(cx - 50, 198, 100, 42);
    ctx.restore();
    ctx.strokeStyle = glassStroke;
    ctx.stroke();
  } else if (tech === 'decant') {
    ctx.fillText('Aparato: Funil de separação', cx, 30);
    ctx.beginPath();
    ctx.moveTo(cx - 28, 50);
    ctx.lineTo(cx + 28, 50);
    ctx.quadraticCurveTo(cx + 46, 95, cx + 6, 136);
    ctx.lineTo(cx + 6, 166);
    ctx.lineTo(cx - 6, 166);
    ctx.lineTo(cx - 6, 136);
    ctx.quadraticCurveTo(cx - 46, 95, cx - 28, 50);
    ctx.closePath();
    ctx.fillStyle = glassFill;
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(250, 204, 21, 0.85)';
    ctx.fillRect(cx - 50, 62, 100, 34);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.65)';
    ctx.fillRect(cx - 50, 96, 100, 44);
    ctx.restore();
    ctx.strokeStyle = glassStroke;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 14, 150);
    ctx.lineTo(cx + 14, 150);
    ctx.stroke();

    const pulse = 0.6 + 0.4 * Math.sin(t * 5);
    ctx.fillStyle = `rgba(56, 189, 248, ${pulse})`;
    ctx.fillRect(cx - 2.2, 166, 4.4, 42);

    drawBeaker(ctx, cx - 34, 184, 68, 52, [['Água', 'water', 52]], t, glassStroke, glassFill);
  } else if (tech === 'distill' || tech === 'fractional') {
    const isFrac = tech === 'fractional';
    ctx.fillText(isFrac ? 'Aparato: Destilação fracionada' : 'Aparato: Destilação simples', cx, 26);

    const bx = rx + 58;
    const by = 180;
    const fl = 4 * Math.sin(t * 10);
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(bx - 10, 236);
    ctx.quadraticCurveTo(bx, 206 + fl, bx + 10, 236);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(bx - 5, 236);
    ctx.quadraticCurveTo(bx, 217 + fl * 0.5, bx + 5, 236);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(bx, by, 32, 0, Math.PI * 2);
    ctx.fillStyle = glassFill;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = isFrac ? 'rgba(167, 139, 250, 0.55)' : 'rgba(96, 165, 250, 0.55)';
    ctx.fillRect(bx - 36, by - 2, 72, 38);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let b = 0; b < 5; b += 1) {
      const bp = (t * 1.4 + b * 0.21) % 1;
      ctx.beginPath();
      ctx.arc(bx - 14 + b * 7, by + 24 - bp * 26, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = glassStroke;
    ctx.lineWidth = 2;
    ctx.stroke();

    const topY = isFrac ? 66 : 112;
    ctx.fillStyle = glassFill;
    ctx.fillRect(bx - 9, topY, 18, by - 30 - topY);
    ctx.strokeRect(bx - 9, topY, 18, by - 30 - topY);

    if (isFrac) {
      ctx.strokeStyle = dark ? '#94a3b8' : '#64748b';
      ctx.lineWidth = 1.2;
      for (let py = 80; py < 142; py += 12) {
        ctx.beginPath();
        ctx.moveTo(bx - 7, py);
        ctx.lineTo(bx + 7, py);
        ctx.stroke();
      }
      ctx.fillStyle = '#ef4444';
      ctx.font = '600 10px -apple-system, BlinkMacSystemFont, Inter Variable, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('78 °C', bx + 13, 74);
    }

    const cx2 = rx + 188;
    const cy2 = 166;
    ctx.strokeStyle = glassStroke;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx + 9, topY + 12);
    ctx.lineTo(cx2, cy2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx + 30, topY + 26);
    ctx.lineTo(cx2 - 18, cy2 - 12);
    ctx.stroke();

    for (let v = 0; v < 4; v += 1) {
      const vp = (t * 0.75 + v * 0.25) % 1;
      const vx = bx + 10 + vp * (cx2 - bx - 10);
      const vy = topY + 12 + vp * (cy2 - topY - 12);
      ctx.fillStyle = isFrac ? '#c4b5fd' : '#7dd3fc';
      ctx.beginPath();
      ctx.arc(vx, vy, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    const dp = (t * 1.1) % 1;
    ctx.fillStyle = isFrac ? '#a78bfa' : '#38bdf8';
    ctx.beginPath();
    ctx.arc(cx2, cy2 + 6 + dp * 40, 3, 0, Math.PI * 2);
    ctx.fill();

    drawBeaker(ctx, cx2 - 24, 182, 48, 54, [[isFrac ? 'Etanol' : 'Água', isFrac ? 'alcohol' : 'water', 54]], t, glassStroke, glassFill);
  } else if (tech === 'magnet') {
    ctx.fillText('Aparato: Imantação (ímã)', cx, 30);

    drawBeaker(ctx, cx - 54, 152, 108, 84, [['Areia', 'sand', 34]], t, glassStroke, glassFill);

    const lift = Math.sin(t * 2.2) * 7;
    const my = 76 + lift;
    ctx.lineWidth = 14;
    ctx.lineCap = 'butt';
    ctx.strokeStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(cx, my + 24, 24, Math.PI, Math.PI * 1.5);
    ctx.lineTo(cx, my);
    ctx.stroke();

    ctx.strokeStyle = '#2563eb';
    ctx.beginPath();
    ctx.arc(cx, my + 24, 24, Math.PI * 1.5, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(cx - 24, my + 24);
    ctx.lineTo(cx - 24, my + 52);
    ctx.stroke();

    ctx.strokeStyle = '#2563eb';
    ctx.beginPath();
    ctx.moveTo(cx + 24, my + 24);
    ctx.lineTo(cx + 24, my + 52);
    ctx.stroke();

    ctx.fillStyle = dark ? '#cbd5e1' : '#334155';
    for (let f = 0; f < 10; f += 1) {
      const fp = (t * 0.9 + f * 0.1) % 1;
      const fx = cx - 28 + (f % 5) * 14;
      const fy = 186 - fp * (186 - (my + 58));
      ctx.fillRect(fx, fy, 4, 2.5);
    }
  }
}

export function mixtures({ form, visual, result, example }) {
  form.innerHTML = `${select('mixture', 'Mistura', Object.entries(materials).map(([id, material]) => [id, material.label]))}
    ${select('method', 'Técnica de separação', methods)}
    <div class="lab-actions">
      <button type="button" class="lab-btn-primary" data-action="apply">Aplicar técnica</button>
      <button type="reset">Recomeçar</button>
    </div>`;
  const { mixture, method } = form.elements;

  // Estrutura persistente: mantém <canvas> e contexto 2D sem recriar via innerHTML a cada passo
  visual.innerHTML = `
    <div class="lab-caption">
      <strong id="mix-label"></strong>
      <span id="mix-badge" class="lab-badge"></span>
    </div>
    <div id="mix-stepper" class="mix-stepper" aria-label="Progresso das etapas"></div>
    <div id="mix-feedback" class="mix-feedback" role="status" aria-live="polite" hidden></div>
    <p id="mix-note" class="lab-note"></p>
    <canvas id="mixture-canvas" width="${W}" height="${H}" class="mix-canvas" role="img" aria-label="Aparato de separação de misturas"></canvas>
    <div id="mix-collected" class="collected-section"></div>`;

  const labelEl = visual.querySelector('#mix-label');
  const badgeEl = visual.querySelector('#mix-badge');
  const stepperEl = visual.querySelector('#mix-stepper');
  const feedbackEl = visual.querySelector('#mix-feedback');
  const noteEl = visual.querySelector('#mix-note');
  const canvas = visual.querySelector('#mixture-canvas');
  const ctx = canvas.getContext('2d');
  const collectedEl = visual.querySelector('#mix-collected');
  const applyBtn = form.querySelector('[data-action="apply"]');

  function syncCanvas() {
    syncCanvasResolution(canvas, ctx, W, H, { minScale: 1 });
  }
  syncCanvas();

  let step = 0;
  let products = [];
  let completedMethods = [];
  let feedback = { kind: 'info', title: '', text: '' };
  let activeAnim = null;
  let rafId = null;
  let disposed = false;
  const startTime = performance.now();
  const methodLabelMap = Object.fromEntries(methods);

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function renderFrame(now) {
    rafId = null;
    if (disposed || !ctx) return;

    const material = materials[mixture.value];
    const remaining = step ? material.steps[step - 1].remaining : material.layers;
    const complete = step === material.steps.length;
    const reduced = isReducedMotion();
    const t = reduced || complete ? 1.2 : (now - startTime) / 1000;

    drawApparatus(ctx, method.value, remaining, t, activeAnim, complete, products);

    if (!complete && !reduced && !document.hidden) {
      rafId = requestAnimationFrame(renderFrame);
    }
  }

  function startLoop() {
    stopLoop();
    renderFrame(performance.now());
  }

  function render() {
    const material = materials[mixture.value];
    const totalSteps = material.steps.length;
    const complete = step === totalSteps;
    const stepBadge = complete
      ? `Concluída (${totalSteps}/${totalSteps})`
      : totalSteps > 1
        ? `Etapa ${step + 1} de ${totalSteps} (${totalSteps} técnicas necessárias)`
        : '1 técnica necessária';

    labelEl.textContent = material.label;
    badgeEl.textContent = stepBadge;
    badgeEl.className = `lab-badge${complete ? ' lab-badge--accent' : ''}`;

    stepperEl.innerHTML = material.steps.map((_, idx) => {
      const done = idx < step;
      const current = idx === step && !complete;
      const stateCls = done ? 'is-done' : current ? 'is-current' : '';
      const text = done
        ? `✓ Etapa ${idx + 1}: ${methodLabelMap[completedMethods[idx]]}`
        : current
          ? `Etapa ${idx + 1} (agora)`
          : `Etapa ${idx + 1}`;
      return `<span class="mix-step-pill ${stateCls}">${text}</span>`;
    }).join('');

    if (feedback.title) {
      feedbackEl.hidden = false;
      feedbackEl.className = `mix-feedback mix-feedback--${feedback.kind}`;
      feedbackEl.innerHTML = `<strong>${feedback.title}</strong><span>${feedback.text}</span>`;
    } else {
      feedbackEl.hidden = true;
      feedbackEl.textContent = '';
    }

    noteEl.textContent = step
      ? (complete
        ? 'Todos os componentes da mistura foram separados com sucesso.'
        : `Falta${totalSteps - step === 1 ? '' : 'm'} ${totalSteps - step} etapa${totalSteps - step === 1 ? '' : 's'} — veja o que ainda restou no recipiente à esquerda.`)
      : material.type;

    collectedEl.innerHTML = `
      <span class="collected-title">Frações já separadas (${products.length})</span>
      ${products.length
        ? `<div class="collected-grid">${products.map((item) =>
            `<div class="collected-chip"><span class="chip-swatch" style="background:${LAYER_COLORS[item.kind] || '#60a5fa'}"></span><span>${item.name}</span></div>`).join('')}</div>`
        : '<p class="lab-note">Nenhuma fração separada ainda. Escolha uma técnica ao lado e clique em "Aplicar técnica".</p>'}`;

    applyBtn.disabled = complete;
    result.textContent = feedback.text || (totalSteps > 1
      ? `Esta mistura precisa de ${totalSteps} técnicas em sequência. Observe o recipiente atual, escolha a técnica para a etapa 1 e clique em "Aplicar técnica".`
      : 'Observe o aspecto da mistura, escolha a técnica adequada e clique em "Aplicar técnica".');
    startLoop();
  }

  function reset() {
    step = 0;
    products = [];
    completedMethods = [];
    feedback = { kind: 'info', title: '', text: '' };
    activeAnim = null;
    method.selectedIndex = 0;
    render();
  }

  form.oninput = (event) => {
    if (event.target === mixture) {
      reset();
    } else {
      activeAnim = null;
      startLoop();
    }
  };

  form.onclick = (event) => {
    const btn = event.target.closest('[data-action="apply"]');
    if (!btn) return;
    const material = materials[mixture.value];
    const currentStep = material.steps[step];
    if (!currentStep) return;

    if (method.value !== currentStep.expected) {
      activeAnim = null;
      feedback = {
        kind: 'error',
        title: `✗ Não funcionou com ${methodLabelMap[method.value]}`,
        text: `Dica para a etapa ${step + 1}: ${material.hints[step]}`,
      };
      render();
      return;
    }

    activeAnim = currentStep.expected;
    completedMethods.push(currentStep.expected);
    step += 1;
    products.push(...currentStep.collected);
    const totalSteps = material.steps.length;
    if (step === totalSteps) {
      feedback = {
        kind: 'done',
        title: '✓ Mistura 100% separada!',
        text: currentStep.message,
      };
    } else {
      const remainingSteps = totalSteps - step;
      feedback = {
        kind: 'success',
        title: `✓ Deu certo! Etapa ${step} de ${totalSteps} concluída (${methodLabelMap[currentStep.expected]})`,
        text: `${currentStep.message} Agora escolha a próxima técnica (falta${remainingSteps === 1 ? '' : 'm'} ${remainingSteps}).`,
      };
    }
    render();
  };

  form.onreset = (event) => {
    event.preventDefault();
    reset();
  };

  example.onclick = () => {
    mixture.value = 'saltySand';
    reset();
  };

  const onVisibilityChange = () => {
    if (document.hidden) stopLoop();
    else startLoop();
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  const canvasRo = createSafeResizeObserver(canvas, () => {
    if (canvas.clientWidth > 0) {
      syncCanvas();
      startLoop();
    }
  });

  const stopTheme = onThemeChange(() => startLoop());
  const stopPerf = onPerfChange(() => {
    syncCanvas();
    startLoop();
  });

  render();
  return () => {
    disposed = true;
    stopLoop();
    document.removeEventListener('visibilitychange', onVisibilityChange);
    canvasRo.disconnect();
    stopTheme();
    stopPerf();
  };
}
