import { onThemeChange } from '../../shared/ui/theme.js';
import { setMathText } from '../../shared/ui/mathText.js';
import { createSafeResizeObserver, syncCanvasResolution } from '../../shared/ui/canvasDpr.js';
import {
  getQualityProfile,
  isLightMode,
  isReducedMotion,
  onPerfChange,
} from '../../shared/ui/performanceTier.js';
import { isWebGL2Available } from '../../shared/ui/webgl.js';
import { bind, clamp, fieldWrap, fmt, range, resetButton, select, setSlider } from './ui.js';
import './fisica.css';

/* ============================================================================
 * 1. Óptica e Lentes Corretivas (6º ano)
 * ========================================================================== */

function opticsLab({ form, visual, result }) {
  form.innerHTML = `${select('condition', 'Condição do olho', [
    ['normal', 'Olho normal (emétrope)'],
    ['myopia', 'Miopia (foco antes da retina)'],
    ['hyperopia', 'Hipermetropia (foco após a retina)'],
  ])}
  ${select('lens', 'Lente corretiva', [
    ['none', 'Sem lente'],
    ['diverging', 'Divergente (bicôncava −)'],
    ['converging', 'Convergente (biconvexa +)'],
  ])}
  ${range('power', 'Grau da lente (dioptrias)', 0.5, 4, 2, 0.5)}
  ${resetButton}`;

  const W = 560;
  const H = 290;
  visual.innerHTML = `
    <div class="lab-caption">
      <strong>Formação da imagem na retina</strong>
      <span id="opt-status" class="lab-badge lab-badge--accent">Imagem nítida</span>
    </div>
    <canvas id="opt-canvas" width="${W}" height="${H}" class="phys-canvas" role="img" aria-label="Corte esquemático do olho humano com lente corretiva e raios luminosos"></canvas>
    <p class="lab-note">Raios paralelos vindos de um objeto distante precisam convergir exatamente sobre a retina para que a imagem fique nítida.</p>`;

  const canvas = visual.querySelector('#opt-canvas');
  const ctx = canvas.getContext('2d');
  const syncCanvas = () => syncCanvasResolution(canvas, ctx, W, H, { minScale: 1 });
  syncCanvas();

  const { condition, lens, power } = form.elements;
  let rafId = null;
  let disposed = false;
  const startTime = performance.now();

  function computeOptics() {
    const cond = condition.value;
    const lensType = lens.value;
    const deg = lensType === 'none' ? 0 : Number(power.value);

    const eyeCenterX = 372;
    const eyeRx = cond === 'myopia' ? 104 : cond === 'hyperopia' ? 80 : 92;
    const eyeRy = 86;
    const retinaX = eyeCenterX + eyeRx;
    const corneaX = eyeCenterX - eyeRx;
    const crystalX = corneaX + 24;
    const lensX = 188;

    const baseFocus = cond === 'myopia' ? retinaX - 38 : cond === 'hyperopia' ? retinaX + 38 : retinaX;
    const shift = lensType === 'diverging' ? deg * 19 : lensType === 'converging' ? -deg * 19 : 0;
    const focusX = clamp(baseFocus + shift, crystalX + 28, W - 18);
    const error = focusX - retinaX;

    return { cond, lensType, deg, eyeCenterX, eyeRx, eyeRy, retinaX, corneaX, crystalX, lensX, focusX, error };
  }

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function renderFrame(now) {
    rafId = null;
    if (disposed) return;
    const reduced = isReducedMotion();
    const t = reduced ? 0.5 : (now - startTime) / 1000;
    const o = computeOptics();
    const cy = H / 2;

    ctx.fillStyle = '#0c1526';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.38)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(20, cy);
    ctx.lineTo(W - 18, cy);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(30, 41, 59, 0.72)';
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.8)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(o.eyeCenterX, cy, o.eyeRx, o.eyeRy, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const sharp = Math.abs(o.error) <= 6;
    ctx.strokeStyle = sharp ? '#34d399' : '#fbbf24';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(o.eyeCenterX, cy, o.eyeRx - 2, o.eyeRy - 2, 0, -0.78, 0.78);
    ctx.stroke();

    ctx.fillStyle = 'rgba(125, 211, 252, 0.28)';
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(o.crystalX, cy, 11, 38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (o.lensType !== 'none') {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (o.lensType === 'converging') {
        ctx.moveTo(o.lensX, cy - 66);
        ctx.quadraticCurveTo(o.lensX + 18, cy, o.lensX, cy + 66);
        ctx.quadraticCurveTo(o.lensX - 18, cy, o.lensX, cy - 66);
      } else {
        ctx.moveTo(o.lensX - 12, cy - 66);
        ctx.lineTo(o.lensX + 12, cy - 66);
        ctx.quadraticCurveTo(o.lensX + 2, cy, o.lensX + 12, cy + 66);
        ctx.lineTo(o.lensX - 12, cy + 66);
        ctx.quadraticCurveTo(o.lensX - 2, cy, o.lensX - 12, cy - 66);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    [-34, -17, 17, 34].forEach((dy, idx) => {
      const y0 = cy + dy;
      const lensDelta = o.lensType === 'diverging'
        ? (dy / 34) * o.deg * 4.2
        : o.lensType === 'converging'
          ? -(dy / 34) * o.deg * 4.2
          : 0;
      const yAtCrystal = clamp(y0 + lensDelta, cy - 42, cy + 42);

      const endX = Math.max(o.retinaX, o.focusX);
      const slope = (cy - yAtCrystal) / (o.focusX - o.crystalX);
      const yAtEnd = cy + slope * (endX - o.focusX);

      ctx.strokeStyle = 'rgba(251, 191, 36, 0.82)';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(22, y0);
      ctx.lineTo(o.lensX, y0);
      ctx.lineTo(o.crystalX, yAtCrystal);
      ctx.lineTo(endX, yAtEnd);
      ctx.stroke();

      const p = (t * 0.55 + idx * 0.21) % 1;
      let px;
      let py;
      if (p < 0.35) {
        const u = p / 0.35;
        px = 22 + u * (o.lensX - 22);
        py = y0;
      } else if (p < 0.55) {
        const u = (p - 0.35) / 0.2;
        px = o.lensX + u * (o.crystalX - o.lensX);
        py = y0 + u * (yAtCrystal - y0);
      } else {
        const u = (p - 0.55) / 0.45;
        px = o.crystalX + u * (o.focusX - o.crystalX);
        py = yAtCrystal + u * (cy - yAtCrystal);
      }
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(px, py, 2.5, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = sharp ? 'rgba(52, 211, 153, 0.32)' : 'rgba(251, 113, 133, 0.32)';
    ctx.beginPath();
    ctx.arc(o.focusX, cy, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = sharp ? '#34d399' : '#fb7185';
    ctx.beginPath();
    ctx.arc(o.focusX, cy, 4.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 12px system-ui';
    ctx.textAlign = 'center';
    if (o.lensType !== 'none') ctx.fillText('Lente', o.lensX, 34);
    ctx.fillText('Cristalino', o.crystalX, 34);
    ctx.fillStyle = sharp ? '#34d399' : '#fbbf24';
    ctx.fillText('Retina', o.retinaX - 10, H - 22);

    if (!reduced && !document.hidden) rafId = requestAnimationFrame(renderFrame);
  }

  function startLoop() {
    stopLoop();
    renderFrame(performance.now());
  }

  function updateUI() {
    fieldWrap(power).hidden = lens.value === 'none';
    setSlider(power);
    const o = computeOptics();
    const badge = visual.querySelector('#opt-status');

    if (Math.abs(o.error) <= 6) {
      badge.textContent = 'Foco exato na retina · Nítida';
      badge.className = 'lab-badge lab-badge--accent';
      result.textContent = o.lensType === 'none'
        ? 'No olho normal (emétrope), os raios convergem diretamente sobre a retina sem precisar de lente corretiva.'
        : `Correção alcançada! A lente ${o.lensType === 'diverging' ? 'divergente (−)' : 'convergente (+)'} de ${fmt(o.deg)} D deslocou o ponto focal exatamente para a retina.`;
    } else if (o.error < -6) {
      badge.textContent = 'Foco antes da retina · Borrada';
      badge.className = 'lab-badge lab-badge--warn';
      result.textContent = 'Os raios cruzam antes de atingir a retina (imagem borrada). Use uma lente divergente (bicôncava) para levar o foco até a retina.';
    } else {
      badge.textContent = 'Foco após a retina · Borrada';
      badge.className = 'lab-badge lab-badge--warn';
      result.textContent = 'Os raios só convergiriam atrás da retina (imagem borrada). Use uma lente convergente (biconvexa) para trazer o foco até a retina.';
    }

    if (isReducedMotion()) renderFrame(performance.now());
  }

  bind(form, updateUI);
  form.onreset = (event) => {
    event.preventDefault();
    condition.value = 'normal';
    lens.value = 'none';
    power.value = '2';
    updateUI();
  };

  const onVisibilityChange = () => {
    if (document.hidden) stopLoop();
    else startLoop();
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  const ro = createSafeResizeObserver(canvas, () => {
    if (canvas.clientWidth > 0) {
      syncCanvas();
      if (isReducedMotion()) renderFrame(performance.now());
    }
  });
  const stopTheme = onThemeChange(() => {
    if (isReducedMotion()) renderFrame(performance.now());
  });
  const stopPerf = onPerfChange(() => {
    syncCanvas();
    startLoop();
  });

  updateUI();
  startLoop();

  return () => {
    disposed = true;
    stopLoop();
    document.removeEventListener('visibilitychange', onVisibilityChange);
    ro.disconnect();
    stopTheme();
    stopPerf();
  };
}

/* ============================================================================
 * 2. Circuitos Elétricos (8º ano) — Interruptor animado + controle por lâmpada
 * ========================================================================== */

function circuitsLab({ form, visual, result }) {
  form.innerHTML = `${select('mode', 'Associação das lâmpadas', [
    ['series', 'Em série (um único caminho)'],
    ['parallel', 'Em paralelo (ramos independentes)'],
  ])}
  ${select('count', 'Quantidade de lâmpadas', [['2', '2 lâmpadas'], ['3', '3 lâmpadas']])}
  ${range('voltage', 'Tensão da fonte (V)', 3, 24, 12, 3)}
  ${range('resistance', 'Resistência por lâmpada (Ω)', 4, 24, 12, 2)}
  <div class="lab-actions" style="margin-bottom:0.55rem">
    <button type="button" class="lab-btn-primary" data-cir="switch">Desligar interruptor</button>
  </div>
  <div class="lab-actions" id="lamp-toggles" style="margin-bottom:0.65rem"></div>
  ${resetButton}`;

  const W = 560;
  const H = 285;
  visual.innerHTML = `
    <div class="lab-caption">
      <strong id="cir-title">Circuito em série</strong>
      <span id="cir-badge" class="lab-badge lab-badge--accent">Ligado</span>
    </div>
    <canvas id="cir-canvas" width="${W}" height="${H}" class="phys-canvas bio-canvas--interactive" role="img" aria-label="Simulação animada de circuito elétrico em série ou paralelo"></canvas>
    <div class="phys-metrics">
      <div class="phys-metric"><span>Resistência equivalente</span><strong id="m-req">24 Ω</strong></div>
      <div class="phys-metric"><span>Corrente total</span><strong id="m-cur">0,5 A</strong></div>
      <div class="phys-metric"><span>Potência total</span><strong id="m-pow">6 W</strong></div>
      <div class="phys-metric"><span>Consumo (4h/dia·30d)</span><strong id="m-kwh">0,72 kWh</strong></div>
    </div>`;

  const canvas = visual.querySelector('#cir-canvas');
  const ctx = canvas.getContext('2d');
  const syncCanvas = () => syncCanvasResolution(canvas, ctx, W, H, { minScale: 1 });
  syncCanvas();

  const { mode, count, voltage, resistance } = form.elements;
  const lampTogglesEl = form.querySelector('#lamp-toggles');

  let switchOn = true;
  let switchAnim = 0; // 0 = fechado, 1 = aberto
  let sparkTimer = 0;
  let lampOff = [false, false, false];
  let renderedLampCount = 0;
  let lampButtons = [];
  let hitTargets = [];
  let rafId = null;
  let disposed = false;
  let chargeOffset = 0;
  let lastTime;

  function computeCircuit() {
    const isSeries = mode.value === 'series';
    const n = Number(count.value);
    const V = Number(voltage.value);
    const R = Number(resistance.value);
    const closed = switchOn && switchAnim < 0.35;

    if (!closed) {
      return {
        isSeries, n, V, R, req: Infinity, totalI: 0, totalP: 0,
        lamps: Array.from({ length: n }, (_, idx) => ({ on: false, broken: lampOff[idx], power: 0, current: 0 })),
      };
    }

    if (isSeries) {
      const anyOff = lampOff.slice(0, n).some(Boolean);
      if (anyOff) {
        return {
          isSeries, n, V, R, req: Infinity, totalI: 0, totalP: 0,
          lamps: Array.from({ length: n }, (_, idx) => ({ on: false, broken: lampOff[idx], power: 0, current: 0 })),
        };
      }
      const req = R * n;
      const I = V / req;
      const pEach = I * I * R;
      return {
        isSeries, n, V, R, req,
        totalI: I,
        totalP: V * I,
        lamps: Array.from({ length: n }, () => ({ on: true, broken: false, power: pEach, current: I })),
      };
    }

    const activeCount = lampOff.slice(0, n).filter((off) => !off).length;
    const req = activeCount > 0 ? R / activeCount : Infinity;
    const branchI = V / R;
    const branchP = (V * V) / R;
    const lamps = Array.from({ length: n }, (_, idx) => {
      const broken = lampOff[idx];
      return { on: !broken, broken, power: broken ? 0 : branchP, current: broken ? 0 : branchI };
    });
    return {
      isSeries, n, V, R, req,
      totalI: branchI * activeCount,
      totalP: branchP * activeCount,
      lamps,
    };
  }

  function syncLampButtons() {
    const n = Number(count.value);
    if (n !== renderedLampCount) {
      renderedLampCount = n;
      lampTogglesEl.innerHTML = Array.from({ length: n }, (_, idx) =>
        `<button type="button" data-lamp="${idx}"></button>`).join('');
      lampButtons = Array.from(lampTogglesEl.querySelectorAll('button[data-lamp]'));
    }
    for (let idx = 0; idx < n; idx += 1) {
      const text = lampOff[idx] ? `Ligar L${idx + 1}` : `Desligar L${idx + 1}`;
      if (lampButtons[idx] && lampButtons[idx].textContent !== text) {
        lampButtons[idx].textContent = text;
      }
    }
  }

  function drawBulb(x, y, idx, lamp) {
    const brightness = clamp(lamp.power / 18, 0, 1);
    if (lamp.on && brightness > 0.02) {
      const rad = 18 + brightness * 34;
      const g = ctx.createRadialGradient(x, y, 4, x, y, rad);
      g.addColorStop(0, `rgba(254, 240, 138, ${0.45 + brightness * 0.5})`);
      g.addColorStop(0.5, `rgba(250, 204, 21, ${0.18 + brightness * 0.25})`);
      g.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = lamp.broken ? '#1e293b' : lamp.on ? '#fef08a' : '#334155';
    ctx.strokeStyle = lamp.broken ? '#f87171' : lamp.on ? '#f59e0b' : '#94a3b8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (lamp.broken) {
      ctx.strokeStyle = '#f87171';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x - 6, y - 6);
      ctx.lineTo(x + 6, y + 6);
      ctx.moveTo(x + 6, y - 6);
      ctx.lineTo(x - 6, y + 6);
      ctx.stroke();
    } else {
      ctx.fillStyle = lamp.on ? '#78350f' : '#e2e8f0';
      ctx.font = '700 11px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`L${idx + 1}`, x, y + 0.5);
    }
    hitTargets.push({ kind: 'lamp', idx, x, y, r: 22 });
  }

  function drawElectronsAlong(points, speedFactor) {
    if (speedFactor <= 0.001) return;
    let totalLen = 0;
    const segs = [];
    for (let i = 0; i < points.length - 1; i += 1) {
      const len = Math.hypot(points[i + 1][0] - points[i][0], points[i + 1][1] - points[i][1]);
      segs.push({ a: points[i], b: points[i + 1], len, start: totalLen });
      totalLen += len;
    }
    const countDots = Math.max(4, Math.floor(totalLen / 52));
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    for (let i = 0; i < countDots; i += 1) {
      const d = ((chargeOffset * speedFactor + (i * totalLen) / countDots) % totalLen + totalLen) % totalLen;
      const seg = segs.find((s) => d >= s.start && d <= s.start + s.len) || segs[0];
      const u = (d - seg.start) / (seg.len || 1);
      const ex = seg.a[0] + (seg.b[0] - seg.a[0]) * u;
      const ey = seg.a[1] + (seg.b[1] - seg.a[1]) * u;
      ctx.moveTo(ex + 3.6, ey);
      ctx.arc(ex, ey, 3.6, 0, Math.PI * 2);
    }
    ctx.fill();
  }

  function drawCircuit(c) {
    hitTargets = [];
    ctx.fillStyle = '#0c1526';
    ctx.fillRect(0, 0, W, H);

    const leftX = 86;
    const rightX = 474;
    const topY = 66;
    const botY = 228;

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.78)';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';

    if (c.isSeries) {
      ctx.beginPath();
      ctx.moveTo(leftX, topY);
      ctx.lineTo(rightX, topY);
      ctx.lineTo(rightX, botY);
      ctx.lineTo(leftX, botY);
      ctx.closePath();
      ctx.stroke();

      drawElectronsAlong([[leftX, topY], [rightX, topY], [rightX, botY], [leftX, botY], [leftX, topY]], c.totalI);

      const spacing = (rightX - leftX) / (c.n + 1);
      for (let i = 0; i < c.n; i += 1) {
        drawBulb(leftX + spacing * (i + 1), topY, i, c.lamps[i]);
      }
    } else {
      const branchYs = c.n === 2 ? [62, 138] : [50, 110, 170];
      ctx.beginPath();
      ctx.moveTo(leftX, branchYs[0]);
      ctx.lineTo(leftX, botY);
      ctx.lineTo(rightX, botY);
      ctx.lineTo(rightX, branchYs[0]);
      ctx.stroke();

      const activeIndices = c.lamps.map((l, i) => (l.on ? i : -1)).filter((i) => i >= 0);
      if (activeIndices.length > 0) {
        const topActiveY = branchYs[activeIndices[0]];
        drawElectronsAlong(
          [[rightX, topActiveY], [rightX, botY], [leftX, botY], [leftX, topActiveY]],
          c.totalI * 0.65,
        );
      }

      branchYs.forEach((by, idx) => {
        ctx.strokeStyle = c.lamps[idx].broken ? 'rgba(248, 113, 113, 0.52)' : 'rgba(148, 163, 184, 0.78)';
        ctx.beginPath();
        ctx.moveTo(leftX, by);
        ctx.lineTo(rightX, by);
        ctx.stroke();

        if (c.lamps[idx].on) drawElectronsAlong([[leftX, by], [rightX, by]], c.lamps[idx].current);
        drawBulb(W / 2, by, idx, c.lamps[idx]);
      });
    }

    const batX = 210;
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(batX - 36, botY - 16, 72, 32, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 12px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${c.V} V`, batX, botY + 0.5);

    const swX = 358;
    const swLeft = swX - 24;
    const swRight = swX + 24;
    ctx.fillStyle = '#0c1526';
    ctx.fillRect(swLeft - 2, botY - 26, 52, 34);

    const leverAngle = -switchAnim * 0.72;
    const tipX = swLeft + Math.cos(leverAngle) * 48;
    const tipY = botY + Math.sin(leverAngle) * 48;

    ctx.strokeStyle = switchAnim < 0.35 ? '#34d399' : '#fb7185';
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(swLeft, botY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    ctx.fillStyle = switchAnim < 0.35 ? '#a7f3d0' : '#fecdd3';
    ctx.beginPath();
    ctx.arc(tipX, tipY, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(swLeft, botY, 4.5, 0, Math.PI * 2);
    ctx.arc(swRight, botY, 4.5, 0, Math.PI * 2);
    ctx.fill();

    if (sparkTimer > 0) {
      const a = sparkTimer / 0.22;
      ctx.strokeStyle = `rgba(253, 224, 71, ${a})`;
      ctx.lineWidth = 1.8;
      for (let s = 0; s < 5; s += 1) {
        const ang = -Math.PI + s * 0.65;
        ctx.beginPath();
        ctx.moveTo(swRight, botY);
        ctx.lineTo(swRight + Math.cos(ang) * 12 * a, botY + Math.sin(ang) * 12 * a);
        ctx.stroke();
      }
    }

    hitTargets.push({ kind: 'switch', x: swX, y: botY - 4, r: 34 });
  }

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    lastTime = undefined;
  }

  function needsAnimation(c) {
    if (disposed || document.hidden || isReducedMotion()) return false;
    const targetAnim = switchOn ? 0 : 1;
    const leverMoving = Math.abs(targetAnim - switchAnim) >= 0.005;
    return c.totalI > 0.001 || leverMoving || sparkTimer > 0;
  }

  function ensureLoop(c) {
    if (needsAnimation(c)) {
      if (rafId === null) {
        lastTime = undefined;
        rafId = requestAnimationFrame(animate);
      }
    } else {
      stopLoop();
    }
  }

  function updateUI() {
    setSlider(voltage);
    setSlider(resistance);
    syncLampButtons();
    const c = computeCircuit();
    const kwh = (c.totalP / 1000) * 4 * 30;

    visual.querySelector('#cir-title').textContent = c.isSeries ? `Circuito em série (${c.n} lâmpadas)` : `Circuito em paralelo (${c.n} lâmpadas)`;
    visual.querySelector('#m-req').textContent = Number.isFinite(c.req) ? `${fmt(c.req)} Ω` : 'Aberto';
    visual.querySelector('#m-cur').textContent = `${fmt(c.totalI)} A`;
    visual.querySelector('#m-pow').textContent = `${fmt(c.totalP)} W`;
    visual.querySelector('#m-kwh').textContent = `${fmt(kwh)} kWh`;

    const swBtn = form.querySelector('[data-cir="switch"]');
    swBtn.textContent = switchOn ? 'Desligar interruptor' : 'Ligar interruptor';

    const offCount = lampOff.slice(0, c.n).filter(Boolean).length;
    const badge = visual.querySelector('#cir-badge');
    if (!switchOn) {
      badge.textContent = 'Interruptor aberto';
      badge.className = 'lab-badge';
      result.textContent = 'Com o interruptor aberto, o circuito é interrompido e nenhuma corrente circula.';
    } else if (offCount > 0 && c.isSeries) {
      badge.textContent = 'Circuito interrompido';
      badge.className = 'lab-badge lab-badge--warn';
      result.textContent = `Em série, há apenas um caminho para a corrente: desligar ${offCount === 1 ? 'uma lâmpada' : `${offCount} lâmpadas`} apaga todo o circuito.`;
    } else if (offCount === c.n) {
      badge.textContent = 'Todas desligadas';
      badge.className = 'lab-badge';
      result.textContent = 'Todas as lâmpadas foram desligadas individualmente — a corrente total cai a zero.';
    } else if (offCount > 0 && !c.isSeries) {
      badge.textContent = `${c.n - offCount} de ${c.n} acesas`;
      badge.className = 'lab-badge lab-badge--accent';
      result.textContent = `Em paralelo, cada ramo é independente: mesmo desligando ${offCount} lâmpada${offCount > 1 ? 's' : ''}, as outras continuam acesas com o mesmo brilho (e o consumo cai proporcionalmente).`;
    } else {
      badge.textContent = 'Ligado';
      badge.className = 'lab-badge lab-badge--accent';
      result.textContent = c.isSeries
        ? `Em série, a tensão de ${c.V} V se divide entre as ${c.n} lâmpadas, reduzindo a corrente (${fmt(c.totalI)} A) e o brilho.`
        : `Em paralelo, cada lâmpada recebe ${c.V} V integrais, brilhando mais forte e elevando a corrente total (${fmt(c.totalI)} A).`;
    }
    drawCircuit(c);
    ensureLoop(c);
  }

  function toggleSwitch() {
    switchOn = !switchOn;
    sparkTimer = isReducedMotion() ? 0 : 0.22;
    if (isReducedMotion()) switchAnim = switchOn ? 0 : 1;
    updateUI();
  }

  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    const px = ((event.clientX - rect.left) / rect.width) * W;
    const py = ((event.clientY - rect.top) / rect.height) * H;
    for (const t of hitTargets) {
      if (Math.hypot(px - t.x, py - t.y) <= t.r) {
        if (t.kind === 'switch') toggleSwitch();
        else if (t.kind === 'lamp') {
          lampOff[t.idx] = !lampOff[t.idx];
          updateUI();
        }
        return;
      }
    }
  });

  function animate(now) {
    rafId = null;
    if (disposed || document.hidden || isReducedMotion()) return;
    const dt = lastTime === undefined ? 0 : Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    const targetAnim = switchOn ? 0 : 1;
    const prevClosed = switchAnim < 0.35;
    switchAnim += (targetAnim - switchAnim) * Math.min(1, dt * 11);
    if (Math.abs(targetAnim - switchAnim) < 0.005) switchAnim = targetAnim;
    if (sparkTimer > 0) sparkTimer = Math.max(0, sparkTimer - dt);

    if (prevClosed !== (switchAnim < 0.35)) {
      updateUI();
      return;
    }
    const c = computeCircuit();
    if (c.totalI > 0.001) chargeOffset += dt * 75;
    drawCircuit(c);
    if (needsAnimation(c)) {
      rafId = requestAnimationFrame(animate);
    } else {
      lastTime = undefined;
    }
  }

  bind(form, updateUI);
  form.onclick = (event) => {
    const swBtn = event.target.closest('[data-cir="switch"]');
    if (swBtn) {
      toggleSwitch();
      return;
    }
    const lampBtn = event.target.closest('[data-lamp]');
    if (lampBtn) {
      const idx = Number(lampBtn.dataset.lamp);
      lampOff[idx] = !lampOff[idx];
      updateUI();
    }
  };
  form.onreset = (event) => {
    event.preventDefault();
    mode.value = 'series';
    count.value = '2';
    voltage.value = '12';
    resistance.value = '12';
    switchOn = true;
    switchAnim = 0;
    sparkTimer = 0;
    lampOff = [false, false, false];
    updateUI();
  };

  const onVisibilityChange = () => {
    if (document.hidden) stopLoop();
    else ensureLoop(computeCircuit());
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  const ro = createSafeResizeObserver(canvas, () => {
    if (canvas.clientWidth > 0) {
      syncCanvas();
      drawCircuit(computeCircuit());
    }
  });
  const stopTheme = onThemeChange(updateUI);
  const stopPerf = onPerfChange(() => {
    syncCanvas();
    if (isReducedMotion()) {
      switchAnim = switchOn ? 0 : 1;
      sparkTimer = 0;
    }
    updateUI();
  });

  updateUI();

  return () => {
    disposed = true;
    stopLoop();
    document.removeEventListener('visibilitychange', onVisibilityChange);
    ro.disconnect();
    stopTheme();
    stopPerf();
  };
}

/* ============================================================================
 * 3. Ondas, Luz, Cores e Espectro Eletromagnético (9º ano) — 2D + Prisma 3D/2D
 * ========================================================================== */

const PRISM_2D_MATERIALS = {
  crown: { n: 1.52, baseDev: 0.42, spread: 0.14, fill: 'rgba(219, 234, 254, 0.18)', edge: '#93c5fd' },
  flint: { n: 1.66, baseDev: 0.52, spread: 0.23, fill: 'rgba(224, 231, 255, 0.2)', edge: '#a5b4fc' },
  diamond: { n: 2.42, baseDev: 0.68, spread: 0.36, fill: 'rgba(240, 249, 255, 0.24)', edge: '#e0f2fe' },
};

const PRISM_2D_SPECTRUM = [
  { name: 'Vermelho', color: '#ef4444', offset: -1.0 },
  { name: 'Laranja', color: '#f97316', offset: -0.66 },
  { name: 'Amarelo', color: '#facc15', offset: -0.33 },
  { name: 'Verde', color: '#22c55e', offset: 0.0 },
  { name: 'Ciano', color: '#06b6d4', offset: 0.34 },
  { name: 'Azul', color: '#3b82f6', offset: 0.68 },
  { name: 'Violeta', color: '#9333ea', offset: 1.0 },
];

function drawPrism2D(ctx, W, H, angleDeg, materialKey, t) {
  const mat = PRISM_2D_MATERIALS[materialKey] || PRISM_2D_MATERIALS.crown;

  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, W, H);

  // Grade óptica sutil de bancada
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gx = 40; gx < W; gx += 40) {
    ctx.moveTo(gx, 12);
    ctx.lineTo(gx, H - 22);
  }
  for (let gy = 30; gy < H - 22; gy += 40) {
    ctx.moveTo(12, gy);
    ctx.lineTo(W - 12, gy);
  }
  ctx.stroke();

  const cx = 248;
  const cy = 160;
  const side = 148;
  const hTri = (Math.sqrt(3) / 2) * side;
  const topV = [cx, cy - (2 * hTri) / 3];
  const leftV = [cx - side / 2, cy + hTri / 3];
  const rightV = [cx + side / 2, cy + hTri / 3];

  // Anteparo escuro à direita
  const screenX = W - 64;
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(screenX, 34, 16, H - 68, 4);
  ctx.fill();
  ctx.stroke();

  // Ponto de entrada na face esquerda do prisma
  const entryX = cx - 35;
  const entryY = cy - 12;
  const normAng = (angleDeg - 47) / 19; // [-1 .. +1]
  // No sistema canvas (y cresce para baixo), elevação positiva sobe (dy negativo)
  const inElev = 0.28 - normAng * 0.32;
  const incLen = 205;
  const startX = entryX - Math.cos(inElev) * incLen;
  const startY = entryY + Math.sin(inElev) * incLen;

  // Feixe incidente branco (halo + núcleo sem shadowBlur)
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.25)';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(entryX, entryY);
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(entryX, entryY);
  ctx.stroke();

  // Fótons viajando no feixe branco
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  for (let i = 0; i < 4; i += 1) {
    const u = (t * 0.65 + i / 4) % 1;
    const px = startX + (entryX - startX) * u;
    const py = startY + (entryY - startY) * u;
    ctx.moveTo(px + 2.6, py);
    ctx.arc(px, py, 2.6, 0, Math.PI * 2);
  }
  ctx.fill();

  // Dispersão das 7 faixas do espectro
  const angleFactor = 1 + Math.abs(normAng) * 0.22;
  const centerDev = mat.baseDev * angleFactor - normAng * 0.14;
  const halfFan = mat.spread * (0.88 + Math.abs(normAng) * 0.28);

  const hitPoints = [];
  for (const band of PRISM_2D_SPECTRUM) {
    const internalAngle = inElev * 0.3 - 0.08 - band.offset * mat.spread * 0.45;
    const exitX = cx + 35 + band.offset * 3;
    const exitY = clamp(entryY - Math.tan(internalAngle) * (exitX - entryX), cy - 52, cy + 40);

    const outAngle = inElev - centerDev - band.offset * halfFan;
    const dx = screenX - exitX;
    const hitY = clamp(exitY - Math.tan(outAngle) * dx, 46, H - 46);
    hitPoints.push({ band, exitX, exitY, hitY });

    // Raio interno translúcido
    ctx.strokeStyle = band.color;
    ctx.globalAlpha = 0.48;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(entryX, entryY);
    ctx.lineTo(exitX, exitY);
    ctx.stroke();

    // Feixe emergente (halo + núcleo)
    ctx.globalAlpha = 0.2;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(exitX, exitY);
    ctx.lineTo(screenX, hitY);
    ctx.stroke();

    ctx.globalAlpha = 0.92;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(exitX, exitY);
    ctx.lineTo(screenX, hitY);
    ctx.stroke();

    // Mancha luminosa no anteparo
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = band.color;
    ctx.fillRect(screenX + 2, hitY - 4.5, 12, 9);
  }
  ctx.globalAlpha = 1;

  // Prisma triangular por cima dos raios internos (efeito vidro limpo)
  ctx.fillStyle = mat.fill;
  ctx.strokeStyle = mat.edge;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(topV[0], topV[1]);
  ctx.lineTo(rightV[0], rightV[1]);
  ctx.lineTo(leftV[0], leftV[1]);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rótulos didáticos limpos
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 11px system-ui';
  ctx.textAlign = 'left';
  ctx.fillText('Luz branca', 18, Math.min(H - 18, startY + 22));
  ctx.textAlign = 'center';
  ctx.fillText(`Prisma (n ≈ ${fmt(mat.n)})`, cx, leftV[1] + 22);
  ctx.fillText('Anteparo', screenX + 8, 24);

  if (hitPoints.length > 0) {
    ctx.font = '600 10px system-ui';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fca5a5';
    ctx.fillText('Vermelho', screenX - 8, Math.max(44, hitPoints[0].hitY - 6));
    ctx.fillStyle = '#c4b5fd';
    ctx.fillText('Violeta', screenX - 8, Math.min(H - 34, hitPoints[hitPoints.length - 1].hitY + 12));
  }
}

function spectrumBand(freqLevel) {
  if (freqLevel < 15) return { name: 'Ondas de Rádio', color: '#94a3b8', desc: 'Menor frequência e maior comprimento de onda — usadas em rádio AM/FM e TV aberta.' };
  if (freqLevel < 30) return { name: 'Micro-ondas', color: '#f97316', desc: 'Usadas em Wi-Fi, celulares, radares e fornos de micro-ondas.' };
  if (freqLevel < 45) return { name: 'Infravermelho', color: '#ef4444', desc: 'Associado à radiação térmica (calor) e controles remotos.' };
  if (freqLevel < 72) {
    const u = (freqLevel - 45) / 27;
    const hue = Math.round((1 - u) * 270);
    const nm = Math.round(700 - u * 320);
    return { name: `Luz Visível (~${nm} nm)`, color: `hsl(${hue}, 90%, 60%)`, desc: `Faixa enxergada pelo olho humano (${nm} nm). Maior frequência aproxima-se do violeta; menor, do vermelho.` };
  }
  if (freqLevel < 85) return { name: 'Ultravioleta (UV)', color: '#a855f7', desc: 'Mais energética que a luz visível; presente na luz solar (exige protetor solar).' };
  if (freqLevel < 94) return { name: 'Raios X', color: '#38bdf8', desc: 'Alta frequência e alto poder de penetração; usados em radiografias médicas.' };
  return { name: 'Raios Gama', color: '#e2e8f0', desc: 'Frequência extrema e menor comprimento de onda; emitidos em processos nucleares.' };
}

function rgbColorName(r, g, b) {
  const hi = (v) => v >= 170;
  const lo = (v) => v <= 65;
  if (hi(r) && hi(g) && hi(b)) return 'Branco (soma das 3 cores primárias de luz)';
  if (lo(r) && lo(g) && lo(b)) return 'Preto (ausência de luz)';
  if (hi(r) && hi(g) && lo(b)) return 'Amarelo (Vermelho + Verde)';
  if (lo(r) && hi(g) && hi(b)) return 'Ciano (Verde + Azul)';
  if (hi(r) && lo(g) && hi(b)) return 'Magenta (Vermelho + Azul)';
  if (hi(r) && lo(g) && lo(b)) return 'Vermelho';
  if (lo(r) && hi(g) && lo(b)) return 'Verde';
  if (lo(r) && lo(g) && hi(b)) return 'Azul';
  return 'Mistura aditiva intermediária';
}

function wavesLab({ form, visual, result }) {
  const can3D = isWebGL2Available();
  const initialPrismView = (getQualityProfile().prefer2D || !can3D) ? '2d' : '3d';

  form.innerHTML = `${select('mode', 'Modo de visualização', [
    ['prism3d', 'Prisma (Decomposição da Luz)'],
    ['wave', '2D · Ondas e Espectro Eletromagnético'],
    ['rgb', '2D · Mistura Aditiva de Cores (RGB)'],
  ])}
  <div id="prism-controls">
    ${select('prismView', 'Visualização do prisma', [
      ['3d', '3D Interativo'],
      ['2d', '2D Leve (Canvas)'],
    ])}
    ${range('angle', 'Ângulo de incidência (°)', 28, 66, 46, 1)}
    ${select('material', 'Material do prisma', [
      ['crown', 'Vidro comum (n ≈ 1,52)'],
      ['flint', 'Cristal flint (n ≈ 1,66)'],
      ['diamond', 'Diamante (n ≈ 2,42)'],
    ])}
  </div>
  <div id="wave-controls" hidden>
    ${range('freq', 'Frequência (faixa do espectro)', 5, 100, 56, 1)}
    ${range('amp', 'Amplitude da onda', 15, 75, 45, 5)}
  </div>
  <div id="rgb-controls" hidden>
    ${range('red', 'Luz Vermelha (R %)', 0, 100, 100, 5)}
    ${range('green', 'Luz Verde (G %)', 0, 100, 100, 5)}
    ${range('blue', 'Luz Azul (B %)', 0, 100, 100, 5)}
  </div>
  ${resetButton}`;

  const W = 560;
  const H = 310;
  visual.innerHTML = `
    <div class="lab-caption">
      <strong id="wav-title">Prisma — Dispersão da Luz Branca</strong>
      <span id="wav-badge" class="lab-badge lab-badge--accent">Interativo</span>
    </div>
    <p id="prism-fallback-note" class="lab-fallback-note" role="status" hidden></p>
    <div id="prism-3d-host" class="phys-canvas" style="height:310px;overflow:hidden;position:relative;cursor:grab"></div>
    <canvas id="wav-canvas" width="${W}" height="${H}" class="phys-canvas" hidden role="img" aria-label="Simulação 2D de prisma, ondas eletromagnéticas e mistura RGB"></canvas>
    <p id="prism-hint" class="lab-note">Arraste sobre a cena para girar o prisma em 3D e role para aproximar ou afastar.</p>
    <div id="rgb-summary" class="phys-rgb-swatch" hidden>
      <div><strong id="rgb-name">Branco</strong><p class="lab-note" id="rgb-code" style="margin:0.15rem 0 0">rgb(255, 255, 255)</p></div>
      <span id="rgb-dot" class="phys-swatch-dot"></span>
    </div>`;

  const host3D = visual.querySelector('#prism-3d-host');
  const prismHint = visual.querySelector('#prism-hint');
  const fallbackNote = visual.querySelector('#prism-fallback-note');
  const canvas = visual.querySelector('#wav-canvas');
  const ctx = canvas.getContext('2d');
  const syncCanvas = () => syncCanvasResolution(canvas, ctx, W, H, { minScale: 1 });
  syncCanvas();

  const { mode, prismView, angle, material, freq, amp, red, green, blue } = form.elements;
  prismView.value = initialPrismView;
  const prismControls = form.querySelector('#prism-controls');
  const waveControls = form.querySelector('#wave-controls');
  const rgbControls = form.querySelector('#rgb-controls');
  const rgbSummary = visual.querySelector('#rgb-summary');

  let prismInstance = null;
  let prismLoading = false;
  let disposed = false;
  let rafId = null;
  const startTime = performance.now();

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

  function fallbackPrismTo2D(message) {
    if (disposed) return;
    if (prismInstance) {
      prismInstance.dispose();
      prismInstance = null;
    }
    prismView.value = '2d';
    setFallbackMessage(message);
    updateUI();
  }

  async function ensurePrism3D() {
    if (!isWebGL2Available()) {
      fallbackPrismTo2D('WebGL 2 indisponível neste dispositivo — exibindo prisma em modo 2D leve.');
      return;
    }
    if (prismInstance) {
      prismInstance.setActive(true);
      prismInstance.update(Number(angle.value), material.value);
      return;
    }
    if (prismLoading || disposed) return;
    prismLoading = true;
    try {
      const mod = await import('./prism3d.js');
      if (disposed) return;
      prismInstance = mod.mountPrism3D(host3D, {
        onContextLost: () => {
          fallbackPrismTo2D('O contexto gráfico 3D foi perdido — prisma alternado para o modo 2D leve.');
        },
      });
      if (mode.value !== 'prism3d' || prismView.value !== '3d') {
        prismInstance.setActive(false);
        return;
      }
      setFallbackMessage('');
      prismInstance.update(Number(angle.value), material.value);
    } catch {
      fallbackPrismTo2D('Não foi possível iniciar o prisma 3D — exibindo prisma em modo 2D leve.');
    } finally {
      prismLoading = false;
    }
  }

  function stop2DLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function needs2DAnimation() {
    if (disposed || document.hidden || isReducedMotion()) return false;
    if (mode.value === 'rgb') return false;
    if (mode.value === 'prism3d') return prismView.value === '2d';
    return mode.value === 'wave';
  }

  function render2DFrame(now) {
    rafId = null;
    if (disposed) return;
    const m = mode.value;
    if (m === 'prism3d' && prismView.value === '3d') return;

    const reduced = isReducedMotion();
    const t = reduced ? 0 : (now - startTime) / 1000;

    if (m === 'prism3d') {
      drawPrism2D(ctx, W, H, Number(angle.value), material.value, t);
    } else if (m === 'wave') {
      ctx.fillStyle = '#070b14';
      ctx.fillRect(0, 0, W, H);

      const fVal = Number(freq.value);
      const aVal = Number(amp.value);
      const band = spectrumBand(fVal);
      const cy = 126;

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.42)';
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(28, cy);
      ctx.lineTo(W - 28, cy);
      ctx.stroke();
      ctx.setLineDash([]);

      const k = 0.015 + (fVal / 100) * 0.095;
      const lambdaPx = (2 * Math.PI) / k;

      // Brilho leve em 2 passadas de traço (sem ctx.shadowBlur)
      const traceWave = () => {
        ctx.beginPath();
        for (let x = 28; x <= W - 28; x += 2) {
          const y = cy - Math.sin(x * k - t * (2.2 + fVal * 0.05)) * aVal;
          if (x === 28) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      };

      ctx.save();
      ctx.strokeStyle = band.color;
      ctx.globalAlpha = 0.24;
      ctx.lineWidth = 8;
      traceWave();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 3;
      traceWave();
      ctx.restore();

      const lx1 = 100;
      const lx2 = Math.min(W - 40, lx1 + lambdaPx);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(lx1, 32);
      ctx.lineTo(lx2, 32);
      ctx.moveTo(lx1, 26);
      ctx.lineTo(lx1, 38);
      ctx.moveTo(lx2, 26);
      ctx.lineTo(lx2, 38);
      ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 11.5px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('λ (comprimento de onda)', (lx1 + lx2) / 2, 20);

      const barX = 28;
      const barW = W - 56;
      const barY = 236;
      const barH = 22;
      const specGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      specGrad.addColorStop(0, '#475569');
      specGrad.addColorStop(0.28, '#ea580c');
      specGrad.addColorStop(0.45, '#ef4444');
      specGrad.addColorStop(0.55, '#eab308');
      specGrad.addColorStop(0.62, '#22c55e');
      specGrad.addColorStop(0.68, '#3b82f6');
      specGrad.addColorStop(0.75, '#a855f7');
      specGrad.addColorStop(0.9, '#38bdf8');
      specGrad.addColorStop(1, '#f8fafc');
      ctx.fillStyle = specGrad;
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW, barH, 8);
      ctx.fill();

      const mx = barX + ((fVal - 5) / 95) * barW;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(mx, barY - 6);
      ctx.lineTo(mx, barY + barH + 6);
      ctx.stroke();

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '600 11px system-ui';
      ctx.textAlign = 'left';
      ctx.fillText('Rádio · Micro-ondas · IV', barX, barY + barH + 18);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText('Luz Visível', barX + barW * 0.58, barY + barH + 18);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText('UV · Raios X · Gama', barX + barW, barY + barH + 18);
    } else {
      // Modo RGB é totalmente estático (nunca roda loop 60 fps)
      ctx.fillStyle = '#070b14';
      ctx.fillRect(0, 0, W, H);

      const r = Math.round((Number(red.value) / 100) * 255);
      const g = Math.round((Number(green.value) / 100) * 255);
      const b = Math.round((Number(blue.value) / 100) * 255);

      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const rad = 78;
      const cx = W / 2;
      const cy = H / 2 + 8;
      const drawSpot = (sx, sy, col) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(sx, sy, rad, 0, Math.PI * 2);
        ctx.fill();
      };
      drawSpot(cx - 42, cy - 28, `rgb(${r}, 0, 0)`);
      drawSpot(cx + 42, cy - 28, `rgb(0, ${g}, 0)`);
      drawSpot(cx, cy + 40, `rgb(0, 0, ${b})`);
      ctx.restore();

      ctx.fillStyle = '#f1f5f9';
      ctx.font = '600 12px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(`R ${red.value}%`, cx - 108, cy - 52);
      ctx.fillText(`G ${green.value}%`, cx + 108, cy - 52);
      ctx.fillText(`B ${blue.value}%`, cx, cy + 132);
    }

    if (needs2DAnimation()) rafId = requestAnimationFrame(render2DFrame);
  }

  function start2DLoop() {
    stop2DLoop();
    render2DFrame(performance.now());
  }

  function updateUI() {
    const m = mode.value;
    const isPrism = m === 'prism3d';
    const isPrism3D = isPrism && prismView.value === '3d';
    const isWave = m === 'wave';

    prismControls.hidden = !isPrism;
    waveControls.hidden = !isWave;
    rgbControls.hidden = m !== 'rgb';
    host3D.hidden = !isPrism3D;
    prismHint.hidden = !isPrism3D;
    canvas.hidden = isPrism3D;
    rgbSummary.hidden = m !== 'rgb';

    for (const s of [angle, freq, amp, red, green, blue]) setSlider(s);

    if (isPrism) {
      visual.querySelector('#wav-title').textContent = isPrism3D
        ? 'Prisma 3D — Dispersão da Luz Branca'
        : 'Prisma 2D — Dispersão da Luz Branca';
      visual.querySelector('#wav-badge').textContent = `Incidência ${angle.value}°`;
      result.textContent = 'A luz branca reúne todas as cores do espectro visível. Como cada cor viaja com velocidade levemente diferente dentro do prisma, o violeta desvia mais que o vermelho, formando o arco-íris no anteparo.';

      if (isPrism3D) {
        stop2DLoop();
        setFallbackMessage('');
        ensurePrism3D();
      } else {
        prismInstance?.setActive(false);
        if (!isWebGL2Available()) {
          setFallbackMessage('WebGL 2 indisponível — prisma exibido em modo 2D leve.');
        } else {
          setFallbackMessage('Modo 2D leve ativo para o prisma (altere em "Visualização do prisma" para usar 3D).');
        }
        syncCanvas();
        start2DLoop();
      }
    } else if (isWave) {
      prismInstance?.setActive(false);
      setFallbackMessage('');
      const band = spectrumBand(Number(freq.value));
      visual.querySelector('#wav-title').textContent = 'Onda Eletromagnética';
      visual.querySelector('#wav-badge').textContent = band.name;
      result.textContent = `${band.name}: ${band.desc} Quanto maior a frequência, menor o comprimento de onda (λ).`;
      syncCanvas();
      start2DLoop();
    } else {
      prismInstance?.setActive(false);
      setFallbackMessage('');
      const r = Math.round((Number(red.value) / 100) * 255);
      const g = Math.round((Number(green.value) / 100) * 255);
      const b = Math.round((Number(blue.value) / 100) * 255);
      const name = rgbColorName(r, g, b);
      visual.querySelector('#wav-title').textContent = 'Mistura Aditiva de Luz (RGB)';
      visual.querySelector('#wav-badge').textContent = 'Telas e projetores';
      visual.querySelector('#rgb-name').textContent = name;
      visual.querySelector('#rgb-code').textContent = `rgb(${r}, ${g}, ${b})`;
      visual.querySelector('#rgb-dot').style.background = `rgb(${r}, ${g}, ${b})`;
      result.textContent = `No modelo aditivo RGB, somar luzes primárias gera cores mais claras: ${name.toLowerCase()}.`;
      stop2DLoop();
      syncCanvas();
      render2DFrame(performance.now());
    }
  }

  bind(form, updateUI);
  form.onreset = (event) => {
    event.preventDefault();
    mode.value = 'prism3d';
    prismView.value = (getQualityProfile().prefer2D || !isWebGL2Available()) ? '2d' : '3d';
    angle.value = '46';
    material.value = 'crown';
    freq.value = '56';
    amp.value = '45';
    red.value = '100';
    green.value = '100';
    blue.value = '100';
    updateUI();
  };

  const onVisibilityChange = () => {
    if (document.hidden) stop2DLoop();
    else if (needs2DAnimation()) start2DLoop();
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  const ro = createSafeResizeObserver(canvas, () => {
    if (!canvas.hidden && canvas.clientWidth > 0) {
      syncCanvas();
      render2DFrame(performance.now());
    }
  });
  const stopTheme = onThemeChange(() => {
    if (!canvas.hidden) render2DFrame(performance.now());
  });
  const stopPerf = onPerfChange(() => {
    if (!canvas.hidden) {
      syncCanvas();
      start2DLoop();
    }
  });

  updateUI();

  return () => {
    disposed = true;
    stop2DLoop();
    document.removeEventListener('visibilitychange', onVisibilityChange);
    ro.disconnect();
    prismInstance?.dispose();
    stopTheme();
    stopPerf();
  };
}

/* ============================================================================
 * 4. Lançamento Oblíquo, Vertical e Horizontal (9º ano) — Física 60 fps
 * ========================================================================== */

const GRAVITIES = {
  earth: { label: 'Terra (9,8 m/s²)', g: 9.8 },
  moon: { label: 'Lua (1,6 m/s²)', g: 1.62 },
  mars: { label: 'Marte (3,7 m/s²)', g: 3.71 },
  jupiter: { label: 'Júpiter (24,8 m/s²)', g: 24.8 },
};

function launchLab({ form, visual, result }) {
  form.innerHTML = `${select('launchType', 'Tipo de lançamento', [
    ['oblique', 'Oblíquo (ângulo livre)'],
    ['horizontal', 'Horizontal (de plataforma)'],
    ['vertical', 'Vertical (para cima, 90°)'],
  ])}
  ${range('v0', 'Velocidade inicial v₀ (m/s)', 6, 36, 22, 1)}
  ${range('theta', 'Ângulo de lançamento (°)', 10, 85, 45, 5)}
  ${range('h0', 'Altura inicial h₀ (m)', 0, 35, 0, 1)}
  ${select('planet', 'Gravidade (g)', Object.entries(GRAVITIES).map(([k, v]) => [k, v.label]))}
  ${select('speedRate', 'Velocidade da animação', [
    ['0.25', '0,25× (câmera lenta)'],
    ['0.5', '0,5× (didático)'],
    ['1', '1× (tempo real)'],
    ['2', '2× (rápido)'],
  ])}
  <div class="lab-actions" style="margin-bottom:0.55rem">
    <button type="button" class="lab-btn-primary" data-lan="fire">Lançar</button>
    <button type="button" data-lan="pause">Pausar</button>
    <button type="button" data-lan="save" disabled>Guardar curva</button>
    <button type="button" data-lan="clear">Limpar rastro</button>
  </div>
  ${resetButton}`;

  const W = 560;
  const H = 330;
  visual.innerHTML = `
    <div class="lab-caption">
      <strong id="lan-title">Lançamento Oblíquo</strong>
      <span id="lan-badge" class="lab-badge lab-badge--accent">g = 9,8 m/s²</span>
    </div>
    <canvas id="lan-canvas" width="${W}" height="${H}" class="phys-canvas" role="img" aria-label="Simulação de lançamento oblíquo, vertical e horizontal"></canvas>
    <div class="lan-vec-legend" aria-label="Legenda dos vetores de velocidade">
      <div class="lan-vec-item"><i class="lan-vec-dot" style="background:#34d399" aria-hidden="true"></i><span><strong>v<sub>x</sub> (verde):</strong> velocidade horizontal — permanece constante no ar.</span></div>
      <div class="lan-vec-item"><i class="lan-vec-dot" style="background:#fb7185" aria-hidden="true"></i><span><strong>v<sub>y</sub> (vermelho):</strong> velocidade vertical — varia pela gravidade e zera no ponto mais alto.</span></div>
      <div class="lan-vec-item"><i class="lan-vec-dot" style="background:#fbbf24" aria-hidden="true"></i><span><strong>v (amarelo):</strong> velocidade resultante — soma vetorial de v<sub>x</sub> e v<sub>y</sub>, tangente à trajetória.</span></div>
    </div>
    <div class="phys-metrics">
      <div class="phys-metric"><span>Tempo de voo</span><strong id="l-time">0,00 s</strong></div>
      <div class="phys-metric"><span>Altura máxima</span><strong id="l-hmax">0,0 m</strong></div>
      <div class="phys-metric"><span>Alcance</span><strong id="l-range">0,0 m</strong></div>
      <div class="phys-metric"><span>v<sub>x</sub> / v<sub>y</sub> atuais</span><strong id="l-vel" style="font-variant-numeric:tabular-nums">15,6 / 0,0 m/s</strong></div>
    </div>`;

  const canvas = visual.querySelector('#lan-canvas');
  const ctx = canvas.getContext('2d');
  const syncCanvas = () => syncCanvasResolution(canvas, ctx, W, H, { minScale: 1 });
  syncCanvas();

  const { launchType, v0, theta, h0, planet, speedRate } = form.elements;
  speedRate.value = '0.5';
  const timeReadoutEl = visual.querySelector('#l-time');
  const hmaxReadoutEl = visual.querySelector('#l-hmax');
  const rangeReadoutEl = visual.querySelector('#l-range');
  const velReadoutEl = visual.querySelector('#l-vel');
  const saveBtn = form.querySelector('[data-lan="save"]');

  let simTime = 0;
  let flying = true;
  let pausedByReducedMotion = isReducedMotion();
  let measured = false;
  let apexShownInResult = false;
  let ghosts = [];
  let rafId = null;
  let disposed = false;
  let lastNow;
  let lastVelUpdate = 0;
  let lastTimeStr = '';
  let lastHMaxStr = '';
  let lastRangeStr = '';
  let lastVelStr = '';

  function formatFixed(v, digits) {
    const clean = Math.abs(v) < 0.5 * 10 ** -digits ? 0 : v;
    return clean.toFixed(digits).replace('.', ',');
  }

  function formatVel(v) {
    return formatFixed(v, 1);
  }

  function syncSaveButton() {
    if (saveBtn) saveBtn.disabled = !measured;
  }

  function syncResultText(p, revealApex) {
    setMathText(
      result,
      p.type === 'vertical'
        ? (revealApex
          ? `No lançamento vertical (90°), toda a velocidade v_0 = ${p.speed} m/s sobe contra a gravidade até parar no topo (H_máx = ${formatFixed(p.hMax, 1)} m) e retornar ao ponto de lançamento.`
          : `No lançamento vertical (90°), toda a velocidade v_0 = ${p.speed} m/s sobe contra a gravidade até parar no ponto mais alto e retornar ao ponto de lançamento.`)
        : p.type === 'horizontal'
          ? `No lançamento horizontal (0°), a componente v_x = ${fmt(p.vx)} m/s permanece constante enquanto a gravidade acelera a queda a partir de ${p.height0} m.`
          : `A velocidade horizontal v_x (${fmt(p.vx)} m/s, verde) não muda no ar; apenas v_y (vermelho) varia pela gravidade. Use Pausar ou 0,25× para ler os valores no ponto mais alto!`,
    );
  }

  function getParams() {
    const type = launchType.value;
    const speed = Number(v0.value);
    const deg = type === 'horizontal' ? 0 : type === 'vertical' ? 90 : Number(theta.value);
    const height0 = type === 'horizontal' ? Math.max(5, Number(h0.value)) : Number(h0.value);
    const g = GRAVITIES[planet.value].g;
    const rad = (deg * Math.PI) / 180;
    const vx = type === 'vertical' ? 0 : speed * Math.cos(rad);
    const vy0 = speed * Math.sin(rad);
    const landY = type === 'vertical' ? height0 : 0;
    const flightTime = type === 'vertical'
      ? (2 * vy0) / g
      : (vy0 + Math.sqrt(vy0 * vy0 + 2 * g * height0)) / g;
    const apexT = Math.max(0, vy0 / g);
    const hMax = height0 + (vy0 * vy0) / (2 * g);
    const rangeM = vx * flightTime;
    return { type, speed, deg, height0, landY, g, vx, vy0, flightTime, apexT, hMax, rangeM };
  }

  function drawSubText(base, sub, suffix, x, y, { size = 11.5, weight = '700', align = 'center', baseline = 'middle' } = {}) {
    const mainFont = `${weight} ${size}px system-ui`;
    const subFont = `${weight} ${Math.round(size * 0.74 * 10) / 10}px system-ui`;
    ctx.font = mainFont;
    const baseW = ctx.measureText(base).width;
    const suffixW = suffix ? ctx.measureText(suffix).width : 0;
    ctx.font = subFont;
    const subW = sub ? ctx.measureText(sub).width : 0;
    const totalW = baseW + subW + suffixW;

    let startX = x;
    if (align === 'center') startX = x - totalW / 2;
    else if (align === 'right') startX = x - totalW;

    ctx.textAlign = 'left';
    ctx.textBaseline = baseline;
    ctx.font = mainFont;
    ctx.fillText(base, startX, y);
    if (sub) {
      ctx.font = subFont;
      ctx.fillText(sub, startX + baseW, y + size * 0.24);
    }
    if (suffix) {
      ctx.font = mainFont;
      ctx.fillText(suffix, startX + baseW + subW, y);
    }
  }

  function drawVector(x1, y1, dx, dy, color, label = null, labelOffset = null, maxLabelY = H - 30) {
    const len = Math.hypot(dx, dy);
    if (len < 3) return;
    const x2 = x1 + dx;
    const y2 = y1 + dy;
    const ang = Math.atan2(dy, dx);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - 7 * Math.cos(ang - 0.48), y2 - 7 * Math.sin(ang - 0.48));
    ctx.lineTo(x2 - 7 * Math.cos(ang + 0.48), y2 - 7 * Math.sin(ang + 0.48));
    ctx.closePath();
    ctx.fill();
    if (label && len >= 14) {
      const rawLx = labelOffset ? x2 + labelOffset.dx : x2 + Math.cos(ang) * 12;
      const rawLy = labelOffset ? y2 + labelOffset.dy : y2 + Math.sin(ang) * 12;
      const lx = clamp(rawLx, 16, W - 16);
      const ly = clamp(rawLy, 14, maxLabelY);
      drawSubText(label.base, label.sub || '', '', lx, ly, { size: 11.5, weight: '700', align: 'center', baseline: 'middle' });
    }
  }

  function drawScene(p, now = performance.now(), forceVel = false) {
    ctx.fillStyle = '#070c17';
    ctx.fillRect(0, 0, W, H);

    const padL = 64;
    const padR = 52;
    const padT = 24;
    const groundY = H - 62;
    const axisY = H - 22;
    const plotW = W - padL - padR;
    const plotH = groundY - padT;

    const maxX = Math.max(40, p.rangeM * 1.12, ...ghosts.map((g) => g.rangeM * 1.12));
    const maxY = Math.max(25, p.hMax * 1.18, ...ghosts.map((g) => g.hMax * 1.18));
    const scale = Math.min(plotW / maxX, plotH / maxY);

    const sx = (m) => padL + m * scale;
    const sy = (m) => groundY - m * scale;

    const rawStep = 64 / Math.max(scale, 0.001);
    const niceSteps = [2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];
    const stepM = niceSteps.find((s) => s >= rawStep) || Math.ceil(rawStep / 100) * 100;
    const maxGridX = plotW / scale;
    const maxGridY = plotH / scale;
    const platX = p.type === 'vertical' ? padL - 14 : padL - 26;
    const platW = p.type === 'vertical' ? 28 : 26;
    const platTop = sy(p.height0);
    const yLabelX = (p.height0 > 0 && sy(stepM) >= platTop - 12) ? platX - 6 : padL - 22;

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    ctx.font = '600 11px system-ui';
    ctx.fillStyle = '#cbd5e1';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.beginPath();
    for (let ym = stepM; ym <= maxGridY + 0.001; ym += stepM) {
      const py = sy(ym);
      if (py < padT - 2) break;
      ctx.moveTo(padL, py);
      ctx.lineTo(W - padR, py);
      ctx.fillText(`${ym} m`, yLabelX, py);
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
    ctx.lineWidth = 1;
    ctx.font = '600 11px system-ui';
    ctx.fillStyle = '#cbd5e1';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.beginPath();
    for (let xm = 0; xm <= maxGridX + 0.001; xm += stepM) {
      const px = sx(xm);
      if (px > W - padR + 4) break;
      ctx.moveTo(px, padT);
      ctx.lineTo(px, axisY - 5);
      ctx.fillText(`${xm} m`, px, axisY);
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(203, 213, 225, 0.72)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, groundY);
    ctx.lineTo(W - 18, groundY);
    ctx.stroke();

    if (p.height0 > 0) {
      ctx.fillStyle = 'rgba(51, 65, 85, 0.9)';
      ctx.fillRect(platX, platTop, platW, groundY - platTop);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(platX, platTop, platW, groundY - platTop);
    }

    for (const gh of ghosts) {
      ctx.strokeStyle = 'rgba(196, 181, 253, 0.6)';
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      for (let i = 0; i <= 60; i += 1) {
        const gt = (i / 60) * gh.flightTime;
        const gx = sx(gh.vx * gt);
        const gy = sy(Math.max(gh.landY ?? 0, gh.height0 + gh.vy0 * gt - 0.5 * gh.g * gt * gt));
        if (i === 0) ctx.moveTo(gx, gy);
        else ctx.lineTo(gx, gy);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    const curT = clamp(simTime, 0, p.flightTime);
    const curX = p.vx * curT;
    const curY = Math.max(p.landY, p.height0 + p.vy0 * curT - 0.5 * p.g * curT * curT);
    const curVy = p.vy0 - p.g * curT;
    const reachedApex = measured || curT >= p.apexT;

    if (measured) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.56)';
      ctx.setLineDash([6, 5]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 70; i += 1) {
        const tt = (i / 70) * p.flightTime;
        const tx = sx(p.vx * tt);
        const ty = sy(Math.max(p.landY, p.height0 + p.vy0 * tt - 0.5 * p.g * tt * tt));
        if (i === 0) ctx.moveTo(tx, ty);
        else ctx.lineTo(tx, ty);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (reachedApex) {
      const apexX = sx(p.vx * p.apexT);
      const apexY = sy(p.hMax);
      ctx.fillStyle = '#34d399';
      ctx.beginPath();
      ctx.arc(apexX, apexY, 4, 0, Math.PI * 2);
      ctx.fill();
      drawSubText('H', 'máx', ` = ${formatFixed(p.hMax, 1)} m`, clamp(apexX, padL + 40, W - 64), Math.max(16, apexY - 10), {
        size: 11.5,
        weight: '600',
        align: 'center',
        baseline: 'alphabetic',
      });
    }

    ctx.save();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i <= 40; i += 1) {
      const tt = (i / 40) * curT;
      const tx = sx(p.vx * tt);
      const ty = sy(Math.max(p.landY, p.height0 + p.vy0 * tt - 0.5 * p.g * tt * tt));
      if (i === 0) ctx.moveTo(tx, ty);
      else ctx.lineTo(tx, ty);
    }
    ctx.stroke();
    ctx.restore();

    const px = sx(curX);
    const py = sy(curY);

    const vImpact = Math.hypot(p.vx, p.vy0 - p.g * p.flightTime);
    const vMax = Math.max(p.speed, vImpact, 10);
    const vScale = Math.min(1.55, 34 / vMax);
    const maxLabelY = axisY - 10;
    const vxLabelDy = curVy < -0.5 ? -8 : curVy > 0.5 ? 8 : 0;
    const vyLabelDx = p.type === 'vertical' ? 13 : -13;
    drawVector(px, py, p.vx * vScale, 0, '#34d399', { base: 'v', sub: 'x' }, { dx: 12, dy: vxLabelDy }, maxLabelY);
    drawVector(px, py, 0, -curVy * vScale, '#fb7185', { base: 'v', sub: 'y' }, { dx: vyLabelDx, dy: curVy < 0 ? -2 : 2 }, maxLabelY);
    if (p.vx > 0.5 && Math.abs(curVy) > 0.5) {
      drawVector(px, py, p.vx * vScale, -curVy * vScale, '#fbbf24', { base: 'v' }, null, maxLabelY);
    } else {
      drawVector(px, py, p.vx * vScale, -curVy * vScale, '#fbbf24', null, null, maxLabelY);
    }

    ctx.fillStyle = '#e0f2fe';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(px, py, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Atualiza DOM apenas quando o texto realmente muda
    const shownTime = measured ? p.flightTime : curT;
    const shownHMax = measured || curT >= p.apexT ? p.hMax : Math.max(p.height0, curY);
    const shownRange = measured ? p.rangeM : curX;
    const timeStr = `${formatFixed(shownTime, 2)} s`;
    const hMaxStr = `${formatFixed(shownHMax, 1)} m`;
    const rangeStr = `${formatFixed(shownRange, 1)} m`;
    if (timeStr !== lastTimeStr) {
      lastTimeStr = timeStr;
      timeReadoutEl.textContent = timeStr;
    }
    if (hMaxStr !== lastHMaxStr) {
      lastHMaxStr = hMaxStr;
      hmaxReadoutEl.textContent = hMaxStr;
    }
    if (rangeStr !== lastRangeStr) {
      lastRangeStr = rangeStr;
      rangeReadoutEl.textContent = rangeStr;
    }

    if (p.type === 'vertical' && reachedApex && !apexShownInResult) {
      apexShownInResult = true;
      syncResultText(p, true);
    }

    if (forceVel || !flying || now - lastVelUpdate >= 140) {
      lastVelUpdate = now;
      const velStr = `${formatVel(p.vx)} / ${formatVel(curVy)} m/s`;
      if (velStr !== lastVelStr) {
        lastVelStr = velStr;
        velReadoutEl.textContent = velStr;
      }
    }
  }

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    lastNow = undefined;
  }

  function syncLoop() {
    if (flying && !document.hidden && !disposed) {
      if (rafId === null) {
        lastNow = undefined;
        rafId = requestAnimationFrame(animate);
      }
    } else {
      stopLoop();
    }
  }

  function syncPauseButton() {
    const pauseBtn = form.querySelector('[data-lan="pause"]');
    if (pauseBtn) pauseBtn.textContent = flying ? 'Pausar' : 'Retomar';
  }

  function updateUI(event) {
    if (event?.target === speedRate) return;
    if (event?.target === launchType) {
      if (launchType.value === 'horizontal' && Number(h0.value) < 5) h0.value = '18';
      if (launchType.value === 'vertical') h0.value = '0';
    }
    fieldWrap(theta).hidden = launchType.value !== 'oblique';
    for (const s of [v0, theta, h0]) setSlider(s);

    const p = getParams();
    const names = { oblique: 'Lançamento Oblíquo', horizontal: 'Lançamento Horizontal', vertical: 'Lançamento Vertical' };
    visual.querySelector('#lan-title').textContent = `${names[p.type]} (${p.deg}°)`;
    visual.querySelector('#lan-badge').textContent = `g = ${fmt(p.g)} m/s²`;

    const reduced = isReducedMotion();
    measured = reduced;
    apexShownInResult = measured;
    syncSaveButton();
    syncResultText(p, measured);

    simTime = reduced ? p.flightTime * 0.45 : 0;
    flying = !reduced;
    pausedByReducedMotion = reduced;
    syncPauseButton();
    drawScene(p, performance.now(), true);
    syncLoop();
  }

  function animate(now) {
    rafId = null;
    if (disposed || !flying || document.hidden) return;
    const dt = lastNow === undefined ? 0 : Math.min(0.05, (now - lastNow) / 1000);
    lastNow = now;
    const p = getParams();
    const rate = Number(speedRate.value) || 0.5;
    simTime += dt * rate;
    if (!measured && simTime >= p.flightTime) {
      measured = true;
      syncSaveButton();
    }
    if (simTime > p.flightTime + 0.8) simTime = 0;
    drawScene(p, now, false);
    if (flying && !document.hidden) {
      rafId = requestAnimationFrame(animate);
    }
  }

  bind(form, updateUI);
  form.onclick = (event) => {
    const btn = event.target.closest('[data-lan]');
    if (!btn) return;
    if (btn.dataset.lan === 'fire') {
      const p = getParams();
      measured = false;
      apexShownInResult = false;
      syncSaveButton();
      syncResultText(p, false);
      simTime = 0;
      flying = true;
      pausedByReducedMotion = false;
      syncPauseButton();
      drawScene(p, performance.now(), true);
      syncLoop();
    } else if (btn.dataset.lan === 'pause') {
      flying = !flying;
      pausedByReducedMotion = false;
      syncPauseButton();
      drawScene(getParams(), performance.now(), true);
      syncLoop();
    } else if (btn.dataset.lan === 'save') {
      if (!measured) return;
      ghosts.push(getParams());
      if (ghosts.length > 4) ghosts.shift();
      drawScene(getParams(), performance.now(), true);
    } else if (btn.dataset.lan === 'clear') {
      ghosts = [];
      drawScene(getParams(), performance.now(), true);
    }
  };
  form.onreset = (event) => {
    event.preventDefault();
    launchType.value = 'oblique';
    v0.value = '22';
    theta.value = '45';
    h0.value = '0';
    planet.value = 'earth';
    speedRate.value = '0.5';
    ghosts = [];
    updateUI();
  };

  const onVisibilityChange = () => {
    if (document.hidden) stopLoop();
    else syncLoop();
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  const reducedMotionMql =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;
  const onReducedMotionChange = (event) => {
    const reduced = Boolean(event?.matches ?? reducedMotionMql?.matches);
    const p = getParams();
    if (reduced) {
      if (flying) pausedByReducedMotion = true;
      flying = false;
      measured = true;
      apexShownInResult = true;
      if (simTime <= 0 || simTime >= p.flightTime) {
        simTime = p.flightTime * 0.45;
      }
      syncSaveButton();
      syncResultText(p, true);
      syncPauseButton();
      drawScene(p, performance.now(), true);
      syncLoop();
    } else if (pausedByReducedMotion) {
      pausedByReducedMotion = false;
      flying = true;
      syncPauseButton();
      drawScene(p, performance.now(), true);
      syncLoop();
    }
  };
  if (reducedMotionMql) {
    if (typeof reducedMotionMql.addEventListener === 'function') {
      reducedMotionMql.addEventListener('change', onReducedMotionChange);
    } else if (typeof reducedMotionMql.addListener === 'function') {
      reducedMotionMql.addListener(onReducedMotionChange);
    }
  }

  const ro = createSafeResizeObserver(canvas, () => {
    if (canvas.clientWidth > 0) {
      syncCanvas();
      drawScene(getParams(), performance.now(), true);
    }
  });
  const stopTheme = onThemeChange(() => drawScene(getParams(), performance.now(), true));
  const stopPerf = onPerfChange(() => {
    syncCanvas();
    drawScene(getParams(), performance.now(), true);
    syncLoop();
  });

  updateUI();

  return () => {
    disposed = true;
    stopLoop();
    document.removeEventListener('visibilitychange', onVisibilityChange);
    if (reducedMotionMql) {
      if (typeof reducedMotionMql.removeEventListener === 'function') {
        reducedMotionMql.removeEventListener('change', onReducedMotionChange);
      } else if (typeof reducedMotionMql.removeListener === 'function') {
        reducedMotionMql.removeListener(onReducedMotionChange);
      }
    }
    ro.disconnect();
    stopTheme();
    stopPerf();
  };
}

export const physicsPractices = {
  'optica-lentes-corretivas': { start: opticsLab },
  'circuitos-energia-eletrica': { start: circuitsLab },
  'ondas-luz-cores': { start: wavesLab },
  lancamentos: { start: launchLab },
};
