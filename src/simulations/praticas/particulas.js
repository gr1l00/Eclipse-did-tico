import { isDarkTheme, onThemeChange } from '../../shared/ui/theme.js';
import {
  createSafeResizeObserver,
  ensureRoundRectPolyfill,
  syncCanvasResolution,
} from '../../shared/ui/canvasDpr.js';
import {
  getQualityProfile,
  isLightMode,
  isReducedMotion,
  onPerfChange,
} from '../../shared/ui/performanceTier.js';
import { isWebGL2Available } from '../../shared/ui/webgl.js';
import { bind, clamp, fmt, range, resetButton, select, setSlider } from './ui.js';

const SUBSTANCES = {
  water: {
    name: 'Água (H₂O)',
    mp: 0,
    bp: 100,
    min: -30,
    max: 140,
    initial: 25,
    solidFloats: true,
    solidStyle: 'ice',
    presets: [
      [-20, '−20 °C (Gelo)'],
      [0, '0 °C (Fusão)'],
      [25, '25 °C (Líquido)'],
      [100, '100 °C (Ebulição)'],
      [120, '120 °C (Vapor)'],
    ],
    notes: {
      solid: 'Abaixo de 0 °C, a água forma gelo: um retículo hexagonal aberto (por ligações de hidrogênio) no qual as moléculas vibram em posições fixas. Por ser mais aberto, o gelo é menos denso que a água líquida.',
      melting: 'A 0 °C (1 atm), o cubo de gelo e a água líquida coexistem — e o gelo flutua! Durante a fusão, a energia fornecida rompe parte da rede cristalina sem elevar a temperatura.',
      liquid: 'As partículas ficam próximas, mas deslizam continuamente umas sobre as outras. O líquido tem volume definido e assume o formato do recipiente.',
      boiling: 'A 100 °C (1 atm), líquido e vapor coexistem no patamar de ebulição. As partículas mais energéticas vencem as atrações e escapam como gás.',
      gas: 'Acima de 100 °C, as moléculas do vapor de água movem-se rapidamente em todas as direções, muito mais afastadas, ocupando todo o volume do recipiente.',
    },
  },
  ethanol: {
    name: 'Álcool etílico / Etanol (C₂H₅OH)',
    mp: -114,
    bp: 78,
    min: -140,
    max: 115,
    initial: 25,
    solidFloats: false,
    solidStyle: 'crystal',
    presets: [
      [-130, '−130 °C (Sólido)'],
      [-114, '−114 °C (Fusão)'],
      [25, '25 °C (Líquido)'],
      [78, '78 °C (Ebulição)'],
      [100, '100 °C (Gasoso)'],
    ],
    notes: {
      solid: 'Abaixo de −114 °C, o etanol solidifica em um bloco compacto com partículas vibrando em posições organizadas.',
      melting: 'A −114 °C, etanol sólido e líquido coexistem. Diferente da água, o etanol sólido é mais denso e fica no fundo.',
      liquid: 'Entre −114 °C e 78 °C (inclusive a 25 °C), o etanol é líquido — suas moléculas escorregam com facilidade umas sobre as outras.',
      boiling: 'A 78 °C (1 atm), o etanol entra em ebulição bem abaixo da água (100 °C), o que permite separá-los por destilação.',
      gas: 'Acima de 78 °C, o vapor de etanol preenche todo o recipiente com grande agitação térmica.',
    },
  },
  acetone: {
    name: 'Acetona (C₃H₆O)',
    mp: -95,
    bp: 56,
    min: -120,
    max: 90,
    initial: 25,
    solidFloats: false,
    solidStyle: 'crystal',
    presets: [
      [-110, '−110 °C (Sólido)'],
      [-95, '−95 °C (Fusão)'],
      [25, '25 °C (Líquido)'],
      [56, '56 °C (Ebulição)'],
      [75, '75 °C (Gasoso)'],
    ],
    notes: {
      solid: 'Abaixo de −95 °C, a acetona forma um sólido cristalino rígido com baixa agitação térmica.',
      melting: 'A −95 °C, o bloco sólido de acetona funde gradualmente mantendo a temperatura constante.',
      liquid: 'À temperatura ambiente (25 °C), a acetona é um líquido bastante volátil porque suas atrações intermoleculares são mais fracas que as da água.',
      boiling: 'A apenas 56 °C (1 atm), a acetona já entra em ebulição — por isso evapora tão rápido na pele.',
      gas: 'Acima de 56 °C, as moléculas de acetona movem-se livremente na fase gasosa.',
    },
  },
  oxygen: {
    name: 'Oxigênio (O₂)',
    mp: -219,
    bp: -183,
    min: -240,
    max: 40,
    initial: 25,
    solidFloats: false,
    solidStyle: 'cryo',
    presets: [
      [-230, '−230 °C (Sólido)'],
      [-219, '−219 °C (Fusão)'],
      [-200, '−200 °C (Líquido)'],
      [-183, '−183 °C (Ebulição)'],
      [25, '25 °C (Gasoso)'],
    ],
    notes: {
      solid: 'Somente em temperaturas criogênicas (abaixo de −219 °C) o oxigênio forma um sólido cristalino azulado.',
      melting: 'A −219 °C, o oxigênio sólido funde no patamar de fusão formando oxigênio líquido.',
      liquid: 'Entre −219 °C e −183 °C, o oxigênio existe como líquido azul-claro (guardado em tanques criogênicos de hospitais e usado em foguetes).',
      boiling: 'A −183 °C, o oxigênio líquido entra em ebulição e vaporiza rapidamente.',
      gas: 'À temperatura ambiente (25 °C), o oxigênio já está muito acima do ponto de ebulição (−183 °C) — por isso é um gás no ar que respiramos.',
    },
  },
  mercury: {
    name: 'Mercúrio (Hg)',
    mp: -39,
    bp: 357,
    min: -70,
    max: 420,
    initial: 25,
    solidFloats: false,
    solidStyle: 'metal',
    presets: [
      [-55, '−55 °C (Sólido)'],
      [-39, '−39 °C (Fusão)'],
      [25, '25 °C (Líquido)'],
      [357, '357 °C (Ebulição)'],
      [390, '390 °C (Gasoso)'],
    ],
    notes: {
      solid: 'Abaixo de −39 °C, o mercúrio solidifica formando um bloco metálico prateado rígido.',
      melting: 'A −39 °C, o mercúrio sólido funde — um ponto de fusão baixíssimo para um metal.',
      liquid: 'Entre −39 °C e 357 °C, o mercúrio é o único metal líquido à temperatura ambiente (25 °C), muito citado em termômetros antigos.',
      boiling: 'A 357 °C (1 atm), o mercúrio entra em ebulição no patamar de mudança de estado.',
      gas: 'Acima de 357 °C, os átomos de mercúrio formam vapor metálico preenchendo toda a câmara.',
    },
  },
  salt: {
    name: 'Sal de cozinha (NaCl)',
    mp: 801,
    bp: 1465,
    min: 20,
    max: 1650,
    initial: 25,
    step: 1,
    solidFloats: false,
    solidStyle: 'salt',
    presets: [
      [25, '25 °C (Sólido)'],
      [801, '801 °C (Fusão)'],
      [1100, '1100 °C (Líquido)'],
      [1465, '1465 °C (Ebulição)'],
      [1580, '1580 °C (Gasoso)'],
    ],
    notes: {
      solid: 'Da temperatura ambiente até pouco abaixo de 801 °C, o sal de cozinha (NaCl) forma cristais cúbicos rígidos mantidos por fortes ligações iônicas.',
      melting: 'Somente a 801 °C o sal puro atinge o ponto de fusão e começa a derreter em sal fundido (diferente de dissolver na água!).',
      liquid: 'Entre 801 °C e 1464 °C, o NaCl fundido é um líquido incandescente com íons móveis.',
      boiling: 'A 1465 °C, o cloreto de sódio líquido entra em ebulição mantendo a temperatura constante no patamar.',
      gas: 'Acima de 1465 °C, as partículas se dispersam em estado gasoso de altíssima energia.',
    },
  },
  iron: {
    name: 'Ferro (Fe)',
    mp: 1538,
    bp: 2862,
    min: 20,
    max: 3200,
    initial: 25,
    step: 1,
    solidFloats: false,
    solidStyle: 'metal',
    presets: [
      [25, '25 °C (Sólido)'],
      [1538, '1538 °C (Fusão)'],
      [2000, '2000 °C (Líquido)'],
      [2862, '2862 °C (Ebulição)'],
      [3050, '3050 °C (Gasoso)'],
    ],
    notes: {
      solid: 'Da temperatura ambiente até 1537 °C, o ferro mantém uma rede metálica rígida; aquecê-lo aumenta a vibração dos átomos no bloco.',
      melting: 'A 1538 °C, o ferro atinge o ponto de fusão: a rede metálica se desfaz gradualmente mantendo a temperatura constante.',
      liquid: 'Entre 1538 °C e 2861 °C, o ferro fundido flui como líquido incandescente, com átomos muito próximos mas móveis.',
      boiling: 'A 2862 °C, o ferro líquido vaporiza no patamar de ebulição.',
      gas: 'Acima de 2862 °C, átomos de ferro gasoso dispersam-se rapidamente por todo o espaço.',
    },
  },
};

