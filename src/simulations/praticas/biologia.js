import { isDarkTheme, onThemeChange } from '../../shared/ui/theme.js';
import { bind, clamp, fmt, percent, range, resetButton, select, setSlider } from './ui.js';
import './biologia.css';

/* ============================================================================
 * 1. Célula Animal e Vegetal (6º ano)
 * ========================================================================== */

const ORGANELLES = {
  nucleo: {
    name: 'Núcleo',
    plantOnly: false,
    color: '#a855f7',
    desc: 'Armazena o DNA e coordena as atividades vitais da célula, como crescimento e reprodução.',
  },
  mitocondria: {
    name: 'Mitocôndria',
    plantOnly: false,
    color: '#fb7185',
    desc: 'Realiza a respiração celular, transformando nutrientes e oxigênio em energia (ATP) para a célula.',
  },
  membrana: {
    name: 'Membrana plasmática',
    plantOnly: false,
    color: '#38bdf8',
    desc: 'Envolve a célula e controla de forma seletiva tudo o que entra e sai dela.',
  },
  citoplasma: {
    name: 'Citoplasma',
    plantOnly: false,
    color: '#60a5fa',
    desc: 'Meio gelatinoso onde ficam suspensas as organelas e ocorrem diversas reações químicas.',
  },
  ribossomos: {
    name: 'Ribossomos',
    plantOnly: false,
    color: '#fbbf24',
    desc: 'Pequenas estruturas responsáveis pela síntese (fabricação) das proteínas celulares.',
  },
  parede: {
    name: 'Parede celular',
    plantOnly: true,
    color: '#22c55e',
    desc: 'Exclusiva da célula vegetal (e fungos/bactérias): camada rígida de celulose que dá forma fixa e proteção mecânica.',
  },
  cloroplasto: {
    name: 'Cloroplasto',
    plantOnly: true,
    color: '#10b981',
    desc: 'Exclusivo da célula vegetal: contém clorofila e realiza a fotossíntese usando energia da luz solar.',
  },
  vacuolo: {
    name: 'Vacúolo central',
    plantOnly: true,
    color: '#0ea5e9',
    desc: 'Grande bolsa característica da célula vegetal que armazena água, regula a pressão interna (turgor) e guarda substâncias.',
  },
};

