import { isDarkTheme, onThemeChange } from '../../shared/ui/theme.js';
import { bind, clamp, die, fieldWrap, fmt, percent, range, resetButton, select, setSlider } from './ui.js';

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
  return `<div class="fraction-item">
    <div class="lab-caption">
      <span>${label}</span>
      <strong>${numerator}/${denominator} · ${dec} (${pct})</strong>
    </div>
    <div class="fraction-bar${interactive ? ' is-interactive' : ''}" style="--segments:${denominator}" data-bar="${barId}">
      ${Array.from({ length: denominator }, (_, index) => {
        const isGroupEdge = groupSize > 1 && index > 0 && index % groupSize === 0;
        const cls = [index < numerator ? 'filled' : '', isGroupEdge ? 'group-edge' : ''].filter(Boolean).join(' ');
        if (interactive) {
          return `<button type="button" class="fraction-cell ${cls}" data-bar="${barId}" data-seg="${index + 1}" aria-label="Pintar ${index + 1} de ${denominator} partes"></button>`;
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

  if (foodStyle === 'chocolate') {
    return `<div class="fraction-item food-card">
      <div class="lab-caption">
        <span>${label}</span>
        <strong>${numerator}/${denominator} · ${dec} (${pct})</strong>
      </div>
      <div class="choc-bar${interactive ? ' is-interactive' : ''}" style="--segments:${denominator}" data-bar="${barId}">
        ${Array.from({ length: denominator }, (_, index) => {
          const filled = index < numerator;
          const cls = `choc-piece${filled ? ' filled' : ''}`;
          if (interactive) {
            return `<button type="button" class="${cls}" data-bar="${barId}" data-seg="${index + 1}" aria-label="Selecionar ${index + 1} de ${denominator} quadradinhos de chocolate"><span></span></button>`;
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

    return `<g class="food-slice${filled ? ' is-filled' : ''}${interactive ? ' is-interactive' : ''}" ${interactive ? `data-food-bar="${barId}" data-food-seg="${i + 1}" role="button" tabindex="0" aria-label="Selecionar ${i + 1} de ${denominator} ${isPizza ? 'fatias de pizza' : 'gomos de laranja'}"` : ''}>
      ${innerDetails}
    </g>`;
  }).join('');

  return `<div class="fraction-item food-card">
    <div class="lab-caption">
      <span>${label}</span>
      <strong>${numerator}/${denominator} · ${dec} (${pct})</strong>
    </div>
    <svg class="food-svg" viewBox="0 0 168 168" role="img" aria-label="${isPizza ? 'Pizza' : 'Laranja'} dividida em ${denominator} partes com ${numerator} selecionadas">
      <circle cx="${cx}" cy="${cy}" r="${outerR + 4}" fill="none" stroke="rgba(148,163,184,0.22)" stroke-dasharray="4 4" />
      ${slices}
      <circle cx="${cx}" cy="${cy}" r="${isPizza ? 3 : 6}" fill="${isPizza ? '#b45309' : '#fff7ed'}" />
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

  function update() {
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
  }

  visual.onclick = (event) => {
    const cell = event.target.closest('button.fraction-cell, button.choc-piece');
    if (cell) {
      const bar = Number(cell.dataset.bar);
      const seg = Number(cell.dataset.seg);
      const targetInput = bar === 1 ? num : otherNum;
      const current = Number(targetInput.value);
      targetInput.value = String(seg === current ? seg - 1 : seg);
      update();
      return;
    }
    const slice = event.target.closest('[data-food-bar]');
    if (slice) {
      const bar = Number(slice.dataset.foodBar);
      const seg = Number(slice.dataset.foodSeg);
      const targetInput = bar === 1 ? num : otherNum;
      const current = Number(targetInput.value);
      targetInput.value = String(seg === current ? seg - 1 : seg);
      update();
    }
  };

  bind(form, update);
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
        : `Perímetro fixo de ${fixed} u. A área varia em ${diff} u² (${valA} u² vs ${valB} u²) — formas mais quadradas aproveitam melhor o mesmo contorno.`;
    } else {
      result.textContent = diff === 0
        ? `Mesma área (${fixed} u²) e mesmo perímetro (${valA} u).`
        : `Área fixa de ${fixed} u². O perímetro varia em ${diff} u (${valA} u vs ${valB} u) — o retângulo mais alongado precisa de mais contorno para cercar a mesma área.`;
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

function drawConvergenceChart(canvas, history, theory) {
  if (!canvas) return;
  const width = canvas.clientWidth || 520;
  const height = canvas.clientHeight || 112;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dark = isDarkTheme();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const bg = dark ? '#1c1d22' : '#f8fafc';
  const grid = dark ? 'rgba(255,255,255,0.08)' : '#e2e8f0';
  const ink = dark ? '#a1a1aa' : '#64748b';
  const blueLine = dark ? '#5aa9ff' : '#0067ce';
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

  if (history.length === 0) {
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Lance o dado para acompanhar a convergência da frequência observada', padL + plotW / 2, padT + plotH / 2);
    return;
  }

  const maxN = history[history.length - 1].n;
  const xOf = (n) => (maxN <= 1 ? padL + plotW / 2 : padL + ((n - 1) / (maxN - 1)) * plotW);

  ctx.strokeStyle = blueLine;
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  history.forEach((pt, idx) => {
    const px = xOf(pt.n);
    const py = yOf(pt.freq);
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();

  const last = history[history.length - 1];
  ctx.fillStyle = blueLine;
  ctx.beginPath();
  ctx.arc(xOf(last.n), yOf(last.freq), 3.8, 0, Math.PI * 2);
  ctx.fill();

  // Eixo X
  ctx.fillStyle = ink;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('1', padL, padT + plotH + 6);
  ctx.textAlign = 'right';
  ctx.fillText(`${fmt(maxN)} ${maxN === 1 ? 'lançamento' : 'lançamentos'}`, padL + plotW, padT + plotH + 6);
}

function probability({ form, visual, result, example }) {
  form.innerHTML = `${select('dice', 'Tipo de dado', [['fair', 'Equilibrado (1/6 cada)'], ['loaded', 'Viciado a favor do 6 (50%)']])}
    ${select('eventFace', 'Evento a acompanhar', Array.from({ length: 6 }, (_, i) => [i + 1, `Sair face ${i + 1}`]))}
    <div class="lab-actions">
      <button type="button" data-roll="1">+1</button>
      <button type="button" data-roll="20">+20</button>
      <button type="button" data-roll="200">+200</button>
      <button type="button" data-roll="1000">+1000</button>
      <button type="reset">Zerar</button>
    </div>`;

  const { dice, eventFace } = form.elements;
  let counts = Array(6).fill(0);
  let total = 0;
  let lastFace = null;
  let weights = FAIR_WEIGHTS;
  let justRolled = false;
  // Guarda checkpoints { n, counts: [...] } para desenhar a curva de convergência de qualquer face
  let checkpoints = [];

  function recordCheckpoint() {
    checkpoints.push({ n: total, counts: [...counts] });
    if (checkpoints.length > 260) {
      // Comprime preservando início e fim
      const sampled = [];
      for (let i = 0; i < checkpoints.length; i += 2) {
        sampled.push(checkpoints[i]);
      }
      if (sampled[sampled.length - 1] !== checkpoints[checkpoints.length - 1]) {
        sampled.push(checkpoints[checkpoints.length - 1]);
      }
      checkpoints = sampled;
    }
  }

  function update() {
    const sumWeights = weights.reduce((sum, w) => sum + w, 0);
    const selected = Number(eventFace.value);
    const expected = weights[selected - 1] / sumWeights;
    const observed = total ? counts[selected - 1] / total : 0;

    visual.innerHTML = `<div class="dice-summary">
      ${lastFace ? die(lastFace, justRolled) : '<strong class="dice-empty" aria-label="Nenhum lançamento">?</strong>'}
      <div>
        <strong>${fmt(total)} ${total === 1 ? 'lançamento' : 'lançamentos'}</strong>
        <p>${lastFace ? `Última face: ${lastFace} · Clique em qualquer linha da tabela para acompanhar outra face.` : 'Lance o dado para começar o experimento.'}</p>
      </div>
    </div>

    <div class="convergence-box">
      <div class="lab-caption">
        <span>Convergência da face ${selected} (Lei dos Grandes Números)</span>
        <span>${total ? `Observada: ${percent(observed)}` : `Teórica: ${percent(expected)}`}</span>
      </div>
      <canvas id="convergence-canvas" height="112" aria-label="Gráfico de convergência da frequência observada"></canvas>
    </div>

    <p class="chart-legend"><span>Barra azul: observada</span><span>Traço laranja: teórica</span></p>
    <table class="lab-table probability-table">
      <thead><tr><th scope="col">Face</th><th scope="col">Ocorrências</th><th scope="col">Observada</th><th scope="col">Teórica</th></tr></thead>
      <tbody>${weights.map((w, i) => {
        const actual = total ? counts[i] / total : 0;
        const theory = w / sumWeights;
        return `<tr class="prob-pick ${selected === i + 1 ? 'selected' : ''}" data-pick-face="${i + 1}">
          <th scope="row">${i + 1}</th>
          <td>${fmt(counts[i])}</td>
          <td>${total ? percent(actual) : '—'}</td>
          <td>${percent(theory)}</td>
        </tr>
        <tr class="chart-row" aria-hidden="true">
          <td colspan="4"><div class="prob-track" style="--actual:${100 * actual}%;--theory:${100 * theory}%"><span></span><i></i></div></td>
        </tr>`;
      }).join('')}</tbody>
    </table>`;

    const history = checkpoints.map((cp) => ({
      n: cp.n,
      freq: cp.counts[selected - 1] / cp.n,
    }));
    const canvas = visual.querySelector('#convergence-canvas');
    lastChart = { history, expected };
    drawConvergenceChart(canvas, history, expected);
    chartObserver?.disconnect();
    chartObserver?.observe(canvas);
    justRolled = false;

    result.textContent = total
      ? `Face ${selected}: ${fmt(counts[selected - 1])} de ${fmt(total)} (${percent(observed)}). Teórica: ${percent(expected)}. Diferença atual: ${fmt(Math.abs(observed - expected) * 100)} pontos percentuais.`
      : `A probabilidade teórica de sair face ${selected} é ${percent(expected)}.`;
  }

  function clearRolls() {
    counts = Array(6).fill(0);
    total = 0;
    lastFace = null;
    checkpoints = [];
    justRolled = false;
    update();
  }

  function roll(amount) {
    const totalWeight = weights.reduce((sum, w) => sum + w, 0);
    const sampleStride = amount > 50 ? Math.max(1, Math.floor(amount / 40)) : 1;
    for (let i = 1; i <= amount; i += 1) {
      let pick = Math.random() * totalWeight;
      const face = weights.findIndex((weight) => (pick -= weight) < 0);
      const safeFace = face === -1 ? 5 : face;
      counts[safeFace] += 1;
      lastFace = safeFace + 1;
      total += 1;
      if (i % sampleStride === 0 || i === amount) {
        recordCheckpoint();
      }
    }
    justRolled = true;
    update();
  }

  visual.onclick = (event) => {
    const row = event.target.closest('tr[data-pick-face]');
    if (!row) return;
    eventFace.value = row.dataset.pickFace;
    update();
  };

  form.oninput = (event) => {
    if (event.target === dice) {
      weights = dice.value === 'fair' ? FAIR_WEIGHTS : LOADED_WEIGHTS;
      clearRolls();
    } else {
      update();
    }
  };
  form.onclick = (event) => {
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

  // Redesenha o gráfico quando a altura do canvas muda (ex.: janela redimensionada).
  let lastChart = null;
  const chartObserver = typeof ResizeObserver === 'function'
    ? new ResizeObserver(([entry]) => {
      const canvas = entry.target;
      if (!lastChart || !canvas.isConnected) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width === Math.round(canvas.clientWidth * dpr) && canvas.height === Math.round(canvas.clientHeight * dpr)) return;
      drawConvergenceChart(canvas, lastChart.history, lastChart.expected);
    })
    : null;

  const stopTheme = onThemeChange(update);
  update();
  return () => {
    stopTheme();
    chartObserver?.disconnect();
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
    challenge: 'Lance 20 vezes, depois +200 e +1000, acompanhando o gráfico de convergência. Repita com o dado viciado para investigar a face 6.',
  },
};