const PHASE_LABELS = {
  solid: 'Sólido',
  melting: 'Fusão (Sólido + Líquido)',
  liquid: 'Líquido',
  boiling: 'Ebulição (Líquido + Gás)',
  gas: 'Gasoso',
};

function phaseAt(temperature, sub) {
  if (temperature < sub.mp) return 'solid';
  if (temperature === sub.mp) return 'melting';
  if (temperature < sub.bp) return 'liquid';
  return temperature === sub.bp ? 'boiling' : 'gas';
}

const W = 560;
const H = 290;
const CHAMBER_X = 76;
const CHAMBER_Y = 14;
const CHAMBER_W = W - CHAMBER_X - 16;
const CHAMBER_H = H - 28;

function createParticlesState() {
  return Array.from({ length: 42 }, (_, i) => {
    const angle = (i * 2.39996) % (Math.PI * 2);
    return {
      x: CHAMBER_X + 26 + ((i * 53) % (CHAMBER_W - 52)),
      y: CHAMBER_Y + CHAMBER_H - 26 - ((i * 29) % 110),
      vx: Math.cos(angle) * 65,
      vy: Math.sin(angle) * 65,
      seed: i * 1.37,
    };
  });
}

function particleColor(normT, isSolid, isGas) {
  if (isSolid) return '#7dd3fc';
  if (isGas) {
    return normT > 0.85 ? '#fb923c' : '#f59e0b';
  }
  return normT > 0.5 ? '#38bdf8' : '#60a5fa';
}

