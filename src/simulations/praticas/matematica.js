import { isDarkTheme, onThemeChange } from '../../shared/ui/theme.js';
import { createSafeResizeObserver, drawWrappedCenterText } from '../../shared/ui/canvasDpr.js';
import { getQualityProfile, isReducedMotion, onPerfChange } from '../../shared/ui/performanceTier.js';
import { bind, clamp, fieldWrap, fmt, percent, range, resetButton, select, setSlider } from './ui.js';

function gcd(a, b) {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    [x, y] = [y, x % y];
  }
  return x || 1;
}

function fractionBar(numerator, denominator, label, barId, interactive, groupSize = 1) {
  const pct = percent(numerator / denominator);
  const dec = fmt(numerator / denominator);
  const which = barId === 1 ? 'primeira' : 'segunda';
  const groupLabel = `${which === 'primeira' ? 'Primeira' : 'Segunda'} barra de fração, ${numerator} de ${denominator} partes selecionadas`;
  return `<div class="fraction-item">
    <div class="lab-caption">
      <span>${label}</span>
      <strong>${numerator}/${denominator} · ${dec} (${pct})</strong>
    </div>
    <div class="fraction-bar${interactive ? ' is-interactive' : ''}" style="--segments:${denominator}" data-bar="${barId}" role="${interactive ? 'group' : 'img'}" aria-label="${groupLabel}">
      ${Array.from({ length: denominator }, (_, index) => {
        const filled = index < numerator;
        const isGroupEdge = groupSize > 1 && index > 0 && index % groupSize === 0;
        const cls = [filled ? 'filled' : '', isGroupEdge ? 'group-edge' : ''].filter(Boolean).join(' ');
        if (interactive) {
          return `<button type="button" class="fraction-cell ${cls}" data-bar="${barId}" data-seg="${index + 1}" aria-pressed="${filled}" aria-label="Parte ${index + 1} de ${denominator} da ${which} barra"></button>`;
        }
        return `<span class="fraction-cell ${cls}" aria-hidden="true"></span>`;
      }).join('')}
    </div>
  </div>`;
}