function cellsLab({ form, visual, result }) {
  form.innerHTML = `${select('view', 'Visualização', [
    ['both', 'Comparar lado a lado'],
    ['animal', 'Célula Animal'],
    ['plant', 'Célula Vegetal'],
  ])}
  <div class="lab-field"><label>Organela em destaque</label></div>
  <div class="bio-chips" id="org-chips">
    ${Object.entries(ORGANELLES).map(([id, o]) =>
      `<button type="button" data-org="${id}">${o.name}${o.plantOnly ? ' *' : ''}</button>`).join('')}
  </div>
  ${resetButton}`;

  const W = 560;
  const H = 310;
  visual.innerHTML = `
    <div class="lab-caption">
      <strong id="cell-title">Célula Animal × Célula Vegetal</strong>
      <span id="cell-tag" class="lab-badge">Clique nas organelas</span>
    </div>
    <canvas id="cell-canvas" width="${W}" height="${H}" class="bio-canvas bio-canvas--interactive" role="img" aria-label="Comparação interativa entre célula animal e vegetal"></canvas>
    <p class="lab-note">* Estruturas exclusivas da célula vegetal: parede celular, cloroplastos e grande vacúolo central.</p>`;

  const canvas = visual.querySelector('#cell-canvas');
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const viewSelect = form.elements.view;
  let selectedOrg = 'nucleo';
  let hitZones = [];
  let rafId = null;
  const startTime = performance.now();

  function drawAnimalCell(cx, cy, scale, t, zones) {
    const hl = (id) => selectedOrg === id;
    const pulse = 1 + Math.sin(t * 1.4) * 0.014;
    const rx = 104 * scale * pulse;
    const ry = 88 * scale * pulse;

    // Citoplasma + Membrana
    ctx.fillStyle = hl('citoplasma') ? 'rgba(96, 165, 250, 0.34)' : 'rgba(56, 189, 248, 0.14)';
    ctx.strokeStyle = hl('membrana') ? '#7dd3fc' : '#38bdf8';
    ctx.lineWidth = hl('membrana') ? 4.2 : 2.4;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Ribossomos (pontinhos dourados)
    const ribos = [[-54, -36], [-30, 48], [46, 42], [62, -26], [10, -56], [-62, 10]];
    for (const [ox, oy] of ribos) {
      const x = cx + ox * scale;
      const y = cy + oy * scale;
      ctx.fillStyle = hl('ribossomos') ? '#fde047' : 'rgba(251, 191, 36, 0.72)';
      ctx.beginPath();
      ctx.arc(x, y, hl('ribossomos') ? 4.4 * scale : 2.6 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    zones.push({ id: 'ribossomos', x: cx - 54 * scale, y: cy - 36 * scale, r: 18 * scale });

    // Mitocôndrias
    const mitos = [[48, -32, 0.5], [-52, 30, -0.45], [34, 44, 0.25]];
    for (const [ox, oy, rot] of mitos) {
      const x = cx + ox * scale + Math.sin(t * 1.3 + ox) * 2;
      const y = cy + oy * scale + Math.cos(t * 1.2 + oy) * 2;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle = hl('mitocondria') ? '#fb7185' : 'rgba(251, 113, 133, 0.78)';
      ctx.strokeStyle = hl('mitocondria') ? '#ffe4e6' : '#be123c';
      ctx.lineWidth = hl('mitocondria') ? 2.2 : 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 17 * scale, 8 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      zones.push({ id: 'mitocondria', x, y, r: 18 * scale });
    }

    // Núcleo
    const nx = cx - 10 * scale;
    const ny = cy - 4 * scale;
    const nr = 28 * scale;
    const ng = ctx.createRadialGradient(nx - 6, ny - 6, 3, nx, ny, nr);
    ng.addColorStop(0, '#d8b4fe');
    ng.addColorStop(1, '#7e22ce');
    ctx.fillStyle = ng;
    ctx.beginPath();
    ctx.arc(nx, ny, nr, 0, Math.PI * 2);
    ctx.fill();
    if (hl('nucleo')) {
      ctx.strokeStyle = '#f3e8ff';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    zones.push({ id: 'nucleo', x: nx, y: ny, r: nr + 4 });
    zones.push({ id: 'membrana', x: cx, y: cy, r: rx, ringOnly: true, innerR: rx - 14 });
    zones.push({ id: 'citoplasma', x: cx, y: cy, r: rx - 14 });

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 12px -apple-system, BlinkMacSystemFont, Inter Variable, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Célula Animal', cx, cy + ry + 20);
  }

  function drawPlantCell(cx, cy, scale, t, zones) {
    const hl = (id) => selectedOrg === id;
    const R = 108 * scale;

    const hexPath = (rad) => {
      ctx.beginPath();
      for (let i = 0; i < 6; i += 1) {
        const a = (i * Math.PI) / 3 - Math.PI / 6;
        const hx = cx + Math.cos(a) * rad;
        const hy = cy + Math.sin(a) * rad * 0.92;
        if (i === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
    };

    // Parede celular rígida (externa)
    hexPath(R);
    ctx.fillStyle = hl('parede') ? 'rgba(34, 197, 94, 0.28)' : 'rgba(34, 197, 94, 0.14)';
    ctx.strokeStyle = hl('parede') ? '#86efac' : '#22c55e';
    ctx.lineWidth = hl('parede') ? 6 : 4;
    ctx.fill();
    ctx.stroke();

    // Membrana plasmática (interna à parede)
    hexPath(R - 8 * scale);
    ctx.fillStyle = hl('citoplasma') ? 'rgba(96, 165, 250, 0.26)' : 'rgba(15, 23, 42, 0.35)';
    ctx.strokeStyle = hl('membrana') ? '#7dd3fc' : 'rgba(56, 189, 248, 0.65)';
    ctx.lineWidth = hl('membrana') ? 3.2 : 1.6;
    ctx.fill();
    ctx.stroke();

    // Grande vacúolo central
    const vx = cx - 12 * scale;
    const vy = cy + 12 * scale;
    ctx.fillStyle = hl('vacuolo') ? 'rgba(56, 189, 248, 0.48)' : 'rgba(56, 189, 248, 0.24)';
    ctx.strokeStyle = hl('vacuolo') ? '#bae6fd' : 'rgba(125, 211, 252, 0.6)';
    ctx.lineWidth = hl('vacuolo') ? 2.8 : 1.5;
    ctx.beginPath();
    ctx.ellipse(vx, vy, 44 * scale, 32 * scale, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    zones.push({ id: 'vacuolo', x: vx, y: vy, r: 36 * scale });

    // Cloroplastos verdes
    const chloros = [[-52, -32, 0.4], [-48, 42, -0.35], [46, 36, 0.6], [8, -56, 0.1]];
    for (const [ox, oy, rot] of chloros) {
      const x = cx + ox * scale + Math.sin(t * 1.2 + ox) * 1.8;
      const y = cy + oy * scale + Math.cos(t * 1.1 + oy) * 1.8;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle = hl('cloroplasto') ? '#34d399' : '#16a34a';
      ctx.strokeStyle = hl('cloroplasto') ? '#d1fae5' : '#14532d';
      ctx.lineWidth = hl('cloroplasto') ? 2.2 : 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 15 * scale, 7.5 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      zones.push({ id: 'cloroplasto', x, y, r: 16 * scale });
    }

    // Mitocôndrias
    const mitos = [[56, -4, 0.8], [-22, -52, -0.2]];
    for (const [ox, oy, rot] of mitos) {
      const x = cx + ox * scale;
      const y = cy + oy * scale;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle = hl('mitocondria') ? '#fb7185' : 'rgba(251, 113, 133, 0.78)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 13 * scale, 6 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      zones.push({ id: 'mitocondria', x, y, r: 14 * scale });
    }

    // Ribossomos
    for (const [ox, oy] of [[24, 54], [-60, 6], [42, -46]]) {
      ctx.fillStyle = hl('ribossomos') ? '#fde047' : 'rgba(251, 191, 36, 0.72)';
      ctx.beginPath();
      ctx.arc(cx + ox * scale, cy + oy * scale, hl('ribossomos') ? 4 * scale : 2.4 * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    // Núcleo deslocado pelo vacúolo
    const nx = cx + 38 * scale;
    const ny = cy - 28 * scale;
    const nr = 22 * scale;
    const ng = ctx.createRadialGradient(nx - 5, ny - 5, 2, nx, ny, nr);
    ng.addColorStop(0, '#d8b4fe');
    ng.addColorStop(1, '#7e22ce');
    ctx.fillStyle = ng;
    ctx.beginPath();
    ctx.arc(nx, ny, nr, 0, Math.PI * 2);
    ctx.fill();
    if (hl('nucleo')) {
      ctx.strokeStyle = '#f3e8ff';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    zones.push({ id: 'nucleo', x: nx, y: ny, r: nr + 4 });
    zones.push({ id: 'parede', x: cx, y: cy, r: R + 4, ringOnly: true, innerR: R - 14 });

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 12px -apple-system, BlinkMacSystemFont, Inter Variable, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Célula Vegetal', cx, cy + R * 0.92 + 20);
  }

  function renderFrame(now) {
    const t = reduceMotion.matches ? 0 : (now - startTime) / 1000;
    ctx.fillStyle = '#0c1526';
    ctx.fillRect(0, 0, W, H);

    const zones = [];
    const view = viewSelect.value;
    if (view === 'both') {
      drawAnimalCell(148, 146, 0.95, t, zones);
      drawPlantCell(412, 146, 0.95, t, zones);
    } else if (view === 'animal') {
      drawAnimalCell(W / 2, 148, 1.24, t, zones);
    } else {
      drawPlantCell(W / 2, 148, 1.22, t, zones);
    }
    hitZones = zones;

    if (!reduceMotion.matches) {
      rafId = requestAnimationFrame(renderFrame);
    }
  }

  function updateUI() {
    const org = ORGANELLES[selectedOrg];
    form.querySelectorAll('[data-org]').forEach((btn) => {
      btn.classList.toggle('is-selected', btn.dataset.org === selectedOrg);
    });

    const view = viewSelect.value;
    const tag = visual.querySelector('#cell-tag');
    if (org.plantOnly && view === 'animal') {
      tag.textContent = 'Ausente na célula animal';
      tag.className = 'lab-badge lab-badge--warn';
    } else if (org.plantOnly) {
      tag.textContent = 'Exclusiva vegetal';
      tag.className = 'lab-badge lab-badge--accent';
    } else {
      tag.textContent = 'Presente em ambas';
      tag.className = 'lab-badge';
    }

    result.textContent = `${org.name}: ${org.desc}`;
    if (reduceMotion.matches) renderFrame(performance.now());
  }

  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    const px = ((event.clientX - rect.left) / rect.width) * W;
    const py = ((event.clientY - rect.top) / rect.height) * H;

    for (const z of hitZones) {
      const dist = Math.hypot(px - z.x, py - z.y);
      if (z.ringOnly) {
        if (dist <= z.r && dist >= z.innerR) {
          selectedOrg = z.id;
          updateUI();
          return;
        }
      } else if (dist <= z.r) {
        selectedOrg = z.id;
        updateUI();
        return;
      }
    }
  });

  bind(form, updateUI);
  form.onclick = (event) => {
    const btn = event.target.closest('[data-org]');
    if (!btn) return;
    selectedOrg = btn.dataset.org;
    updateUI();
  };
  form.onreset = (event) => {
    event.preventDefault();
    viewSelect.value = 'both';
    selectedOrg = 'nucleo';
    updateUI();
  };

  const stopTheme = onThemeChange(() => {
    if (reduceMotion.matches) renderFrame(performance.now());
  });
  updateUI();
  renderFrame(performance.now());

  return () => {
    cancelAnimationFrame(rafId);
    stopTheme();
  };
}

/* ============================================================================
 * 2. Ecossistema e Cadeia Alimentar (7º ano)
 * ========================================================================== */

function ecosystemLab({ form, visual, result }) {
  form.innerHTML = `${select('climate', 'Clima e recursos', [
    ['normal', 'Equilibrado (chuvas normais)'],
    ['drought', 'Seca severa (pouca vegetação)'],
    ['abundant', 'Chuva abundante (muitas plantas)'],
  ])}
  <div class="lab-actions" style="margin-bottom:0.75rem">
    <button type="button" data-eco="add-prey">+12 Herbívoros</button>
    <button type="button" data-eco="add-pred">+5 Predadores</button>
    <button type="button" data-eco="remove-pred">Remover predadores</button>
  </div>
  <div class="lab-actions">
    <button type="button" data-eco="pause" aria-pressed="false">Pausar</button>
    ${resetButton}
  </div>`;

  const W = 560;
  const FIELD_H = 190;
  visual.innerHTML = `
    <div class="lab-caption">
      <strong>Dinâmica da cadeia alimentar</strong>
      <span id="eco-status" class="lab-badge lab-badge--accent">Em equilíbrio</span>
    </div>
    <canvas id="eco-field" width="${W}" height="${FIELD_H}" class="bio-canvas" role="img" aria-label="Campo simulando produtores, herbívoros e predadores"></canvas>
    <div class="bio-metrics">
      <div class="bio-metric"><span>Plantas (produtores)</span><strong id="eco-plants">65</strong></div>
      <div class="bio-metric"><span>Coelhos (herbívoros)</span><strong id="eco-prey">24</strong></div>
      <div class="bio-metric"><span>Raposas (predadores)</span><strong id="eco-pred">8</strong></div>
    </div>
    <canvas id="eco-chart" height="124" class="bio-chart" aria-label="Gráfico de evolução das três populações"></canvas>
    <div class="bio-legend">
      <span class="bio-legend-item"><i class="bio-dot" style="background:#22c55e"></i>Plantas</span>
      <span class="bio-legend-item"><i class="bio-dot" style="background:#38bdf8"></i>Herbívoros (coelhos)</span>
      <span class="bio-legend-item"><i class="bio-dot" style="background:#fb7185"></i>Predadores (raposas)</span>
    </div>`;

  const fieldCanvas = visual.querySelector('#eco-field');
  const fCtx = fieldCanvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  fieldCanvas.width = W * dpr;
  fieldCanvas.height = FIELD_H * dpr;
  fCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const chartCanvas = visual.querySelector('#eco-chart');
  const climateSelect = form.elements.climate;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  let plants = 65;
  let prey = 24;
  let pred = 8;
  let history = [];
  let paused = reduceMotion.matches;
  let rafId = null;
  let lastTime;
  let sampleAccum = 0;

  // Coordenadas determinísticas para desenho fluido sem flicker
  const seeds = Array.from({ length: 120 }, (_, i) => ({
    x: 24 + ((i * 89) % (W - 48)),
    y: 24 + ((i * 53) % (FIELD_H - 48)),
    phase: i * 1.7,
  }));

  function recordPoint() {
    history.push({ plants, prey, pred });
    if (history.length > 180) history.shift();
  }

  function stepEco(dt) {
    const climate = climateSelect.value;
    const carry = climate === 'drought' ? 38 : climate === 'abundant' ? 115 : 85;
    const growth = climate === 'drought' ? 0.34 : climate === 'abundant' ? 0.85 : 0.62;

    // Modelo tritrófico estável (com amortecimento e limites seguros)
    const dPlants = growth * plants * (1 - plants / carry) - 0.014 * plants * prey + (plants < 4 ? 0.8 : 0);
    const dPrey = 0.011 * plants * prey - 0.038 * prey * pred - 0.14 * prey;
    const dPred = 0.018 * prey * pred - 0.32 * pred;

    plants = clamp(plants + dPlants * dt * 2.2, 2, 120);
    prey = clamp(prey + dPrey * dt * 2.2, 0, 90);
    pred = clamp(pred + dPred * dt * 2.2, 0, 45);
    if (prey < 0.4) prey = 0;
    if (pred < 0.3) pred = 0;
  }

  function drawField(t) {
    const climate = climateSelect.value;
    fCtx.fillStyle = climate === 'drought' ? '#1c1917' : '#0d1b1e';
    fCtx.fillRect(0, 0, W, FIELD_H);

    // Plantas
    const nPlants = Math.min(80, Math.round(plants * 0.7));
    for (let i = 0; i < nPlants; i += 1) {
      const s = seeds[i];
      fCtx.fillStyle = climate === 'drought' ? '#65a30d' : '#22c55e';
      fCtx.beginPath();
      fCtx.arc(s.x, s.y, 4.2, 0, Math.PI * 2);
      fCtx.fill();
    }

    // Herbívoros (coelhos — ciano)
    const nPrey = Math.min(45, Math.round(prey * 0.7));
    for (let i = 0; i < nPrey; i += 1) {
      const s = seeds[(i + 40) % seeds.length];
      const x = clamp(s.x + Math.sin(t * 1.4 + s.phase) * 28, 12, W - 12);
      const y = clamp(s.y + Math.cos(t * 1.1 + s.phase) * 18, 12, FIELD_H - 12);
      fCtx.fillStyle = '#38bdf8';
      fCtx.beginPath();
      fCtx.arc(x, y, 5.4, 0, Math.PI * 2);
      fCtx.fill();
    }

    // Predadores (raposas — coral)
    const nPred = Math.min(25, Math.round(pred));
    for (let i = 0; i < nPred; i += 1) {
      const s = seeds[(i + 85) % seeds.length];
      const x = clamp(s.x + Math.cos(t * 1.8 + s.phase) * 42, 14, W - 14);
      const y = clamp(s.y + Math.sin(t * 1.5 + s.phase) * 24, 14, FIELD_H - 14);
      fCtx.fillStyle = '#fb7185';
      fCtx.beginPath();
      fCtx.arc(x, y, 6.8, 0, Math.PI * 2);
      fCtx.fill();
    }
  }

  function drawChart() {
    const width = chartCanvas.clientWidth || 520;
    const height = 124;
    chartCanvas.width = Math.round(width * dpr);
    chartCanvas.height = Math.round(height * dpr);
    const ctx = chartCanvas.getContext('2d');
    if (!ctx) return;

    const dark = isDarkTheme();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = dark ? '#101827' : '#f8fafc';
    ctx.fillRect(0, 0, width, height);

    const pad = 12;
    const pw = width - pad * 2;
    const ph = height - pad * 2;
    const yOf = (val) => pad + ph * (1 - clamp(val / 120, 0, 1));

    ctx.strokeStyle = dark ? 'rgba(255,255,255,0.08)' : '#e2e8f0';
    ctx.lineWidth = 1;
    for (const yFrac of [0.25, 0.5, 0.75]) {
      const py = pad + ph * yFrac;
      ctx.beginPath();
      ctx.moveTo(pad, py);
      ctx.lineTo(pad + pw, py);
      ctx.stroke();
    }

    if (history.length < 2) return;
    const drawLine = (key, color, scale = 1) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      history.forEach((pt, idx) => {
        const px = pad + (idx / (history.length - 1)) * pw;
        const py = yOf(pt[key] * scale);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    };

    drawLine('plants', '#22c55e', 1);
    drawLine('prey', '#38bdf8', 1.2);
    drawLine('pred', '#fb7185', 2);
  }

  function updateReadouts() {
    visual.querySelector('#eco-plants').textContent = String(Math.round(plants));
    visual.querySelector('#eco-prey').textContent = String(Math.round(prey));
    visual.querySelector('#eco-pred').textContent = String(Math.round(pred));

    const badge = visual.querySelector('#eco-status');
    if (pred < 1 && prey > 40) {
      badge.textContent = 'Superpopulação de herbívoros';
      badge.className = 'lab-badge lab-badge--warn';
      result.textContent = 'Sem predadores, os herbívoros crescem rapidamente e pressionam a vegetação — um efeito cascata clássico na cadeia alimentar.';
    } else if (climateSelect.value === 'drought') {
      badge.textContent = 'Estresse hídrico (seca)';
      badge.className = 'lab-badge lab-badge--warn';
      result.textContent = 'A seca reduz a base de produtores (plantas), diminuindo o alimento disponível para herbívoros e, em seguida, para os predadores.';
    } else if (prey < 2) {
      badge.textContent = 'Herbívoros escassos';
      badge.className = 'lab-badge lab-badge--warn';
      result.textContent = 'Com poucos herbívoros, as plantas se recuperam enquanto os predadores diminuem por falta de presas.';
    } else {
      badge.textContent = 'Oscilação ecológica ativa';
      badge.className = 'lab-badge lab-badge--accent';
      result.textContent = 'Produtores, herbívoros e predadores regulam uns aos outros em ciclos interligados de energia e população.';
    }
  }

  function animate(now) {
    const dt = lastTime === undefined ? 0 : Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    if (!paused) {
      stepEco(dt);
      sampleAccum += dt;
      if (sampleAccum >= 0.14) {
        sampleAccum = 0;
        recordPoint();
        updateReadouts();
        drawChart();
      }
    }
    drawField(now / 1000);
    if (!paused) {
      rafId = requestAnimationFrame(animate);
    }
  }

  function syncPlayback() {
    cancelAnimationFrame(rafId);
    lastTime = undefined;
    const btn = form.querySelector('[data-eco="pause"]');
    if (btn) {
      btn.setAttribute('aria-pressed', String(paused));
      btn.textContent = paused ? 'Retomar' : 'Pausar';
    }
    if (!paused) rafId = requestAnimationFrame(animate);
    else {
      drawField(performance.now() / 1000);
      drawChart();
    }
  }

  function resetAll() {
    climateSelect.value = 'normal';
    plants = 65;
    prey = 24;
    pred = 8;
    history = [];
    for (let i = 0; i < 12; i += 1) recordPoint();
    updateReadouts();
    drawChart();
    drawField(performance.now() / 1000);
  }

  form.oninput = () => updateReadouts();
  form.onclick = (event) => {
    const btn = event.target.closest('[data-eco]');
    if (!btn) return;
    const act = btn.dataset.eco;
    if (act === 'add-prey') prey = clamp(prey + 12, 0, 90);
    if (act === 'add-pred') pred = clamp(pred + 5, 0, 45);
    if (act === 'remove-pred') pred = 0;
    if (act === 'pause') {
      paused = !paused;
      syncPlayback();
      return;
    }
    recordPoint();
    updateReadouts();
    drawChart();
    drawField(performance.now() / 1000);
  };
  form.onreset = (event) => {
    event.preventDefault();
    resetAll();
  };

  const stopTheme = onThemeChange(drawChart);
  resetAll();
  syncPlayback();

  return () => {
    cancelAnimationFrame(rafId);
    stopTheme();
  };
}

/* ============================================================================
 * 3. Sistema Circulatório e Trocas Gasosas (8º ano)
 * ========================================================================== */

function circulatoryLab({ form, visual, result }) {
  form.innerHTML = `${select('activity', 'Nível de atividade física', [
    ['rest', 'Repouso (68 bpm)'],
    ['walk', 'Caminhada (102 bpm)'],
    ['run', 'Corrida intensa (156 bpm)'],
  ])}
  ${range('bpm', 'Frequência cardíaca (bpm)', 50, 180, 68, 2)}
  <div class="lab-actions">
    <button type="button" data-circ="pause" aria-pressed="false">Pausar</button>
    ${resetButton}
  </div>`;

  const W = 560;
  const H = 330;
  visual.innerHTML = `
    <div class="lab-caption">
      <strong>Circulação dupla (pulmonar e sistêmica)</strong>
      <span id="circ-mode" class="lab-badge lab-badge--accent">Repouso</span>
    </div>
    <canvas id="circ-canvas" width="${W}" height="${H}" class="bio-canvas" role="img" aria-label="Esquema animado da circulação sanguínea entre pulmões, coração e corpo"></canvas>
    <div class="bio-metrics">
      <div class="bio-metric"><span>Batimentos</span><strong id="m-bpm">68 bpm</strong></div>
      <div class="bio-metric"><span>Respiração estimada</span><strong id="m-rpm">14 rpm</strong></div>
      <div class="bio-metric"><span>Débito cardíaco</span><strong id="m-flow">4,8 L/min</strong></div>
    </div>
    <div class="bio-legend">
      <span class="bio-legend-item"><i class="bio-dot" style="background:#ef4444"></i>Sangue arterial (rico em O₂)</span>
      <span class="bio-legend-item"><i class="bio-dot" style="background:#6366f1"></i>Sangue venoso (rico em CO₂)</span>
    </div>`;

  const canvas = visual.querySelector('#circ-canvas');
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const { activity, bpm } = form.elements;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = reduceMotion.matches;
  let rafId = null;
  let phase = 0;
  let lastTime;

  const PRESETS = { rest: 68, walk: 102, run: 156 };

  function drawDiagram(currentBpm) {
    ctx.fillStyle = '#0c1526';
    ctx.fillRect(0, 0, W, H);

    const cx = W / 2;
    const cy = H / 2;

    // Vasos: pequena circulação (topo) e grande circulação (base)
    const drawArc = (yCenter, rx, ry, start, end, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.ellipse(cx, yCenter, rx, ry, 0, start, end);
      ctx.stroke();
    };

    // Pulmonar: esquerda venoso (sobe para pulmões), direita arterial (desce ao coração)
    drawArc(cy - 72, 92, 62, Math.PI * 0.5, Math.PI * 1.5, 'rgba(99, 102, 241, 0.34)');
    drawArc(cy - 72, 92, 62, -Math.PI * 0.5, Math.PI * 0.5, 'rgba(239, 68, 68, 0.36)');

    // Sistêmica: direita arterial (desce para o corpo), esquerda venoso (sobe de volta)
    drawArc(cy + 74, 128, 66, -Math.PI * 0.5, Math.PI * 0.5, 'rgba(239, 68, 68, 0.36)');
    drawArc(cy + 74, 128, 66, Math.PI * 0.5, Math.PI * 1.5, 'rgba(99, 102, 241, 0.34)');

    // Hemácias animadas
    for (let i = 0; i < 10; i += 1) {
      const a1 = phase * 1.15 + (i * Math.PI * 2) / 10;
      const x1 = cx + Math.cos(a1) * 92;
      const y1 = cy - 72 + Math.sin(a1) * 62;
      const oxy1 = Math.cos(a1) > 0;
      ctx.fillStyle = oxy1 ? '#f87171' : '#818cf8';
      ctx.beginPath();
      ctx.arc(x1, y1, 5, 0, Math.PI * 2);
      ctx.fill();

      const a2 = phase * 0.9 + (i * Math.PI * 2) / 10;
      const x2 = cx + Math.cos(a2) * 128;
      const y2 = cy + 74 + Math.sin(a2) * 66;
      const oxy2 = Math.cos(a2) > 0;
      ctx.fillStyle = oxy2 ? '#f87171' : '#818cf8';
      ctx.beginPath();
      ctx.arc(x2, y2, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pulmões (alvéolos) no topo
    ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(cx - 72, 16, 144, 42, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e0f2fe';
    ctx.font = '600 12px -apple-system, BlinkMacSystemFont, Inter Variable, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Pulmões (Alvéolos)', cx, 34);
    ctx.fillStyle = '#7dd3fc';
    ctx.font = '500 10.5px -apple-system, BlinkMacSystemFont, Inter Variable, system-ui, sans-serif';
    ctx.fillText('Sai CO₂ · Entra O₂', cx, 50);

    // Tecidos do corpo na base
    ctx.fillStyle = 'rgba(251, 191, 36, 0.14)';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(cx - 86, H - 56, 172, 42, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fef3c7';
    ctx.font = '600 12px -apple-system, BlinkMacSystemFont, Inter Variable, system-ui, sans-serif';
    ctx.fillText('Tecidos e Músculos', cx, H - 38);
    ctx.fillStyle = '#fde68a';
    ctx.font = '500 10.5px -apple-system, BlinkMacSystemFont, Inter Variable, system-ui, sans-serif';
    ctx.fillText('Consome O₂ · Libera CO₂', cx, H - 22);

    // Coração pulsando no centro no ritmo real (BPM)
    const beatPulse = Math.pow(Math.max(0, Math.sin(phase * Math.PI)), 6);
    const scale = 1 + beatPulse * 0.14;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    // Lado direito do coração (venoso, desenhado à esquerda na visão anatômica)
    ctx.fillStyle = '#4f46e5';
    ctx.beginPath();
    ctx.roundRect(-26, -24, 25, 48, [12, 4, 4, 12]);
    ctx.fill();

    // Lado esquerdo do coração (arterial)
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.roundRect(1, -24, 25, 48, [4, 12, 12, 4]);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.lineTo(0, 22);
    ctx.moveTo(-24, 0);
    ctx.lineTo(24, 0);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 10px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('AD', -13, -8);
    ctx.fillText('VD', -13, 14);
    ctx.fillText('AE', 13, -8);
    ctx.fillText('VE', 13, 14);
    ctx.restore();

    ctx.fillStyle = 'rgba(203, 213, 225, 0.75)';
    ctx.font = '500 10.5px system-ui';
    ctx.textAlign = 'left';
    ctx.fillText('Coração (4 câmaras)', cx + 38, cy + 4);
    ctx.textAlign = 'right';
    ctx.fillText(`${currentBpm} bpm`, cx - 38, cy + 4);
  }

  function updateUI(event) {
    if (event?.target === activity) {
      bpm.value = String(PRESETS[activity.value]);
    }
    setSlider(bpm);
    const currentBpm = Number(bpm.value);
    const rpm = Math.round(10 + (currentBpm - 50) * 0.25);
    const flow = (currentBpm * 0.072).toFixed(1).replace('.', ',');

    visual.querySelector('#m-bpm').textContent = `${currentBpm} bpm`;
    visual.querySelector('#m-rpm').textContent = `${rpm} rpm`;
    visual.querySelector('#m-flow').textContent = `${flow} L/min`;

    const badge = visual.querySelector('#circ-mode');
    if (currentBpm >= 135) {
      badge.textContent = 'Esforço intenso';
      badge.className = 'lab-badge lab-badge--warn';
      result.textContent = 'No exercício intenso, músculos consomem mais O₂ e produzem mais CO₂. O coração acelera para transportar gases mais rápido entre alvéolos e tecidos.';
    } else if (currentBpm >= 90) {
      badge.textContent = 'Atividade moderada';
      badge.className = 'lab-badge';
      result.textContent = 'Com o aumento moderado dos batimentos e da respiração, o fluxo arterial entrega mais oxigênio para manter a respiração celular ativa.';
    } else {
      badge.textContent = 'Repouso';
      badge.className = 'lab-badge lab-badge--accent';
      result.textContent = 'O lado direito do coração (AD/VD) bombeia sangue venoso aos pulmões; após a hematose (troca de gases), o lado esquerdo (AE/VE) envia sangue rico em O₂ ao corpo.';
    }

    drawDiagram(currentBpm);
  }

  function animate(now) {
    const dt = lastTime === undefined ? 0 : Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    const currentBpm = Number(bpm.value);
    if (!paused) {
      phase += (currentBpm / 60) * dt;
    }
    drawDiagram(currentBpm);
    if (!paused) rafId = requestAnimationFrame(animate);
  }

  function syncPlayback() {
    cancelAnimationFrame(rafId);
    lastTime = undefined;
    const btn = form.querySelector('[data-circ="pause"]');
    if (btn) {
      btn.setAttribute('aria-pressed', String(paused));
      btn.textContent = paused ? 'Retomar' : 'Pausar';
    }
    if (!paused) rafId = requestAnimationFrame(animate);
    else drawDiagram(Number(bpm.value));
  }

  bind(form, updateUI);
  form.onclick = (event) => {
    if (event.target.closest('[data-circ="pause"]')) {
      paused = !paused;
      syncPlayback();
    }
  };
  form.onreset = (event) => {
    event.preventDefault();
    activity.value = 'rest';
    bpm.value = '68';
    updateUI();
  };

  const stopTheme = onThemeChange(() => drawDiagram(Number(bpm.value)));
  updateUI();
  syncPlayback();

  return () => {
    cancelAnimationFrame(rafId);
    stopTheme();
  };
}

/* ============================================================================
 * 4. Seleção Natural e Genética (9º ano)
 * ========================================================================== */

function naturalSelectionLab({ form, visual, result }) {
  form.innerHTML = `${select('env', 'Cor do ambiente (troncos)', [
    ['light', 'Troncos claros (floresta limpa)'],
    ['dark', 'Troncos escuros (fuligem/poluição)'],
    ['mixed', 'Ambiente misto'],
  ])}
  ${range('initA', 'Frequência inicial do alelo A (%)', 10, 90, 50, 5)}
  <div class="lab-actions">
    <button type="button" class="lab-btn-primary" data-sel="step">+1 geração</button>
    <button type="button" data-sel="auto" aria-pressed="false">Rodar automático</button>
    ${resetButton}
  </div>`;

  const W = 560;
  const ENV_H = 195;
  visual.innerHTML = `
    <div class="lab-caption">
      <strong id="sel-gen">Geração 1</strong>
      <span id="sel-badge" class="lab-badge">Seleção por camuflagem</span>
    </div>
    <canvas id="sel-canvas" width="${W}" height="${ENV_H}" class="bio-canvas" role="img" aria-label="População de mariposas claras e escuras sob predação"></canvas>
    <div class="bio-metrics">
      <div class="bio-metric"><span>Escuros (AA / Aa)</span><strong id="sel-dark">75%</strong></div>
      <div class="bio-metric"><span>Claros (aa)</span><strong id="sel-light">25%</strong></div>
      <div class="bio-metric"><span>Alelo dominante (A)</span><strong id="sel-allele">50%</strong></div>
    </div>
    <canvas id="sel-chart" height="118" class="bio-chart" aria-label="Gráfico da evolução dos fenótipos ao longo das gerações"></canvas>`;

  const canvas = visual.querySelector('#sel-canvas');
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr;
  canvas.height = ENV_H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const chartCanvas = visual.querySelector('#sel-chart');
  const { env, initA } = form.elements;

  let generation = 1;
  let alleleA = 0.5;
  let population = [];
  let history = [];
  let autoTimer = null;
  let rafId = null;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function buildPopulation(freqA) {
    const pop = [];
    for (let i = 0; i < 36; i += 1) {
      const a1 = Math.random() < freqA ? 'A' : 'a';
      const a2 = Math.random() < freqA ? 'A' : 'a';
      const dark = a1 === 'A' || a2 === 'A';
      pop.push({
        genotype: a1 === 'a' && a2 === 'A' ? 'Aa' : `${a1}${a2}`,
        dark,
        x: 28 + Math.random() * (W - 56),
        y: 26 + Math.random() * (ENV_H - 52),
        seed: i * 1.9,
      });
    }
    return pop;
  }

  function recordGen() {
    const darkCount = population.filter((p) => p.dark).length;
    const darkFrac = darkCount / population.length;
    history.push({ gen: generation, darkFrac, alleleA });
    if (history.length > 40) history.shift();
  }

  function nextGeneration() {
    const mode = env.value;
    // Probabilidade de sobrevivência à predação conforme camuflagem no ambiente
    const survDark = mode === 'dark' ? 0.92 : mode === 'light' ? 0.42 : 0.72;
    const survLight = mode === 'light' ? 0.92 : mode === 'dark' ? 0.42 : 0.72;

    const survivors = population.filter((ind) => Math.random() < (ind.dark ? survDark : survLight));
    const pool = survivors.length >= 4 ? survivors : population;

    let countA = 0;
    for (const ind of pool) {
      if (ind.genotype[0] === 'A') countA += 1;
      if (ind.genotype[1] === 'A') countA += 1;
    }
    alleleA = clamp(countA / (pool.length * 2), 0.02, 0.98);
    generation += 1;
    population = buildPopulation(alleleA);
    recordGen();
    updateUI();
  }

  function drawEnvironment(now) {
    const t = reduceMotion.matches ? 0 : now / 1000;
    const mode = env.value;

    if (mode === 'light') {
      ctx.fillStyle = '#d6d3cb';
      ctx.fillRect(0, 0, W, ENV_H);
      ctx.fillStyle = 'rgba(120, 113, 108, 0.14)';
      for (let x = 20; x < W; x += 68) ctx.fillRect(x, 0, 26, ENV_H);
    } else if (mode === 'dark') {
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(0, 0, W, ENV_H);
      ctx.fillStyle = 'rgba(68, 64, 60, 0.35)';
      for (let x = 20; x < W; x += 68) ctx.fillRect(x, 0, 26, ENV_H);
    } else {
      ctx.fillStyle = '#d6d3cb';
      ctx.fillRect(0, 0, W / 2, ENV_H);
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(W / 2, 0, W / 2, ENV_H);
    }

    // Desenha indivíduos (mariposas)
    for (const ind of population) {
      const mx = ind.x + Math.sin(t * 1.4 + ind.seed) * 4;
      const my = ind.y + Math.cos(t * 1.2 + ind.seed) * 3;
      const wing = 1 + Math.sin(t * 5 + ind.seed) * 0.14;

      ctx.save();
      ctx.translate(mx, my);
      ctx.fillStyle = ind.dark ? '#1f2937' : '#f1f5f9';
      ctx.strokeStyle = ind.dark ? '#475569' : '#94a3b8';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(-6, 0, 7.5, 5 * wing, -0.35, 0, Math.PI * 2);
      ctx.ellipse(6, 0, 7.5, 5 * wing, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    if (!reduceMotion.matches) rafId = requestAnimationFrame(drawEnvironment);
  }

  function drawChart() {
    const width = chartCanvas.clientWidth || 520;
    const height = 118;
    chartCanvas.width = Math.round(width * dpr);
    chartCanvas.height = Math.round(height * dpr);
    const c = chartCanvas.getContext('2d');
    if (!c) return;

    const dark = isDarkTheme();
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = dark ? '#101827' : '#f8fafc';
    c.fillRect(0, 0, width, height);

    const pad = 16;
    const pw = width - pad * 2;
    const ph = height - pad * 2;

    c.strokeStyle = dark ? 'rgba(255,255,255,0.08)' : '#e2e8f0';
    c.beginPath();
    c.moveTo(pad, pad + ph / 2);
    c.lineTo(pad + pw, pad + ph / 2);
    c.stroke();

    if (history.length < 2) {
      c.fillStyle = dark ? '#94a3b8' : '#64748b';
      c.font = '500 11px system-ui';
      c.textAlign = 'center';
      c.fillText('Avance gerações para ver a seleção natural atuando nas frequências', width / 2, height / 2);
      return;
    }

    const plot = (getter, color) => {
      c.strokeStyle = color;
      c.lineWidth = 2.4;
      c.beginPath();
      history.forEach((pt, idx) => {
        const px = pad + (idx / (history.length - 1)) * pw;
        const py = pad + ph * (1 - getter(pt));
        if (idx === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      });
      c.stroke();
    };

    plot((pt) => pt.darkFrac, '#a855f7');
    plot((pt) => 1 - pt.darkFrac, '#38bdf8');
  }

  function updateUI() {
    setSlider(initA);
    const darkFrac = population.filter((p) => p.dark).length / population.length;
    visual.querySelector('#sel-gen').textContent = `Geração ${generation}`;
    visual.querySelector('#sel-dark').textContent = percent(darkFrac);
    visual.querySelector('#sel-light').textContent = percent(1 - darkFrac);
    visual.querySelector('#sel-allele').textContent = percent(alleleA);

    const envText = env.value === 'dark'
      ? 'Nos troncos escuros, indivíduos escuros (AA/Aa) ficam camuflados e sobrevivem mais, aumentando a frequência do alelo A.'
      : env.value === 'light'
        ? 'Nos troncos claros, indivíduos claros (aa) escapam melhor dos predadores, reduzindo gradualmente o alelo A na população.'
        : 'No ambiente misto, ambos os fenótipos encontram refúgio e a população mantém maior diversidade genética.';
    result.textContent = `Geração ${generation}: ${percent(darkFrac)} escuros (AA/Aa) e ${percent(1 - darkFrac)} claros (aa). ${envText}`;
    drawChart();
  }

  function stopAuto() {
    if (autoTimer) {
      clearInterval(autoTimer);
      autoTimer = null;
    }
    const btn = form.querySelector('[data-sel="auto"]');
    if (btn) {
      btn.setAttribute('aria-pressed', 'false');
      btn.textContent = 'Rodar automático';
    }
  }

  function resetAll() {
    stopAuto();
    generation = 1;
    alleleA = Number(initA.value) / 100;
    population = buildPopulation(alleleA);
    history = [];
    recordGen();
    updateUI();
  }

  form.oninput = (event) => {
    if (event.target === initA) {
      resetAll();
    } else {
      updateUI();
    }
  };
  form.onclick = (event) => {
    const btn = event.target.closest('[data-sel]');
    if (!btn) return;
    if (btn.dataset.sel === 'step') {
      nextGeneration();
    } else if (btn.dataset.sel === 'auto') {
      if (autoTimer) {
        stopAuto();
      } else {
        autoTimer = setInterval(nextGeneration, 650);
        btn.setAttribute('aria-pressed', 'true');
        btn.textContent = 'Pausar automático';
      }
    }
  };
  form.onreset = (event) => {
    event.preventDefault();
    env.value = 'light';
    initA.value = '50';
    resetAll();
  };

  const stopTheme = onThemeChange(drawChart);
  resetAll();
  drawEnvironment(performance.now());

  return () => {
    stopAuto();
    cancelAnimationFrame(rafId);
    stopTheme();
  };
}

export const bioPractices = {
  'celula-animal-vegetal': { start: cellsLab },
  'ecossistema-cadeia-alimentar': { start: ecosystemLab },
  'sistema-circulatorio': { start: circulatoryLab },
  'selecao-natural-genetica': { start: naturalSelectionLab },
};