function drawThermometer(ctx, temperature, sub, dark) {
  const tx = 36;
  const topY = 26;
  const botY = H - 46;
  const tubeH = botY - topY;
  const norm = clamp((temperature - sub.min) / (sub.max - sub.min), 0, 1);

  ctx.fillStyle = dark ? '#1e293b' : '#e2e8f0';
  ctx.beginPath();
  ctx.roundRect(tx - 6, topY, 12, tubeH + 8, 6);
  ctx.fill();

  const fillH = Math.max(4, norm * tubeH);
  const col = norm < 0.35 ? '#38bdf8' : norm < 0.72 ? '#f59e0b' : '#ef4444';
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.roundRect(tx - 4, botY - fillH, 8, fillH + 8, 4);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(tx, botY + 14, 12, 0, Math.PI * 2);
  ctx.fill();

  const marks = [
    [sub.mp, 'PF'],
    [sub.bp, 'PE'],
  ];
  ctx.font = '600 9.5px -apple-system, BlinkMacSystemFont, Inter Variable, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (const [val, lbl] of marks) {
    const mNorm = clamp((val - sub.min) / (sub.max - sub.min), 0, 1);
    const my = botY - mNorm * tubeH;
    ctx.strokeStyle = dark ? '#94a3b8' : '#475569';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(tx + 7, my);
    ctx.lineTo(tx + 14, my);
    ctx.stroke();
    ctx.fillStyle = dark ? '#cbd5e1' : '#334155';
    ctx.fillText(lbl, tx + 16, my);
  }

  ctx.fillStyle = dark ? '#f1f5f9' : '#0f172a';
  ctx.font = '700 11px -apple-system, BlinkMacSystemFont, Inter Variable, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${fmt(temperature)} °C`, tx, 14);
}