function radialSlicePath(cx, cy, r, startAng, endAng) {
  const x1 = cx + Math.cos(startAng) * r;
  const y1 = cy + Math.sin(startAng) * r;
  const x2 = cx + Math.cos(endAng) * r;
  const y2 = cy + Math.sin(endAng) * r;
  const largeArc = endAng - startAng > Math.PI ? 1 : 0;
  return `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
}

function foodFractionVisual(numerator, denominator, label, barId, interactive, foodStyle) {
  const pct = percent(numerator / denominator);
  const dec = fmt(numerator / denominator);
  const which = barId === 1 ? 'primeira' : 'segunda';

  if (foodStyle === 'chocolate') {
    const groupLabel = `${which === 'primeira' ? 'Primeira' : 'Segunda'} barra de chocolate, ${numerator} de ${denominator} quadradinhos selecionados`;
    return `<div class="fraction-item food-card">
      <div class="lab-caption">
        <span>${label}</span>
        <strong>${numerator}/${denominator} · ${dec} (${pct})</strong>
      </div>
      <div class="choc-bar${interactive ? ' is-interactive' : ''}" style="--segments:${denominator}" data-bar="${barId}" role="${interactive ? 'group' : 'img'}" aria-label="${groupLabel}">
        ${Array.from({ length: denominator }, (_, index) => {
          const filled = index < numerator;
          const cls = `choc-piece${filled ? ' filled' : ''}`;
          if (interactive) {
            return `<button type="button" class="${cls}" data-bar="${barId}" data-seg="${index + 1}" aria-pressed="${filled}" aria-label="Quadradinho ${index + 1} de ${denominator} da ${which} barra de chocolate"><span></span></button>`;
          }
          return `<span class="${cls}" aria-hidden="true"><span></span></span>`;
        }).join('')}
      </div>
    </div>`;
  }

  // Pizza ou Laranja (SVG circular interativo com fatias / gomos)
  const isPizza = foodStyle === 'pizza';
  const cx = 84;
  const cy = 84;
  const outerR = 72;
  const innerR = isPizza ? 62 : 63;

  const slices = Array.from({ length: denominator }, (_, i) => {
    const a0 = -Math.PI / 2 + (i * Math.PI * 2) / denominator;
    const a1 = -Math.PI / 2 + ((i + 1) * Math.PI * 2) / denominator;
    const mid = (a0 + a1) / 2;
    const filled = i < numerator;
    const crustD = radialSlicePath(cx, cy, outerR, a0, a1);
    const bodyD = radialSlicePath(cx, cy, innerR, a0, a1);
    const pepX = cx + Math.cos(mid) * 35;
    const pepY = cy + Math.sin(mid) * 35;
    const pep2X = cx + Math.cos(mid + 0.14) * 48;
    const pep2Y = cy + Math.sin(mid + 0.14) * 48;
    const seedX = cx + Math.cos(mid) * 24;
    const seedY = cy + Math.sin(mid) * 24;

    const innerDetails = isPizza
      ? `<path d="${crustD}" fill="${filled ? '#d97706' : 'rgba(148,163,184,0.18)'}" />
         <path d="${bodyD}" fill="${filled ? '#facc15' : 'rgba(148,163,184,0.08)'}" stroke="${filled ? '#b45309' : 'rgba(148,163,184,0.35)'}" stroke-width="1.4" />
         ${filled ? `<circle cx="${pepX.toFixed(1)}" cy="${pepY.toFixed(1)}" r="${denominator > 9 ? 4.2 : 6}" fill="#dc2626" />` : ''}
         ${filled && denominator <= 8 ? `<circle cx="${pep2X.toFixed(1)}" cy="${pep2Y.toFixed(1)}" r="4.5" fill="#dc2626" />` : ''}`
      : `<path d="${crustD}" fill="${filled ? '#f97316' : 'rgba(148,163,184,0.18)'}" />
         <path d="${bodyD}" fill="${filled ? '#fdba74' : 'rgba(148,163,184,0.08)'}" stroke="${filled ? '#fff7ed' : 'rgba(148,163,184,0.35)'}" stroke-width="2.2" />
         ${filled ? `<path d="${radialSlicePath(cx, cy, innerR - 5, a0 + 0.04, a1 - 0.04)}" fill="#fb923c" />` : ''}
         ${filled ? `<ellipse cx="${seedX.toFixed(1)}" cy="${seedY.toFixed(1)}" rx="2.8" ry="1.6" fill="#fef3c7" transform="rotate(${((mid * 180) / Math.PI).toFixed(1)} ${seedX.toFixed(1)} ${seedY.toFixed(1)})" />` : ''}`;

    const partName = isPizza ? 'Fatia' : 'Gomo';
    const itemName = isPizza ? 'pizza' : 'laranja';
    return `<g class="food-slice${filled ? ' is-filled' : ''}${interactive ? ' is-interactive' : ''}" ${interactive ? `data-food-bar="${barId}" data-food-seg="${i + 1}" role="button" tabindex="0" aria-pressed="${filled}" aria-label="${partName} ${i + 1} de ${denominator} da ${which} ${itemName}"` : ''}>
      ${innerDetails}
    </g>`;
  }).join('');

  return `<div class="fraction-item food-card">
    <div class="lab-caption">
      <span>${label}</span>
      <strong>${numerator}/${denominator} · ${dec} (${pct})</strong>
    </div>
    <svg class="food-svg" viewBox="0 0 168 168" role="${interactive ? 'group' : 'img'}" aria-label="${isPizza ? 'Pizza' : 'Laranja'} dividida em ${denominator} partes com ${numerator} selecionadas">
      <circle cx="${cx}" cy="${cy}" r="${outerR + 4}" fill="none" stroke="rgba(148,163,184,0.22)" stroke-dasharray="4 4" aria-hidden="true" />
      ${slices}
      <circle cx="${cx}" cy="${cy}" r="${isPizza ? 3 : 6}" fill="${isPizza ? '#b45309' : '#fff7ed'}" aria-hidden="true" />
    </svg>
  </div>`;
}

function fractions({ form, visual, result, example }) {
  form.innerHTML = [
    select('visualStyle', 'Representação visual', [
      ['bar', 'Barras geométricas'],
      ['pizza', 'Pizza (fatias)'],
      ['chocolate', 'Barra de chocolate'],
      ['orange', 'Laranja (gomos)'],
    ]),
    select('mode', 'Modo', [['equivalent', 'Gerar equivalentes'], ['compare', 'Comparar duas frações']]),
    range('den', 'Partes do primeiro inteiro', 2, 12, 3),
    range('num', 'Partes escolhidas no primeiro', 0, 3, 2),
    range('factor', 'Multiplicar por (k)', 1, 4, 2),
    range('otherDen', 'Partes do segundo inteiro', 2, 12, 8),
    range('otherNum', 'Partes escolhidas no segundo', 0, 8, 5),
    resetButton,
  ].join('');

  const { visualStyle, mode, den, num, factor, otherDen, otherNum } = form.elements;

  function getFocusSelector() {
    const active = document.activeElement;
    if (!active || !visual.contains(active)) return null;
    if (active.dataset.foodBar && active.dataset.foodSeg) {
      return `[data-food-bar="${active.dataset.foodBar}"][data-food-seg="${active.dataset.foodSeg}"]`;
    }
    if (active.dataset.bar && active.dataset.seg) {
      return `button[data-bar="${active.dataset.bar}"][data-seg="${active.dataset.seg}"]`;
    }
    return null;
  }

  function update(restoreSelector = null) {
    const focusSelector = restoreSelector || getFocusSelector();
    const automatic = mode.value === 'equivalent';
    const style = visualStyle.value;
    fieldWrap(factor).hidden = !automatic;
    fieldWrap(otherDen).hidden = automatic;
    fieldWrap(otherNum).hidden = automatic;

    num.max = den.value;
    otherNum.max = otherDen.value;
    for (const input of [den, num, factor, otherDen, otherNum]) setSlider(input);

    const a = Number(num.value);
    const b = Number(den.value);
    const k = Number(factor.value);
    const c = automatic ? a * k : Number(otherNum.value);
    const d = automatic ? b * k : Number(otherDen.value);
    const left = a * d;
    const right = c * b;
    const symbol = left === right ? '=' : left < right ? '<' : '>';
    const posA = (a / b) * 100;
    const posB = (c / d) * 100;
    const g = gcd(a, b);
    const irred = a === 0 ? '0' : `${a / g}/${b / g}`;

    const firstLabel = style === 'bar' ? 'Primeira fração (clique para pintar)' : 'Primeira fração (clique nas partes)';
    const secondLabel = automatic ? `Fração equivalente (×${k})` : 'Segunda fração (clique nas partes)';

    const mainVisual = style === 'bar'
      ? `<div class="fraction-bars-wrap">
          <div class="fraction-guide" style="--pos:${posA}%" aria-hidden="true"></div>
          ${fractionBar(a, b, firstLabel, 1, true, 1)}
          ${fractionBar(c, d, secondLabel, 2, !automatic, automatic ? k : 1)}
        </div>`
      : `<div class="food-grid${style === 'chocolate' ? ' food-grid--stack' : ''}">
          ${foodFractionVisual(a, b, firstLabel, 1, true, style)}
          ${foodFractionVisual(c, d, secondLabel, 2, !automatic, style)}
        </div>`;

    visual.innerHTML = `<div class="fraction-board">
      ${mainVisual}

      <div class="number-line" aria-label="Reta numérica de 0 a 1">
        <div class="number-line__track">
          <span class="number-line__tick" style="left:0%"><i>0</i></span>
          <span class="number-line__tick" style="left:25%"><i>¼</i></span>
          <span class="number-line__tick" style="left:50%"><i>½</i></span>
          <span class="number-line__tick" style="left:75%"><i>¾</i></span>
          <span class="number-line__tick" style="left:100%"><i>1</i></span>
          <span class="nl-marker nl-marker--a" style="left:${posA}%"><em>${a}/${b}</em></span>
          <span class="nl-marker nl-marker--b" style="left:${posB}%"><em>${c}/${d}</em></span>
        </div>
      </div>

      <div class="fraction-summary">
        <strong class="lab-callout">${a}/${b} ${symbol === '<' ? '&lt;' : symbol === '>' ? '&gt;' : '='} ${c}/${d}</strong>
        <span class="lab-badge">Forma irredutível: ${irred}</span>
      </div>
      <p>${automatic
        ? `Cada uma das ${b} partes originais foi subdividida em ${k} ${k === 1 ? 'parte igual' : 'partes iguais'}. A quantidade do inteiro e a posição na reta permanecem idênticas.`
        : `Produtos cruzados: ${a} × ${d} = ${left} e ${c} × ${b} = ${right}.`}</p>
    </div>`;

    result.textContent = left === right
      ? `Equivalentes! ${a}/${b} e ${c}/${d} representam exatamente a mesma quantidade do inteiro (${percent(a / b)}).`
      : `A ${left < right ? 'segunda' : 'primeira'} fração é maior (diferença de ${percent(Math.abs(a / b - c / d))} do inteiro).`;

    if (focusSelector) {
      visual.querySelector(focusSelector)?.focus({ preventScroll: true });
    }
  }

  function selectSegment(bar, seg, selector) {
    const targetInput = bar === 1 ? num : otherNum;
    const current = Number(targetInput.value);
    targetInput.value = String(seg === current ? seg - 1 : seg);
    update(selector);
  }

  visual.onclick = (event) => {
    const cell = event.target.closest('button.fraction-cell, button.choc-piece');
    if (cell) {
      const bar = Number(cell.dataset.bar);
      const seg = Number(cell.dataset.seg);
      selectSegment(bar, seg, `button[data-bar="${bar}"][data-seg="${seg}"]`);
      return;
    }
    const slice = event.target.closest('[data-food-bar][data-food-seg]');
    if (slice) {
      const bar = Number(slice.dataset.foodBar);
      const seg = Number(slice.dataset.foodSeg);
      selectSegment(bar, seg, `[data-food-bar="${bar}"][data-food-seg="${seg}"]`);
    }
  };

  visual.onkeydown = (event) => {
    if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar') return;
    const slice = event.target.closest('[data-food-bar][data-food-seg]');
    if (!slice) return;
    event.preventDefault();
    const bar = Number(slice.dataset.foodBar);
    const seg = Number(slice.dataset.foodSeg);
    selectSegment(bar, seg, `[data-food-bar="${bar}"][data-food-seg="${seg}"]`);
  };

  bind(form, () => update());
  const reset = form.onreset;
  form.onreset = (event) => {
    num.max = den.defaultValue;
    otherNum.max = otherDen.defaultValue;
    reset(event);
  };
  example.onclick = () => {
    mode.value = 'compare';
    den.value = 3;
    num.max = 3;
    num.value = 2;
    otherDen.value = 8;
    otherNum.max = 8;
    otherNum.value = 5;
    update();
  };
  update();
}

function rectangle(width, height, maxSide, variant, name) {
  const isSquare = width === height;
  return `<figure class="rectangle-figure">
    <figcaption>
      <div class="rect-title-row">
        <strong>${name}</strong>
        ${isSquare ? '<span class="lab-badge lab-badge--accent">Quadrado</span>' : ''}
      </div>
      <span>${width} u × ${height} u</span>
    </figcaption>
    <div class="rectangle-space" style="--max-side:${maxSide}">
      <div class="rectangle-labeled" style="--w:${width};--h:${height}">
        <span class="rect-dim rect-dim--top">${width} u</span>
        <span class="rect-dim rect-dim--left">${height} u</span>
        <div class="rectangle ${variant}" aria-hidden="true"></div>
      </div>
    </div>
    <dl>
      <div><dt>Área (interior)</dt><dd>${width * height} u²</dd></div>
      <div><dt>Perímetro (contorno)</dt><dd>${2 * (width + height)} u</dd></div>
    </dl>
  </figure>`;
}

function area({ form, visual, result, example }) {
  form.innerHTML = [
    select('mode', 'Manter fixo', [['perimeter', 'Perímetro'], ['area', 'Área']]),
    select('target', 'Medida fixa', []),
    range('widthA', 'Largura do retângulo A', 1, 1, 1),
    range('widthB', 'Largura do retângulo B', 1, 1, 1),
    resetButton,
  ].join('');
  const { mode, target, widthA, widthB } = form.elements;
  let previousMode;

  function update(event) {
    const perimeterMode = mode.value === 'perimeter';
    const changedMode = previousMode !== mode.value;
    if (changedMode) {
      previousMode = mode.value;
      const targets = perimeterMode ? [16, 20, 24, 30] : [12, 16, 24, 36];
      target.replaceChildren(...targets.map((value) =>
        new Option(`${value} ${perimeterMode ? 'u' : 'u²'}`, value)));
    }

    const fixed = Number(target.value);
    const widths = perimeterMode
      ? Array.from({ length: Math.floor(fixed / 4) }, (_, i) => i + 1)
      : Array.from({ length: Math.floor(Math.sqrt(fixed)) }, (_, i) => i + 1).filter((w) => fixed % w === 0);

    const dimensions = [widthA, widthB].map((slider, i) => {
      slider.max = widths.length;
      const index = changedMode || event?.target === target
        ? (i === 0 ? 0 : widths.length - 1)
        : clamp(Number(slider.value) - 1, 0, widths.length - 1);
      slider.value = index + 1;
      const w = widths[index];
      const out = fieldWrap(slider)?.querySelector('output');
      if (out) out.value = `${w} u`;
      slider.setAttribute('aria-valuetext', `${w} unidades`);
      return [w, perimeterMode ? fixed / 2 - w : fixed / w];
    });

    const longestSide = Math.max(...dimensions.flat());
    const [valA, valB] = dimensions.map(([w, h]) => (perimeterMode ? w * h : 2 * (w + h)));
    const maxVal = Math.max(valA, valB, 1);
    const unit = perimeterMode ? 'u²' : 'u';
    const metricLabel = perimeterMode ? 'Comparação das áreas' : 'Comparação dos perímetros';

    visual.innerHTML = `<div class="rectangle-board">
      ${rectangle(...dimensions[0], longestSide, 'blue', 'Retângulo A')}
      ${rectangle(...dimensions[1], longestSide, 'green', 'Retângulo B')}
    </div>
    <div class="area-compare">
      <div class="lab-caption"><span>${metricLabel} (mesma escala)</span><span>1 quadradinho = 1 u²</span></div>
      <div class="compare-bars">
        <div class="compare-row">
          <span>A</span>
          <div class="compare-track"><span class="compare-fill compare-fill--blue" style="width:${(valA / maxVal) * 100}%"></span></div>
          <strong>${valA} ${unit}</strong>
        </div>
        <div class="compare-row">
          <span>B</span>
          <div class="compare-track"><span class="compare-fill compare-fill--green" style="width:${(valB / maxVal) * 100}%"></span></div>
          <strong>${valB} ${unit}</strong>
        </div>
      </div>
    </div>`;

    const diff = Math.abs(valA - valB);
    if (perimeterMode) {
      result.textContent = diff === 0
        ? `Mesmo perímetro (${fixed} u) e mesma área (${valA} u²). Quanto mais próximo de um quadrado, maior é a área.`
        : `Perímetro fixo de ${fixed} u. A área varia em ${diff} u² (${valA} u² contra ${valB} u²) — formas mais quadradas aproveitam melhor o mesmo contorno.`;
    } else {
      result.textContent = diff === 0
        ? `Mesma área (${fixed} u²) e mesmo perímetro (${valA} u).`
        : `Área fixa de ${fixed} u². O perímetro varia em ${diff} u (${valA} u contra ${valB} u) — o retângulo mais alongado precisa de mais contorno para cercar a mesma área.`;
    }
  }

  bind(form, update);
  function reset() {
    mode.value = 'perimeter';
    previousMode = undefined;
    update();
  }
  form.onreset = (event) => {
    event.preventDefault();
    reset();
  };
  example.onclick = () => {
    mode.value = 'perimeter';
    previousMode = undefined;
    update();
    target.value = '16';
    widthA.value = '1';
    widthB.value = '4';
    update();
  };
  update();
}

const FAIR_WEIGHTS = [1, 1, 1, 1, 1, 1];
const LOADED_WEIGHTS = [1, 1, 1, 1, 1, 5];
const DIE_PIPS = [
  [4],
  [0, 8],
  [0, 4, 8],
  [0, 2, 6, 8],
  [0, 2, 4, 6, 8],
  [0, 2, 3, 5, 6, 8],
];

function drawConvergenceBase(ctx, width, height, dpr, dark, checkpoints, faceIndex, theory, latest) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const bg = dark ? '#1c1d22' : '#f8fafc';
  const grid = dark ? 'rgba(255,255,255,0.08)' : '#e2e8f0';
  const ink = dark ? '#a1a1aa' : '#64748b';
  const blueLine = dark ? '#5aa9ff' : '#0067ce';
  const blueGlow = dark ? 'rgba(90, 169, 255, 0.35)' : 'rgba(0, 103, 206, 0.26)';
  const theoryLine = dark ? '#fb923c' : '#c25e00';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const padL = 38;
  const padR = 14;
  const padT = 14;
  const padB = 22;
  const plotW = Math.max(10, width - padL - padR);
  const plotH = height - padT - padB;

  const maxY = Math.min(1, Math.max(0.6, theory * 1.65));
  const yOf = (val) => padT + plotH * (1 - clamp(val, 0, maxY) / maxY);

  // Grade horizontal
  ctx.strokeStyle = grid;
  ctx.lineWidth = 1;
  ctx.font = '500 10px -apple-system, BlinkMacSystemFont, Inter Variable, system-ui, sans-serif';
  ctx.fillStyle = ink;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';

  const ticks = [0, maxY / 2, maxY];
  for (const val of ticks) {
    const py = yOf(val);
    ctx.beginPath();
    ctx.moveTo(padL, py);
    ctx.lineTo(padL + plotW, py);
    ctx.stroke();
    ctx.fillText(`${Math.round(val * 100)}%`, padL - 6, py);
  }

  // Linha teórica
  const ty = yOf(theory);
  ctx.strokeStyle = theoryLine;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(padL, ty);
  ctx.lineTo(padL + plotW, ty);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = theoryLine;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText(`Teórica ${percent(theory)}`, padL + plotW, Math.max(padT + 10, ty - 3));

  const len = checkpoints.length;
  if (len === 0 && (!latest || latest.n === 0)) {
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    drawWrappedCenterText(
      ctx,
      'Lance o dado para acompanhar a convergência da frequência observada',
      padL + plotW / 2,
      padT + plotH * 0.36,
      Math.max(80, plotW - 12),
      14,
    );
    return { hasData: false, tipX: 0, tipY: 0, blueLine, blueGlow };
  }

  const lastCp = len > 0 ? checkpoints[len - 1] : null;
  const appendLatest = Boolean(latest && latest.n > 0 && (!lastCp || latest.n > lastCp.n));
  const endPoint = appendLatest ? latest : lastCp;
  const maxN = endPoint.n;
  const xOf = (n) => (maxN <= 1 ? padL + plotW / 2 : padL + ((n - 1) / (maxN - 1)) * plotW);

  ctx.strokeStyle = blueLine;
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let idx = 0; idx < len; idx += 1) {
    const cp = checkpoints[idx];
    const px = xOf(cp.n);
    const py = yOf(cp.counts[faceIndex] / cp.n);
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  if (appendLatest) {
    const px = xOf(latest.n);
    const py = yOf(latest.counts[faceIndex] / latest.n);
    if (len === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Eixo X
  ctx.fillStyle = ink;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('1', padL, padT + plotH + 6);
  ctx.textAlign = 'right';
  ctx.fillText(`${fmt(maxN)} ${maxN === 1 ? 'lançamento' : 'lançamentos'}`, padL + plotW, padT + plotH + 6);

  return {
    hasData: true,
    tipX: xOf(endPoint.n),
    tipY: yOf(endPoint.counts[faceIndex] / endPoint.n),
    blueLine,
    blueGlow,
  };
}

function drawConvergenceChart(
  canvas,
  checkpoints,
  faceIndex,
  theory,
  latest = null,
  pulse = null,
  cache = null,
  dataVersion = 0,
) {
  if (!canvas) return;
  const width = canvas.clientWidth || 520;
  const height = canvas.clientHeight || 112;
  const dpr = Math.min(window.devicePixelRatio || 1, getQualityProfile().maxDpr);
  const targetW = Math.max(1, Math.round(width * dpr));
  const targetH = Math.max(1, Math.round(height * dpr));
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dark = isDarkTheme();
  const cacheKey = `${dataVersion}|${faceIndex}|${theory}|${dark ? 1 : 0}|${targetW}x${targetH}@${dpr}`;
  let meta;

  if (cache && cache.ctx) {
    if (cache.key !== cacheKey) {
      if (cache.canvas.width !== targetW || cache.canvas.height !== targetH) {
        cache.canvas.width = targetW;
        cache.canvas.height = targetH;
      }
      cache.meta = drawConvergenceBase(
        cache.ctx,
        width,
        height,
        dpr,
        dark,
        checkpoints,
        faceIndex,
        theory,
        latest,
      );
      cache.key = cacheKey;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(cache.canvas, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    meta = cache.meta;
  } else {
    meta = drawConvergenceBase(ctx, width, height, dpr, dark, checkpoints, faceIndex, theory, latest);
  }

  if (!meta || !meta.hasData) return;

  if (pulse && pulse.alpha > 0.01) {
    const ringProgress = pulse.phase % 1;
    ctx.save();
    ctx.globalAlpha = pulse.alpha * (1 - ringProgress) * 0.85;
    ctx.fillStyle = meta.blueGlow;
    ctx.beginPath();
    ctx.arc(meta.tipX, meta.tipY, 4.2 + ringProgress * 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.fillStyle = meta.blueLine;
  ctx.beginPath();
  ctx.arc(meta.tipX, meta.tipY, 3.8, 0, Math.PI * 2);
  ctx.fill();
}

function probability({ form, visual, result, example }) {
  form.innerHTML = `${select('dice', 'Tipo de dado', [['fair', 'Equilibrado (1/6 cada)'], ['loaded', 'Viciado a favor do 6 (50%)']])}
    ${select('eventFace', 'Evento a acompanhar', Array.from({ length: 6 }, (_, i) => [i + 1, `Sair face ${i + 1}`]))}
    ${select('autoSpeed', 'Velocidade automática', [
      ['4', 'Lenta (4 lanç./s)'],
      ['20', 'Normal (20 lanç./s)'],
      ['60', 'Rápida (60 lanç./s)'],
      ['240', 'Turbo (240 lanç./s)'],
    ])}
    <div class="lab-actions prob-auto-actions">
      <button type="button" class="lab-btn-primary" data-auto="toggle">Lançar automático</button>
      <button type="reset">Zerar</button>
    </div>
    <div class="lab-actions">
      <button type="button" data-roll="1">+1</button>
      <button type="button" data-roll="20">+20</button>
      <button type="button" data-roll="200">+200</button>
      <button type="button" data-roll="1000">+1.000</button>
    </div>`;

  const { dice, eventFace, autoSpeed } = form.elements;
  autoSpeed.value = '20';
  const autoBtn = form.querySelector('[data-auto="toggle"]');

  // Estrutura persistente para permitir animações suaves a 60 fps sem recriar o DOM
  visual.innerHTML = `<div class="dice-summary">
    <div class="dice-stage">
      <div class="dice-shadow" data-die-shadow aria-hidden="true"></div>
      <div class="lab-die is-empty" data-die role="img" aria-label="Nenhum lançamento">
        <span class="dice-question" aria-hidden="true">?</span>
        ${Array.from({ length: 9 }, (_, i) => `<span class="die-cell" data-pip="${i}" aria-hidden="true"></span>`).join('')}
      </div>
    </div>
    <div class="dice-summary-info">
      <div class="dice-summary-head">
        <strong data-total>0 lançamentos</strong>
        <span class="lab-badge lab-badge--accent" data-auto-badge hidden>Automático</span>
      </div>
      <p data-subtitle>Lance o dado para começar o experimento.</p>
    </div>
  </div>

  <div class="convergence-box">
    <div class="lab-caption">
      <span data-conv-title>Convergência da face 1 (Lei dos Grandes Números)</span>
      <span data-conv-metric>Teórica: 16,67%</span>
    </div>
    <canvas id="convergence-canvas" height="112" aria-label="Gráfico de convergência da frequência observada"></canvas>
  </div>

  <p class="chart-legend"><span>Barra azul: observada</span><span>Traço laranja: teórica</span></p>
  <table class="lab-table probability-table">
    <thead><tr><th scope="col">Face</th><th scope="col">Ocorrências</th><th scope="col">Observada</th><th scope="col">Teórica</th></tr></thead>
    <tbody>${Array.from({ length: 6 }, (_, i) => `<tr class="prob-pick" data-pick-face="${i + 1}">
      <th scope="row">${i + 1}</th>
      <td data-count>0</td>
      <td data-obs>—</td>
      <td data-theory>16,67%</td>
    </tr>
    <tr class="chart-row" aria-hidden="true">
      <td colspan="4"><div class="prob-meter"><div class="prob-track"><span data-bar></span></div><i data-marker></i></div></td>
    </tr>`).join('')}</tbody>
  </table>`;

  const dieEl = visual.querySelector('[data-die]');
  const dieShadowEl = visual.querySelector('[data-die-shadow]');
  const pipEls = Array.from(dieEl.querySelectorAll('[data-pip]'));
  const totalEl = visual.querySelector('[data-total]');
  const autoBadgeEl = visual.querySelector('[data-auto-badge]');
  const subtitleEl = visual.querySelector('[data-subtitle]');
  const convTitleEl = visual.querySelector('[data-conv-title]');
  const convMetricEl = visual.querySelector('[data-conv-metric]');
  const canvas = visual.querySelector('#convergence-canvas');
  const offscreenCanvas = document.createElement('canvas');
  const chartCache = {
    canvas: offscreenCanvas,
    ctx: offscreenCanvas.getContext('2d'),
    key: '',
    meta: null,
  };
  let chartDataVersion = 0;
  const rowRefs = Array.from(visual.querySelectorAll('tr[data-pick-face]')).map((tr) => {
    const chartRow = tr.nextElementSibling;
    return {
      tr,
      count: tr.querySelector('[data-count]'),
      obs: tr.querySelector('[data-obs]'),
      theory: tr.querySelector('[data-theory]'),
      bar: chartRow.querySelector('[data-bar]'),
      marker: chartRow.querySelector('[data-marker]'),
    };
  });

  let counts = Array(6).fill(0);
  let displayedFreqs = Array(6).fill(0);
  let total = 0;
  let lastFace = null;
  let renderedFace = null;
  let weights = FAIR_WEIGHTS;
  // Guarda checkpoints { n, counts: [...] } espaçados uniformemente por n para preservar todo o histórico
  let checkpoints = [];
  let checkpointMinGap = 1;

  // Estado do lançamento automático e da animação a 60 fps
  let autoRunning = false;
  let autoAccum = 0;
  let burstRemaining = 0;
  let burstRate = 0;
  let burstAccum = 0;

  let rafId = null;
  let lastNow = null;
  let lastStatusUpdate = 0;
  let spinPhase = 0;
  let continuousBlend = 0;
  let hop = { active: false, t: 0, duration: 0.24, dir: 1 };
  let pulsePhase = 0;
  let pulseAlpha = 0;
  let dataDirty = true;
  let chartDirty = true;

  function recordCheckpoint() {
    checkpoints.push({ n: total, counts: [...counts] });
    if (checkpoints.length > 260) {
      // Preserva cobertura uniforme em todo o eixo X dobrando o passo mínimo de amostragem
      checkpointMinGap *= 2;
      const sampled = [];
      for (let i = 0; i < checkpoints.length; i += 2) {
        sampled.push(checkpoints[i]);
      }
      checkpoints = sampled;
    }
  }

  function updateAutoControls() {
    const rate = Number(autoSpeed.value) || 20;
    autoBtn.textContent = autoRunning ? 'Pausar automático' : 'Lançar automático';
    autoBtn.classList.toggle('is-running', autoRunning);
    autoBadgeEl.hidden = !autoRunning;
    if (autoRunning) {
      autoBadgeEl.textContent = `Automático · ${fmt(rate)}/s`;
    }
  }

  function syncDieFace() {
    if (renderedFace === lastFace) return;
    renderedFace = lastFace;
    if (lastFace === null) {
      dieEl.classList.add('is-empty');
      dieEl.setAttribute('aria-label', 'Nenhum lançamento');
      for (let i = 0; i < 9; i += 1) pipEls[i].classList.remove('pip');
      return;
    }
    dieEl.classList.remove('is-empty');
    dieEl.setAttribute('aria-label', `Face ${lastFace} do dado`);
    const activePips = DIE_PIPS[lastFace - 1];
    for (let i = 0; i < 9; i += 1) {
      pipEls[i].classList.toggle('pip', activePips.includes(i));
    }
  }

  function syncSelectionAndTheory() {
    const sumWeights = weights.reduce((sum, w) => sum + w, 0);
    const selected = Number(eventFace.value);
    convTitleEl.textContent = `Convergência da face ${selected} (Lei dos Grandes Números)`;
    for (let i = 0; i < 6; i += 1) {
      const ref = rowRefs[i];
      const theory = weights[i] / sumWeights;
      ref.tr.classList.toggle('selected', selected === i + 1);
      ref.theory.textContent = percent(theory);
      ref.marker.style.left = `min(${100 * theory}%, calc(100% - 2px))`;
    }
  }

  function syncStatusText(now = performance.now()) {
    const sumWeights = weights.reduce((sum, w) => sum + w, 0);
    const selected = Number(eventFace.value);
    const selectedIdx = selected - 1;
    const expected = weights[selectedIdx] / sumWeights;
    const observed = total ? counts[selectedIdx] / total : 0;
    lastStatusUpdate = now;
    result.textContent = total
      ? `Face ${selected}: ${fmt(counts[selectedIdx])} de ${fmt(total)} (${percent(observed)}). Teórica: ${percent(expected)}. Diferença atual: ${fmt(Math.abs(observed - expected) * 100)} pontos percentuais.`
      : `A probabilidade teórica de sair face ${selected} é ${percent(expected)}.`;
  }

  function syncRollCounts(now = performance.now(), forceStatus = false) {
    const sumWeights = weights.reduce((sum, w) => sum + w, 0);
    const selected = Number(eventFace.value);
    const selectedIdx = selected - 1;
    const expected = weights[selectedIdx] / sumWeights;
    const observed = total ? counts[selectedIdx] / total : 0;

    syncDieFace();
    totalEl.textContent = `${fmt(total)} ${total === 1 ? 'lançamento' : 'lançamentos'}`;
    subtitleEl.textContent = lastFace
      ? `Última face: ${lastFace} · Clique em qualquer linha da tabela para acompanhar outra face.`
      : 'Lance o dado para começar o experimento.';

    convMetricEl.textContent = total ? `Observada: ${percent(observed)}` : `Teórica: ${percent(expected)}`;

    for (let i = 0; i < 6; i += 1) {
      const ref = rowRefs[i];
      const actual = total ? counts[i] / total : 0;
      ref.count.textContent = fmt(counts[i]);
      ref.obs.textContent = total ? percent(actual) : '—';
    }

    const rapidRolling = autoRunning || burstRemaining > 0;
    if (forceStatus || !rapidRolling || now - lastStatusUpdate >= 2000) {
      syncStatusText(now);
    }
  }

  function renderChart() {
    const sumWeights = weights.reduce((sum, w) => sum + w, 0);
    const selectedIdx = Number(eventFace.value) - 1;
    const expected = weights[selectedIdx] / sumWeights;
    drawConvergenceChart(
      canvas,
      checkpoints,
      selectedIdx,
      expected,
      total > 0 ? { n: total, counts } : null,
      isReducedMotion() ? null : { phase: pulsePhase, alpha: pulseAlpha },
      chartCache,
      chartDataVersion,
    );
  }

  function executeRolls(amount) {
    if (amount <= 0) return;
    const totalWeight = weights.reduce((sum, w) => sum + w, 0);
    for (let i = 1; i <= amount; i += 1) {
      let pick = Math.random() * totalWeight;
      let face = 5;
      for (let f = 0; f < 6; f += 1) {
        pick -= weights[f];
        if (pick < 0) {
          face = f;
          break;
        }
      }
      counts[face] += 1;
      lastFace = face + 1;
      total += 1;
      if (checkpoints.length === 0 || total - checkpoints[checkpoints.length - 1].n >= checkpointMinGap) {
        recordCheckpoint();
      }
    }
    chartDataVersion += 1;
    dataDirty = true;
    chartDirty = true;
  }

  function triggerHop(duration = 0.24) {
    if (isReducedMotion()) return;
    hop.active = true;
    hop.t = 0;
    hop.duration = duration;
    hop.dir = hop.dir === 1 ? -1 : 1;
  }

  function resetDieTransform() {
    dieEl.style.transform = '';
    dieShadowEl.style.transform = '';
    dieShadowEl.style.opacity = '';
  }

  function ensureLoop() {
    if (rafId !== null || document.hidden) return;
    lastNow = null;
    rafId = requestAnimationFrame(tick);
  }

  function tick(now) {
    rafId = null;
    if (document.hidden) {
      lastNow = null;
      return;
    }
    const rawDt = lastNow === null ? 1 / 60 : (now - lastNow) / 1000;
    const animDt = clamp(rawDt, 0, 0.05);
    const rollDt = clamp(rawDt, 0, 0.25);
    lastNow = now;

    const reduced = isReducedMotion();
    const rate = Number(autoSpeed.value) || 20;
    let burstJustFinished = false;

    // 1. Lançamento automático contínuo (mantém taxa nominal mesmo com quedas de fps)
    if (autoRunning) {
      autoAccum += rollDt * rate;
      const due = Math.floor(autoAccum);
      if (due > 0) {
        autoAccum -= due;
        executeRolls(due);
        if (rate < 10 && burstRemaining === 0) {
          triggerHop(Math.min(0.22, 0.85 / rate));
        }
      }
    }

    // 2. Rajadas animadas (+20, +200, +1000) distribuídas suavemente em 60 fps
    if (burstRemaining > 0) {
      burstAccum += rollDt * burstRate;
      const due = Math.min(burstRemaining, Math.floor(burstAccum));
      if (due > 0) {
        burstAccum -= due;
        burstRemaining -= due;
        executeRolls(due);
        if (burstRemaining === 0) {
          burstRate = 0;
          burstAccum = 0;
          burstJustFinished = true;
        }
      }
    }

    // 3. Atualiza textos, tabela e face do dado quando houver novos lançamentos
    if (dataDirty) {
      syncRollCounts(now, burstJustFinished);
      dataDirty = false;
    } else if (burstJustFinished) {
      syncStatusText(now);
    }

    // 4. Interpola as barras de frequência observada a 60 fps (via scaleX na GPU)
    let barsMoving = false;
    const barLerp = reduced ? 1 : 1 - Math.exp(-16 * animDt);
    for (let i = 0; i < 6; i += 1) {
      const target = total ? counts[i] / total : 0;
      const diff = target - displayedFreqs[i];
      if (Math.abs(diff) < 0.0002 || barLerp >= 1) {
        displayedFreqs[i] = target;
      } else {
        displayedFreqs[i] += diff * barLerp;
        barsMoving = true;
      }
      rowRefs[i].bar.style.transform = `scaleX(${displayedFreqs[i].toFixed(5)})`;
    }

    // 5. Física do dado a 60 fps (pulo discreto ou giro contínuo suave)
    let dieMoving = false;
    if (reduced) {
      continuousBlend = 0;
      hop.active = false;
      resetDieTransform();
    } else {
      const continuousActive = burstRemaining > 0 || (autoRunning && rate >= 10);
      if (continuousActive) {
        continuousBlend = Math.min(1, continuousBlend + animDt * 9);
        const angularSpeed = rate >= 60 || burstRemaining > 0 ? 22 : 16;
        spinPhase += animDt * angularSpeed;
      } else if (continuousBlend > 0) {
        continuousBlend = Math.max(0, continuousBlend - animDt * 6);
        spinPhase += animDt * 10;
      }

      let hopY = 0;
      let hopRot = 0;
      let hopScale = 0;
      if (hop.active) {
        hop.t += animDt / hop.duration;
        if (hop.t >= 1) {
          hop.active = false;
        } else {
          const u = hop.t;
          const inv = 1 - u;
          hopY = -Math.sin(Math.PI * u) * 10;
          hopRot = inv * inv * hop.dir * 24 + Math.sin(u * Math.PI * 2) * inv * 5;
          hopScale = Math.sin(Math.PI * u) * 0.07 - Math.sin(Math.PI * 2 * u) * 0.03 * inv;
        }
      }

      if (continuousBlend > 0.001 || hop.active) {
        const bounce = Math.abs(Math.sin(spinPhase));
        const tx = Math.sin(spinPhase * 1.15) * 2.5 * continuousBlend;
        const ty = -bounce * 7.5 * continuousBlend + hopY;
        const rot = Math.sin(spinPhase * 0.85) * 14 * continuousBlend + hopRot;
        const scale = 1 + bounce * 0.055 * continuousBlend + hopScale;

        dieEl.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
        const lift = clamp(-ty / 12, 0, 1);
        dieShadowEl.style.transform = `scale(${(1 - lift * 0.28).toFixed(3)})`;
        dieShadowEl.style.opacity = (0.85 - lift * 0.45).toFixed(3);
        dieMoving = true;
      } else {
        resetDieTransform();
      }
    }

    // 6. Pulso sutil no ponto atual do gráfico de convergência
    const isRollingActive = autoRunning || burstRemaining > 0 || hop.active;
    if (!reduced && isRollingActive && total > 0) {
      pulsePhase += animDt * 1.35;
      pulseAlpha = Math.min(1, pulseAlpha + animDt * 6);
      chartDirty = true;
    } else if (!reduced && pulseAlpha > 0) {
      pulsePhase += animDt * 1.1;
      pulseAlpha = Math.max(0, pulseAlpha - animDt * 3.5);
      chartDirty = true;
    } else if (reduced) {
      pulseAlpha = 0;
    }

    if (chartDirty) {
      renderChart();
      chartDirty = false;
    }

    if (autoRunning || burstRemaining > 0 || barsMoving || dieMoving || pulseAlpha > 0.01) {
      rafId = requestAnimationFrame(tick);
    } else {
      lastNow = null;
    }
  }

  function stopAuto() {
    if (!autoRunning) return;
    autoRunning = false;
    autoAccum = 0;
    updateAutoControls();
    syncStatusText();
  }

  function startAuto() {
    if (autoRunning) return;
    autoRunning = true;
    autoAccum = 0;
    updateAutoControls();
    // Primeiro lançamento imediato ao ativar o modo automático
    executeRolls(1);
    syncRollCounts(performance.now(), true);
    dataDirty = false;
    const rate = Number(autoSpeed.value) || 20;
    if (rate < 10) triggerHop(Math.min(0.22, 0.85 / rate));
    ensureLoop();
  }

  function clearRolls() {
    stopAuto();
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
      lastNow = null;
    }
    burstRemaining = 0;
    burstRate = 0;
    burstAccum = 0;
    counts = Array(6).fill(0);
    displayedFreqs = Array(6).fill(0);
    total = 0;
    lastFace = null;
    checkpoints = [];
    checkpointMinGap = 1;
    hop.active = false;
    continuousBlend = 0;
    pulseAlpha = 0;
    resetDieTransform();
    for (let i = 0; i < 6; i += 1) {
      rowRefs[i].bar.style.transform = 'scaleX(0)';
    }
    chartDataVersion += 1;
    dataDirty = true;
    chartDirty = true;
    syncSelectionAndTheory();
    syncRollCounts(performance.now(), true);
    renderChart();
    dataDirty = false;
    chartDirty = false;
  }

  function roll(amount) {
    if (amount <= 1 || isReducedMotion()) {
      executeRolls(amount);
      triggerHop(0.24);
      ensureLoop();
      return;
    }
    const targetDuration = amount <= 20 ? 0.35 : amount <= 200 ? 0.55 : 0.75;
    burstRemaining += amount;
    burstRate = Math.max(burstRate, burstRemaining / targetDuration);
    burstAccum = Math.max(burstAccum, 1);
    ensureLoop();
  }

  visual.onclick = (event) => {
    const row = event.target.closest('tr[data-pick-face]');
    if (!row) return;
    eventFace.value = row.dataset.pickFace;
    syncSelectionAndTheory();
    syncStatusText();
    dataDirty = true;
    chartDirty = true;
    if (rafId === null) {
      syncRollCounts(performance.now(), true);
      renderChart();
      dataDirty = false;
      chartDirty = false;
    }
  };

  form.oninput = (event) => {
    if (event.target === dice) {
      const resumeAuto = autoRunning;
      weights = dice.value === 'fair' ? FAIR_WEIGHTS : LOADED_WEIGHTS;
      clearRolls();
      if (resumeAuto) startAuto();
    } else if (event.target === autoSpeed) {
      updateAutoControls();
    } else {
      syncSelectionAndTheory();
      syncStatusText();
      dataDirty = true;
      chartDirty = true;
      if (rafId === null) {
        syncRollCounts(performance.now(), true);
        renderChart();
        dataDirty = false;
        chartDirty = false;
      }
    }
  };
  form.onclick = (event) => {
    const autoTrigger = event.target.closest('[data-auto="toggle"]');
    if (autoTrigger) {
      if (autoRunning) stopAuto();
      else startAuto();
      return;
    }
    const btn = event.target.closest('button[data-roll]');
    if (btn) roll(Number(btn.dataset.roll));
  };
  form.onreset = (event) => {
    event.preventDefault();
    clearRolls();
  };
  example.onclick = () => {
    dice.value = 'loaded';
    eventFace.value = '6';
    weights = LOADED_WEIGHTS;
    clearRolls();
    roll(200);
  };

  // Pausa rAF em segundo plano e retoma ao voltar sem acumular tempo
  const onVisibilityChange = () => {
    lastNow = null;
    if (document.hidden) {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    } else if (autoRunning || burstRemaining > 0 || hop.active || pulseAlpha > 0.01) {
      ensureLoop();
    }
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  // Redesenha o gráfico quando o tamanho do canvas muda (ex.: janela redimensionada).
  const chartObserver = createSafeResizeObserver(canvas, () => {
    if (!canvas.isConnected || canvas.clientWidth === 0) return;
    renderChart();
  });

  const stopTheme = onThemeChange(renderChart);
  const stopPerf = onPerfChange(renderChart);
  updateAutoControls();
  clearRolls();
  return () => {
    stopAuto();
    if (rafId !== null) cancelAnimationFrame(rafId);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    stopTheme();
    stopPerf();
    chartObserver.disconnect();
    offscreenCanvas.width = 0;
    offscreenCanvas.height = 0;
    chartCache.key = '';
    chartCache.meta = null;
  };
}

export const mathPractices = {
  'fracoes-equivalentes': {
    start: fractions,
    challenge: 'Compare 2/3 com 5/8 na barra e na reta numérica. Depois volte ao modo equivalentes e veja cada parte se subdividir sem mudar o tamanho pintado.',
  },
  'area-perimetro': {
    start: area,
    challenge: 'Com perímetro 16, compare o retângulo estreito (1×7) com o quadrado (4×4). Depois fixe a área e observe qual formato economiza contorno.',
  },
  'probabilidade-dados': {
    start: probability,
    challenge: 'Ative o lançamento automático ou use +20, +200 e +1.000 acompanhando o gráfico de convergência. Repita com o dado viciado para investigar a face 6.',
  },
};