function drawHeatingCurve(canvas, temperature, phase, sub) {
  if (!canvas) return;
  const width = canvas.clientWidth || 520;
  const height = 104;
  ensureRoundRectPolyfill();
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
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  ctx.fillStyle = dark ? '#101827' : '#f8fafc';
  ctx.fillRect(0, 0, width, height);

  const padL = 48;
  const padR = 16;
  const padT = 16;
  const padB = 22;
  const pw = Math.max(20, width - padL - padR);
  const ph = height - padT - padB;

  const yOf = (temp) => padT + ph * (1 - clamp((temp - sub.min) / (sub.max - sub.min), 0, 1));
  const xOf = (u) => padL + u * pw;

  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.16)' : '#cbd5e1';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(padL, padT);
  ctx.lineTo(padL, padT + ph);
  ctx.lineTo(padL + pw, padT + ph);
  ctx.stroke();

  const pts = [
    [0, sub.min],
    [0.18, sub.mp],
    [0.36, sub.mp],
    [0.62, sub.bp],
    [0.82, sub.bp],
    [1, sub.max],
  ];

  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.1)' : '#e2e8f0';
  ctx.setLineDash([4, 4]);
  ctx.font = '500 9.5px -apple-system, BlinkMacSystemFont, Inter Variable, system-ui, sans-serif';
  ctx.fillStyle = dark ? '#94a3b8' : '#64748b';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (const val of [sub.mp, sub.bp]) {
    const py = yOf(val);
    ctx.beginPath();
    ctx.moveTo(padL, py);
    ctx.lineTo(padL + pw, py);
    ctx.stroke();
    ctx.fillText(`${val} °C`, padL - 5, py);
  }
  ctx.setLineDash([]);

  ctx.strokeStyle = dark ? '#60a5fa' : '#0067ce';
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach(([u, temp], idx) => {
    const px = xOf(u);
    const py = yOf(temp);
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();

  let curU;
  if (phase === 'solid') {
    const ratio = (temperature - sub.min) / Math.max(1, sub.mp - sub.min);
    curU = ratio * 0.18;
  } else if (phase === 'melting') {
    curU = 0.27;
  } else if (phase === 'liquid') {
    const ratio = (temperature - sub.mp) / Math.max(1, sub.bp - sub.mp);
    curU = 0.36 + ratio * 0.26;
  } else if (phase === 'boiling') {
    curU = 0.72;
  } else {
    const ratio = (temperature - sub.bp) / Math.max(1, sub.max - sub.bp);
    curU = 0.82 + ratio * 0.18;
  }

  const cx = xOf(curU);
  const cy = yOf(temperature);
  ctx.fillStyle = dark ? '#101827' : '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = dark ? '#94a3b8' : '#64748b';
  ctx.font = '500 9.5px -apple-system, BlinkMacSystemFont, Inter Variable, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('Energia térmica fornecida →', padL + pw / 2, padT + ph + 6);
  ctx.fillText('Fusão', xOf(0.27), Math.max(2, yOf(sub.mp) - 13));
  ctx.fillText('Ebulição', xOf(0.72), Math.max(2, yOf(sub.bp) - 13));
}

export function particles({ form, visual, result, example }) {
  const can3D = isWebGL2Available();
  let renderMode = (getQualityProfile().prefer2D || !can3D) ? '2d' : '3d';
  let subKey = 'water';
  let sub = SUBSTANCES[subKey];
  const state = createParticlesState();
  let paused = isReducedMotion();

  function buildForm() {
    form.innerHTML = `${select('renderMode', 'Visualização', [
      ['3d', '3D · Câmara de vidro'],
      ['2d', '2D · Termômetro + Câmara'],
    ])}
      ${select('substance', 'Substância', Object.entries(SUBSTANCES).map(([k, s]) => [k, s.name]))}
      ${range('temperature', 'Temperatura (°C)', sub.min, sub.max, sub.initial, sub.step || 1)}
      <div class="lab-actions" id="temp-presets">
        ${sub.presets.map(([temp, label]) => `<button type="button" data-temperature="${temp}">${label}</button>`).join('')}
      </div>
      <div class="lab-actions" style="margin-top:0.55rem">
        <button type="button" data-action="pause" aria-pressed="${paused}">${paused ? 'Retomar' : 'Pausar'}</button>
        ${resetButton}
      </div>`;
    form.elements.renderMode.value = renderMode;
    form.elements.substance.value = subKey;
  }

  buildForm();

  visual.innerHTML = `
    <div class="lab-caption">
      <strong id="phase-name"></strong>
      <span id="sub-badge" class="lab-badge"></span>
    </div>
    <p id="part-fallback-note" class="lab-fallback-note" role="status" hidden></p>
    <div id="part-3d-host" style="width:100%;height:310px;border-radius:10px;overflow:hidden;cursor:grab"></div>
    <p id="part-3d-hint" class="lab-note">Arraste para girar a câmara de vidro em 3D e observe o retículo cristalino e a agitação térmica.</p>
    <canvas id="particle-view" width="${W}" height="${H}" hidden role="img" aria-label="Simulação das partículas e termômetro" aria-describedby="result"></canvas>
    <div class="heating-curve-wrap">
      <div class="lab-caption"><span>Curva de aquecimento (1 atm)</span><span id="kinetic-readout"></span></div>
      <canvas id="heating-curve" height="104" aria-label="Curva de aquecimento mostrando os patamares de fusão e ebulição"></canvas>
    </div>
    <p id="part-model-note" class="lab-note"></p>`;

  const host3D = visual.querySelector('#part-3d-host');
  const hint3D = visual.querySelector('#part-3d-hint');
  const fallbackNote = visual.querySelector('#part-fallback-note');
  const canvas = visual.querySelector('#particle-view');
  const ctx = canvas.getContext('2d');
  const curveCanvas = visual.querySelector('#heating-curve');

  function syncCanvas() {
    syncCanvasResolution(canvas, ctx, W, H, { minScale: 1 });
  }
  syncCanvas();

  function setFallbackMessage(text) {
    if (!fallbackNote) return;
    if (text) {
      fallbackNote.textContent = text;
      fallbackNote.hidden = false;
    } else {
      fallbackNote.textContent = '';
      fallbackNote.hidden = true;
    }
  }

  if (!can3D) {
    setFallbackMessage('WebGL 2 indisponível neste dispositivo — visualização em modo 2D leve.');
  } else if (isLightMode()) {
    setFallbackMessage('Modo leve ativo — iniciando em 2D (você pode alternar para 3D quando quiser).');
  }

  let frame = null;
  let lastTime;
  let elapsed = 0;
  let temperature = sub.initial;
  let phase = phaseAt(temperature, sub);
  let part3d = null;
  let part3dLoading = false;
  let disposed = false;

  function sync3DState() {
    if (!part3d) return;
    const normT = clamp((temperature - sub.min) / (sub.max - sub.min), 0, 1);
    part3d.update({ phase, normT, solidFloats: sub.solidFloats, solidStyle: sub.solidStyle || 'ice', paused });
  }

  function fallbackTo2D(message) {
    if (disposed) return;
    if (part3d) {
      part3d.dispose();
      part3d = null;
    }
    renderMode = '2d';
    if (form.elements.renderMode) form.elements.renderMode.value = '2d';
    setFallbackMessage(message);
    update();
  }

  async function ensurePart3D() {
    if (!isWebGL2Available()) {
      fallbackTo2D('WebGL 2 indisponível neste navegador — exibindo câmara de partículas em 2D.');
      return;
    }
    if (part3d) {
      part3d.setActive(true);
      sync3DState();
      return;
    }
    if (part3dLoading || disposed) return;
    part3dLoading = true;
    try {
      const mod = await import('./particles3d.js');
      if (disposed) return;
      part3d = mod.mountParticles3D(host3D, {
        onContextLost: () => {
          fallbackTo2D('O contexto gráfico 3D foi perdido — alternado automaticamente para 2D.');
        },
      });
      if (renderMode !== '3d') {
        part3d.setActive(false);
        return;
      }
      setFallbackMessage('');
      sync3DState();
    } catch {
      fallbackTo2D('Não foi possível iniciar o modo 3D neste dispositivo — exibindo em 2D.');
    } finally {
      part3dLoading = false;
    }
  }

  function stepAndDraw(dt) {
    const dark = isDarkTheme();
    const normT = clamp((temperature - sub.min) / (sub.max - sub.min), 0, 1);
    const speedScale = 0.45 + normT * 2.1;

    ctx.fillStyle = dark ? '#0b1220' : '#f1f5f9';
    ctx.fillRect(0, 0, W, H);

    drawThermometer(ctx, temperature, sub, dark);

    ctx.fillStyle = dark ? '#0f1b30' : '#0f1c31';
    ctx.beginPath();
    ctx.roundRect(CHAMBER_X, CHAMBER_Y, CHAMBER_W, CHAMBER_H, 10);
    ctx.fill();

    const waterline = phase === 'boiling' ? CHAMBER_Y + 148 : CHAMBER_Y + 114;
    if (phase === 'liquid' || phase === 'melting' || phase === 'boiling') {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(CHAMBER_X, CHAMBER_Y, CHAMBER_W, CHAMBER_H, 10);
      ctx.clip();
      ctx.fillStyle = 'rgba(29, 78, 137, 0.45)';
      ctx.fillRect(CHAMBER_X, waterline, CHAMBER_W, CHAMBER_Y + CHAMBER_H - waterline);
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.32)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let px = CHAMBER_X; px <= CHAMBER_X + CHAMBER_W; px += 12) {
        const wy = waterline + Math.sin(elapsed * 2.5 + px * 0.05) * 1.8;
        if (px === CHAMBER_X) ctx.moveTo(px, wy);
        else ctx.lineTo(px, wy);
      }
      ctx.stroke();
      ctx.restore();
    }

    const solidCoords = [];
    for (let i = 0; i < state.length; i += 1) {
      const p = state[i];
      const isSolid = phase === 'solid' || (phase === 'melting' && i < 18);
      const isGas = phase === 'gas' || (phase === 'boiling' && i < 20);

      if (isSolid) {
        const cols = phase === 'melting' ? 6 : 7;
        const col = i % cols;
        const row = Math.floor(i / cols);
        const hexShift = sub.solidFloats && row % 2 === 1 ? 16 : 0;
        const spacingX = sub.solidFloats ? 36 : 30;
        const spacingY = sub.solidFloats ? 30 : 26;
        const baseX = phase === 'melting'
          ? CHAMBER_X + 34
          : CHAMBER_X + (CHAMBER_W - (cols - 1) * spacingX) / 2;
        const baseY = phase === 'melting'
          ? (sub.solidFloats ? waterline - 20 : CHAMBER_Y + CHAMBER_H - 76)
          : CHAMBER_Y + CHAMBER_H - 16 - (Math.ceil(state.length / cols) - 1 - row) * spacingY;

        const vibAmp = 1.1 + normT * 3.4;
        p.x = baseX + col * spacingX + hexShift + Math.sin(elapsed * (6 + normT * 8) + p.seed) * vibAmp;
        p.y = baseY + (phase === 'melting' ? row * (spacingY - 4) : 0) + Math.cos(elapsed * (6 + normT * 8) + p.seed * 1.3) * vibAmp;
        solidCoords.push({ x: p.x, y: p.y });
      } else {
        const topBound = isGas ? CHAMBER_Y + 10 : waterline + 10;
        const botBound = isGas && phase === 'boiling' ? waterline - 10 : CHAMBER_Y + CHAMBER_H - 10;
        const leftBound = CHAMBER_X + 10;
        const rightBound = CHAMBER_X + CHAMBER_W - 10;

        const rate = isGas ? 1.85 : 0.65;
        if (!paused && dt > 0) {
          p.x += p.vx * speedScale * rate * dt;
          p.y += p.vy * speedScale * rate * dt;
        }
        if (p.x < leftBound) { p.x = leftBound; p.vx = Math.abs(p.vx); }
        if (p.x > rightBound) { p.x = rightBound; p.vx = -Math.abs(p.vx); }
        if (p.y < topBound) { p.y = topBound; p.vy = Math.abs(p.vy); }
        if (p.y > botBound) { p.y = botBound; p.vy = -Math.abs(p.vy); }
      }
    }

    if (solidCoords.length > 1) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const sc of solidCoords) {
        if (sc.x < minX) minX = sc.x;
        if (sc.x > maxX) maxX = sc.x;
        if (sc.y < minY) minY = sc.y;
        if (sc.y > maxY) maxY = sc.y;
      }
      const pad = 16;
      const bx = minX - pad;
      const by = minY - pad;
      const bw = maxX - minX + pad * 2;
      const bh = maxY - minY + pad * 2;
      const st = sub.solidStyle || 'ice';

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, st === 'salt' ? 6 : 12);
      const blockGrad = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
      if (st === 'ice' || st === 'cryo') {
        blockGrad.addColorStop(0, 'rgba(186, 230, 253, 0.34)');
        blockGrad.addColorStop(0.5, 'rgba(125, 211, 252, 0.22)');
        blockGrad.addColorStop(1, 'rgba(56, 189, 248, 0.30)');
      } else if (st === 'metal') {
        blockGrad.addColorStop(0, 'rgba(203, 213, 225, 0.34)');
        blockGrad.addColorStop(1, 'rgba(100, 116, 139, 0.28)');
      } else if (st === 'salt') {
        blockGrad.addColorStop(0, 'rgba(248, 250, 252, 0.32)');
        blockGrad.addColorStop(1, 'rgba(203, 213, 225, 0.22)');
      } else {
        blockGrad.addColorStop(0, 'rgba(165, 243, 252, 0.28)');
        blockGrad.addColorStop(1, 'rgba(99, 102, 241, 0.20)');
      }
      ctx.fillStyle = blockGrad;
      ctx.fill();

      ctx.save();
      ctx.clip();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.beginPath();
      ctx.moveTo(bx + bw * 0.12, by);
      ctx.lineTo(bx + bw * 0.34, by);
      ctx.lineTo(bx + bw * 0.08, by + bh);
      ctx.lineTo(bx - bw * 0.06, by + bh);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(bx + bw * 0.52, by);
      ctx.lineTo(bx + bw * 0.62, by);
      ctx.lineTo(bx + bw * 0.38, by + bh);
      ctx.lineTo(bx + bw * 0.28, by + bh);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = st === 'metal' ? 'rgba(226, 232, 240, 0.65)' : 'rgba(186, 230, 253, 0.72)';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.fillStyle = 'rgba(224, 242, 254, 0.9)';
      ctx.font = '600 10px -apple-system, BlinkMacSystemFont, Inter Variable, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const solidLabel = subKey === 'water'
        ? (phase === 'melting' ? 'Gelo flutuando' : 'Bloco de gelo')
        : (st === 'salt' ? 'Cristal de sal' : st === 'metal' ? 'Bloco metálico' : 'Bloco sólido');
      ctx.fillText(solidLabel, bx + 8, by + 6);
      ctx.restore();

      // Ligações cristalinas agrupadas em 1 único beginPath()/stroke()
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.36)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 0; i < solidCoords.length; i += 1) {
        for (let j = i + 1; j < solidCoords.length; j += 1) {
          const dx = solidCoords[i].x - solidCoords[j].x;
          const dy = solidCoords[i].y - solidCoords[j].y;
          if (dx * dx + dy * dy < 44 * 44) {
            ctx.moveTo(solidCoords[i].x, solidCoords[i].y);
            ctx.lineTo(solidCoords[j].x, solidCoords[j].y);
          }
        }
      }
      ctx.stroke();
    }

    for (let i = 0; i < state.length; i += 1) {
      const p = state[i];
      const isSolid = phase === 'solid' || (phase === 'melting' && i < 18);
      const isGas = phase === 'gas' || (phase === 'boiling' && i < 20);
      const col = particleColor(normT, isSolid, isGas);

      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.arc(p.x - 1.8, p.y - 1.8, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = dark ? 'rgba(148,163,184,0.3)' : 'rgba(15,23,42,0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(CHAMBER_X, CHAMBER_Y, CHAMBER_W, CHAMBER_H, 10);
    ctx.stroke();
  }

  function stop2DLoop() {
    if (frame !== null) {
      cancelAnimationFrame(frame);
      frame = null;
    }
    lastTime = undefined;
  }

  function animate(now) {
    frame = null;
    if (disposed || renderMode === '3d' || paused || document.hidden) return;
    const dt = lastTime === undefined ? 0 : Math.min(0.05, (now - lastTime) / 1000);
    elapsed += dt;
    lastTime = now;
    stepAndDraw(dt);
    frame = requestAnimationFrame(animate);
  }

  function playback() {
    stop2DLoop();
    const pauseBtn = form.querySelector('[data-action="pause"]');
    if (pauseBtn) {
      pauseBtn.setAttribute('aria-pressed', String(paused));
      pauseBtn.textContent = paused ? 'Retomar' : 'Pausar';
    }
    sync3DState();
    if (renderMode === '2d') {
      if (!paused && !document.hidden) {
        frame = requestAnimationFrame(animate);
      } else {
        stepAndDraw(0);
      }
    }
  }

  function update(event) {
    if (event?.target === form.elements.renderMode) {
      renderMode = form.elements.renderMode.value;
    }
    if (event?.target === form.elements.substance) {
      subKey = form.elements.substance.value;
      sub = SUBSTANCES[subKey];
      buildForm();
      bindHandlers();
    }
    const slider = form.elements.temperature;
    temperature = Number(slider.value);
    phase = phaseAt(temperature, sub);
    setSlider(slider);

    const is3D = renderMode === '3d';
    host3D.hidden = !is3D;
    hint3D.hidden = !is3D;
    canvas.hidden = is3D;

    visual.querySelector('#phase-name').textContent = PHASE_LABELS[phase];
    visual.querySelector('#sub-badge').textContent = `${sub.name} · ${fmt(temperature)} °C`;
    const agitation = phase === 'solid' ? 'Agitação baixa (vibração fixa)'
      : phase === 'melting' ? 'Fusão: temperatura constante no patamar'
      : phase === 'liquid' ? 'Agitação média (deslizamento)'
      : phase === 'boiling' ? 'Ebulição: temperatura constante no patamar'
      : 'Agitação alta (movimento livre)';
    visual.querySelector('#kinetic-readout').textContent = agitation;
    const modelNote = visual.querySelector('#part-model-note');
    if (modelNote) {
      modelNote.textContent = subKey === 'water'
        ? 'Modelo submicroscópico esquemático (fora de escala). Na água, o gelo forma uma rede hexagonal aberta e menos densa que o líquido.'
        : 'Modelo submicroscópico esquemático (fora de escala).';
    }
    result.textContent = sub.notes[phase];

    drawHeatingCurve(curveCanvas, temperature, phase, sub);
    if (is3D) {
      stop2DLoop();
      ensurePart3D();
    } else {
      part3d?.setActive(false);
      syncCanvas();
      playback();
    }
  }

  function bindHandlers() {
    bind(form, update);
    form.onclick = (event) => {
      const pauseBtn = event.target.closest('[data-action="pause"]');
      if (pauseBtn) {
        paused = !paused;
        playback();
        return;
      }
      const presetBtn = event.target.closest('[data-temperature]');
      if (presetBtn) {
        form.elements.temperature.value = presetBtn.dataset.temperature;
        update();
      }
    };
    form.onreset = (event) => {
      event.preventDefault();
      renderMode = (getQualityProfile().prefer2D || !isWebGL2Available()) ? '2d' : '3d';
      subKey = 'water';
      sub = SUBSTANCES.water;
      buildForm();
      bindHandlers();
      update();
    };
  }

  bindHandlers();
  example.onclick = () => {
    subKey = 'water';
    sub = SUBSTANCES.water;
    buildForm();
    bindHandlers();
    form.elements.temperature.value = '100';
    update();
  };

  const onVisibilityChange = () => {
    if (document.hidden) {
      stop2DLoop();
    } else if (renderMode === '2d' && !paused) {
      playback();
    }
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  const canvasRo = createSafeResizeObserver(canvas, () => {
    if (renderMode === '2d' && canvas.clientWidth > 0) {
      syncCanvas();
      stepAndDraw(0);
    }
  });
  const curveRo = createSafeResizeObserver(curveCanvas, () => {
    if (curveCanvas.clientWidth > 0) drawHeatingCurve(curveCanvas, temperature, phase, sub);
  });

  const stopTheme = onThemeChange(() => {
    drawHeatingCurve(curveCanvas, temperature, phase, sub);
    if (renderMode === '2d') stepAndDraw(0);
  });

  const stopPerf = onPerfChange(() => {
    drawHeatingCurve(curveCanvas, temperature, phase, sub);
    if (renderMode === '2d') {
      syncCanvas();
      stepAndDraw(0);
    }
  });

  update();
  playback();

  return () => {
    disposed = true;
    stop2DLoop();
    document.removeEventListener('visibilitychange', onVisibilityChange);
    canvasRo.disconnect();
    curveRo.disconnect();
    part3d?.dispose();
    stopTheme();
    stopPerf();
  };
}
