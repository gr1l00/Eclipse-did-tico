import { onThemeChange } from '../../shared/ui/theme.js';
import { bind, clamp, fieldWrap, fmt, range, resetButton, select, setSlider } from './ui.js';
import './fisica.css';

/* ============================================================================
 * 1. Óptica e Lentes Corretivas (6º ano)
 * ========================================================================== */

function opticsLab({ form, visual, result }) {
  form.innerHTML = `${select('condition', 'Condição do olho', [
    ['normal', 'Olho normal (emetrope)'],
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
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const { condition, lens, power } = form.elements;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let rafId = null;
  const startTime = performance.now();

  function computeOptics() {
    const cond = condition.value;
    const lensType = lens.value;
    const deg = lensType === 'none' ? 0 : Number(power.value);

    // Posição da retina varia levemente (olho míope mais alongado; hipermétrope mais curto)
    const eyeCenterX = 372;
    const eyeRx = cond === 'myopia' ? 104 : cond === 'hyperopia' ? 80 : 92;
    const eyeRy = 86;
    const retinaX = eyeCenterX + eyeRx;
    const corneaX = eyeCenterX - eyeRx;
    const crystalX = corneaX + 24;
    const lensX = 188;

    // Foco natural sem lente corretiva (px)
    const baseFocus = cond === 'myopia' ? retinaX - 38 : cond === 'hyperopia' ? retinaX + 38 : retinaX;
    // Lente divergente empurra foco para trás (+x); convergente traz para frente (-x)
    const shift = lensType === 'diverging' ? deg * 19 : lensType === 'converging' ? -deg * 19 : 0;
    const focusX = clamp(baseFocus + shift, crystalX + 28, W - 18);
    const error = focusX - retinaX;

    return { cond, lensType, deg, eyeCenterX, eyeRx, eyeRy, retinaX, corneaX, crystalX, lensX, focusX, error };
  }

  function renderFrame(now) {
    const t = reduceMotion.matches ? 0.5 : (now - startTime) / 1000;
    const o = computeOptics();
    const cy = H / 2;

    ctx.fillStyle = '#0c1526';
    ctx.fillRect(0, 0, W, H);

    // Eixo óptico
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(20, cy);
    ctx.lineTo(W - 18, cy);
    ctx.stroke();
    ctx.setLineDash([]);

    // Globo ocular
    ctx.fillStyle = 'rgba(30, 41, 59, 0.72)';
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.65)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(o.eyeCenterX, cy, o.eyeRx, o.eyeRy, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Arco da retina (fundo do olho)
    const sharp = Math.abs(o.error) <= 6;
    ctx.strokeStyle = sharp ? '#34d399' : '#fbbf24';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(o.eyeCenterX, cy, o.eyeRx - 2, o.eyeRy - 2, 0, -0.78, 0.78);
    ctx.stroke();

    // Cristalino
    ctx.fillStyle = 'rgba(125, 211, 252, 0.28)';
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(o.crystalX, cy, 11, 38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Lente corretiva externa (quando ativa)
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

    // Raios luminosos paralelos + desvio na lente + foco no cristalino
    const offsets = [-34, -17, 17, 34];
    offsets.forEach((dy, idx) => {
      const y0 = cy + dy;
      const lensDelta = o.lensType === 'diverging'
        ? (dy / 34) * o.deg * 4.2
        : o.lensType === 'converging'
          ? -(dy / 34) * o.deg * 4.2
          : 0;
      const yAtCrystal = clamp(y0 + lensDelta, cy - 42, cy + 42);

      // Continua até a retina (ou um pouco além se hipermetropia)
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

      // Fóton fluindo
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

    // Ponto focal
    ctx.fillStyle = sharp ? 'rgba(52, 211, 153, 0.32)' : 'rgba(251, 113, 133, 0.32)';
    ctx.beginPath();
    ctx.arc(o.focusX, cy, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = sharp ? '#34d399' : '#fb7185';
    ctx.beginPath();
    ctx.arc(o.focusX, cy, 4.6, 0, Math.PI * 2);
    ctx.fill();

    // Rótulos limpos
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 11px system-ui';
    ctx.textAlign = 'center';
    if (o.lensType !== 'none') ctx.fillText('Lente', o.lensX, 34);
    ctx.fillText('Cristalino', o.crystalX, 34);
    ctx.fillStyle = sharp ? '#34d399' : '#fbbf24';
    ctx.fillText('Retina', o.retinaX - 10, H - 22);

    if (!reduceMotion.matches) rafId = requestAnimationFrame(renderFrame);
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
        ? 'No olho normal (emetrope), os raios convergem diretamente sobre a retina sem precisar de lente corretiva.'
        : `Correção alcançada! A lente ${o.lensType === 'diverging' ? 'divergente (−)' : 'convergente (+)'} de ${fmt(o.deg)} D deslocou o ponto focal exatamente para a retina.`;
    } else if (o.error < -6) {
      badge.textContent = 'Foco antes da retina · Borrada';
      badge.className = 'lab-badge lab-badge--warn';
      result.textContent = 'Os raios cruzam antes de atingir a retina (imagem borrada). Use uma lente divergente (bicôncava) para abrir levemente os raios e levar o foco até a retina.';
    } else {
      badge.textContent = 'Foco após a retina · Borrada';
      badge.className = 'lab-badge lab-badge--warn';
      result.textContent = 'Os raios só convergiriam atrás da retina (imagem borrada). Use uma lente convergente (biconvexa) para aproximar o ponto focal até a retina.';
    }

    if (reduceMotion.matches) renderFrame(performance.now());
  }

  bind(form, updateUI);
  form.onreset = (event) => {
    event.preventDefault();
    condition.value = 'normal';
    lens.value = 'none';
    power.value = '2';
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
 * 2. Circuitos Elétricos e Consumo de Energia (8º ano)
 * ========================================================================== */

function circuitsLab({ form, visual, result }) {
  form.innerHTML = `${select('mode', 'Associação das lâmpadas', [
    ['series', 'Em série (um único caminho)'],
    ['parallel', 'Em paralelo (ramos independentes)'],
  ])}
  ${select('count', 'Quantidade de lâmpadas', [['2', '2 lâmpadas'], ['3', '3 lâmpadas']])}
  ${range('voltage', 'Tensão da fonte (V)', 3, 24, 12, 3)}
  ${range('resistance', 'Resistência por lâmpada (Ω)', 4, 24, 12, 2)}
  <div class="lab-actions" style="margin-bottom:0.6rem">
    <button type="button" class="lab-btn-primary" data-cir="switch">Desligar interruptor</button>
    <button type="button" data-cir="burn">Queimar lâmpada 1</button>
  </div>
  ${resetButton}`;

  const W = 560;
  const H = 280;
  visual.innerHTML = `
    <div class="lab-caption">
      <strong id="cir-title">Circuito em série</strong>
      <span id="cir-badge" class="lab-badge lab-badge--accent">Ligado</span>
    </div>
    <canvas id="cir-canvas" width="${W}" height="${H}" class="phys-canvas" role="img" aria-label="Simulação animada de circuito elétrico em série ou paralelo"></canvas>
    <div class="phys-metrics">
      <div class="phys-metric"><span>Resistência eq.</span><strong id="m-req">24 Ω</strong></div>
      <div class="phys-metric"><span>Corrente total</span><strong id="m-cur">0,5 A</strong></div>
      <div class="phys-metric"><span>Potência total</span><strong id="m-pow">6 W</strong></div>
      <div class="phys-metric"><span>Consumo (4h/dia·30d)</span><strong id="m-kwh">0,72 kWh</strong></div>
    </div>`;

  const canvas = visual.querySelector('#cir-canvas');
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const { mode, count, voltage, resistance } = form.elements;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let switchOn = true;
  let lamp1Burned = false;
  let rafId = null;
  let chargeOffset = 0;
  let lastTime;

  function computeCircuit() {
    const isSeries = mode.value === 'series';
    const n = Number(count.value);
    const V = Number(voltage.value);
    const R = Number(resistance.value);

    if (!switchOn) {
      return { isSeries, n, V, R, req: Infinity, totalI: 0, totalP: 0, lamps: Array(n).fill({ on: false, power: 0, current: 0 }) };
    }

    if (isSeries) {
      if (lamp1Burned) {
        return { isSeries, n, V, R, req: Infinity, totalI: 0, totalP: 0, lamps: Array(n).fill({ on: false, power: 0, current: 0 }) };
      }
      const req = R * n;
      const I = V / req;
      const pEach = I * I * R;
      return {
        isSeries, n, V, R, req,
        totalI: I,
        totalP: V * I,
        lamps: Array(n).fill({ on: true, power: pEach, current: I }),
      };
    }

    // Paralelo: cada lâmpada intacta recebe a tensão total V
    const activeCount = lamp1Burned ? n - 1 : n;
    const req = activeCount > 0 ? R / activeCount : Infinity;
    const branchI = V / R;
    const branchP = (V * V) / R;
    const lamps = Array.from({ length: n }, (_, idx) => {
      const broken = idx === 0 && lamp1Burned;
      return { on: !broken, power: broken ? 0 : branchP, current: broken ? 0 : branchI };
    });
    return {
      isSeries, n, V, R, req,
      totalI: branchI * activeCount,
      totalP: branchP * activeCount,
      lamps,
    };
  }

  function drawBulb(x, y, idx, lamp, broken) {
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

    ctx.fillStyle = broken ? '#1e293b' : lamp.on ? '#fef08a' : '#334155';
    ctx.strokeStyle = broken ? '#ef4444' : lamp.on ? '#f59e0b' : '#64748b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (broken) {
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x - 6, y - 6);
      ctx.lineTo(x + 6, y + 6);
      ctx.moveTo(x + 6, y - 6);
      ctx.lineTo(x - 6, y + 6);
      ctx.stroke();
    } else {
      ctx.fillStyle = lamp.on ? '#78350f' : '#cbd5e1';
      ctx.font = '700 10px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`L${idx + 1}`, x, y + 0.5);
    }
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
    for (let i = 0; i < countDots; i += 1) {
      const d = ((chargeOffset * speedFactor + (i * totalLen) / countDots) % totalLen + totalLen) % totalLen;
      const seg = segs.find((s) => d >= s.start && d <= s.start + s.len) || segs[0];
      const u = (d - seg.start) / (seg.len || 1);
      const ex = seg.a[0] + (seg.b[0] - seg.a[0]) * u;
      const ey = seg.a[1] + (seg.b[1] - seg.a[1]) * u;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(ex, ey, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawCircuit(c) {
    ctx.fillStyle = '#0c1526';
    ctx.fillRect(0, 0, W, H);

    const leftX = 86;
    const rightX = 474;
    const topY = 66;
    const botY = 224;

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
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
        drawBulb(leftX + spacing * (i + 1), topY, i, c.lamps[i], i === 0 && lamp1Burned);
      }
    } else {
      // Barramentos verticais + ramos horizontais paralelos
      const branchYs = c.n === 2 ? [62, 138] : [50, 108, 166];
      ctx.beginPath();
      ctx.moveTo(leftX, branchYs[0]);
      ctx.lineTo(leftX, botY);
      ctx.lineTo(rightX, botY);
      ctx.lineTo(rightX, branchYs[0]);
      ctx.stroke();

      branchYs.forEach((by, idx) => {
        ctx.strokeStyle = idx === 0 && lamp1Burned ? 'rgba(239, 68, 68, 0.35)' : 'rgba(148, 163, 184, 0.55)';
        ctx.beginPath();
        ctx.moveTo(leftX, by);
        ctx.lineTo(rightX, by);
        ctx.stroke();

        if (c.lamps[idx].on) {
          drawElectronsAlong([[leftX, by], [rightX, by]], c.lamps[idx].current);
        }
        drawBulb(W / 2, by, idx, c.lamps[idx], idx === 0 && lamp1Burned);
      });
      drawElectronsAlong([[rightX, branchYs[branchYs.length - 1]], [rightX, botY], [leftX, botY], [leftX, branchYs[branchYs.length - 1]]], c.totalI * 0.65);
    }

    // Fonte (bateria) na base esquerda-centro
    const batX = 220;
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

    // Interruptor na base direita-centro
    const swX = 356;
    ctx.fillStyle = '#0c1526';
    ctx.fillRect(swX - 24, botY - 12, 48, 24);
    ctx.strokeStyle = switchOn ? '#34d399' : '#fb7185';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(swX - 20, botY);
    ctx.lineTo(swX + 20, switchOn ? botY : botY - 18);
    ctx.stroke();
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(swX - 20, botY, 4, 0, Math.PI * 2);
    ctx.arc(swX + 20, botY, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  function updateUI() {
    setSlider(voltage);
    setSlider(resistance);
    const c = computeCircuit();
    const kwh = (c.totalP / 1000) * 4 * 30;

    visual.querySelector('#cir-title').textContent = c.isSeries ? `Circuito em série (${c.n} lâmpadas)` : `Circuito em paralelo (${c.n} lâmpadas)`;
    visual.querySelector('#m-req').textContent = Number.isFinite(c.req) ? `${fmt(c.req)} Ω` : 'Aberto';
    visual.querySelector('#m-cur').textContent = `${fmt(c.totalI)} A`;
    visual.querySelector('#m-pow').textContent = `${fmt(c.totalP)} W`;
    visual.querySelector('#m-kwh').textContent = `${fmt(kwh)} kWh`;

    const swBtn = form.querySelector('[data-cir="switch"]');
    const brnBtn = form.querySelector('[data-cir="burn"]');
    swBtn.textContent = switchOn ? 'Desligar interruptor' : 'Ligar interruptor';
    brnBtn.textContent = lamp1Burned ? 'Consertar lâmpada 1' : 'Queimar lâmpada 1';

    const badge = visual.querySelector('#cir-badge');
    if (!switchOn) {
      badge.textContent = 'Interruptor aberto';
      badge.className = 'lab-badge';
      result.textContent = 'Com o interruptor desligado, o circuito fica aberto e não há passagem de corrente elétrica.';
    } else if (lamp1Burned && c.isSeries) {
      badge.textContent = 'Circuito interrompido';
      badge.className = 'lab-badge lab-badge--warn';
      result.textContent = 'Em série, existe um único caminho para a corrente: quando a lâmpada 1 queima, todas as outras apagam imediatamente.';
    } else if (lamp1Burned && !c.isSeries) {
      badge.textContent = 'Ramos restantes ativos';
      badge.className = 'lab-badge lab-badge--accent';
      result.textContent = 'Em paralelo, cada lâmpada tem seu próprio ramo ligado diretamente à fonte: queimar a lâmpada 1 não apaga as demais (é assim que funciona uma casa).';
    } else {
      badge.textContent = 'Ligado';
      badge.className = 'lab-badge lab-badge--accent';
      result.textContent = c.isSeries
        ? `Em série, a tensão de ${c.V} V se divide entre as ${c.n} lâmpadas, reduzindo a corrente (${fmt(c.totalI)} A) e o brilho de cada uma.`
        : `Em paralelo, cada lâmpada recebe todos os ${c.V} V da fonte, brilhando mais forte e elevando a corrente total (${fmt(c.totalI)} A) e o consumo.`;
    }

    drawCircuit(c);
  }

  function animate(now) {
    const dt = lastTime === undefined ? 0 : Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    const c = computeCircuit();
    if (!reduceMotion.matches) {
      chargeOffset += dt * 75;
    }
    drawCircuit(c);
    if (!reduceMotion.matches) rafId = requestAnimationFrame(animate);
  }

  bind(form, updateUI);
  form.onclick = (event) => {
    const btn = event.target.closest('[data-cir]');
    if (!btn) return;
    if (btn.dataset.cir === 'switch') switchOn = !switchOn;
    if (btn.dataset.cir === 'burn') lamp1Burned = !lamp1Burned;
    updateUI();
  };
  form.onreset = (event) => {
    event.preventDefault();
    mode.value = 'series';
    count.value = '2';
    voltage.value = '12';
    resistance.value = '12';
    switchOn = true;
    lamp1Burned = false;
    updateUI();
  };

  const stopTheme = onThemeChange(updateUI);
  updateUI();
  if (!reduceMotion.matches) rafId = requestAnimationFrame(animate);

  return () => {
    cancelAnimationFrame(rafId);
    stopTheme();
  };
}

/* ============================================================================
 * 3. Ondas, Luz, Cores e Espectro Eletromagnético (9º ano)
 * ========================================================================== */

function spectrumBand(freqLevel) {
  if (freqLevel < 15) return { name: 'Ondas de Rádio', color: '#94a3b8', desc: 'Menor frequência e maior comprimento de onda — usadas em rádio, TV e Wi-Fi.' };
  if (freqLevel < 30) return { name: 'Micro-ondas', color: '#f97316', desc: 'Usadas em radares, telefonia móvel e fornos de micro-ondas.' };
  if (freqLevel < 45) return { name: 'Infravermelho', color: '#ef4444', desc: 'Associado à radiação térmica (calor) e controles remotos.' };
  if (freqLevel < 72) {
    // Mapeia 45..72 no espectro visível (vermelho -> violeta)
    const u = (freqLevel - 45) / 27;
    const hue = Math.round((1 - u) * 270);
    const nm = Math.round(700 - u * 320);
    return { name: `Luz Visível (~${nm} nm)`, color: `hsl(${hue}, 90%, 60%)`, desc: `Faixa enxergada pelo olho humano (${nm} nm). Maior frequência aproxima-se do violeta; menor, do vermelho.` };
  }
  if (freqLevel < 85) return { name: 'Ultravioleta (UV)', color: '#a855f7', desc: 'Mais energética que a luz visível; presente na luz solar (exige protetor solar).' };
  if (freqLevel < 94) return { name: 'Raios X', color: '#38bdf8', desc: 'Alta frequência e alto poder de penetração; usada em radiografias médicas.' };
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
  form.innerHTML = `${select('mode', 'Explorar', [
    ['wave', 'Ondas e Espectro Eletromagnético'],
    ['rgb', 'Mistura Aditiva de Cores (RGB)'],
  ])}
  <div id="wave-controls">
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
  const H = 300;
  visual.innerHTML = `
    <div class="lab-caption">
      <strong id="wav-title">Onda Eletromagnética</strong>
      <span id="wav-badge" class="lab-badge">Luz Visível</span>
    </div>
    <canvas id="wav-canvas" width="${W}" height="${H}" class="phys-canvas" role="img" aria-label="Simulação de ondas eletromagnéticas e mistura aditiva de cores RGB"></canvas>
    <div id="rgb-summary" class="phys-rgb-swatch" hidden>
      <div><strong id="rgb-name">Branco</strong><p class="lab-note" id="rgb-code" style="margin:0.15rem 0 0">rgb(255, 255, 255)</p></div>
      <span id="rgb-dot" class="phys-swatch-dot"></span>
    </div>`;

  const canvas = visual.querySelector('#wav-canvas');
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const { mode, freq, amp, red, green, blue } = form.elements;
  const waveControls = form.querySelector('#wave-controls');
  const rgbControls = form.querySelector('#rgb-controls');
  const rgbSummary = visual.querySelector('#rgb-summary');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let rafId = null;
  const startTime = performance.now();

  function renderFrame(now) {
    const t = reduceMotion.matches ? 0 : (now - startTime) / 1000;
    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, W, H);

    if (mode.value === 'wave') {
      const fVal = Number(freq.value);
      const aVal = Number(amp.value);
      const band = spectrumBand(fVal);
      const cy = 126;

      // Eixo de equilíbrio
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(28, cy);
      ctx.lineTo(W - 28, cy);
      ctx.stroke();
      ctx.setLineDash([]);

      // Número de ciclos visíveis proporcional à frequência (menor λ = maior f)
      const k = 0.015 + (fVal / 100) * 0.095;
      const lambdaPx = (2 * Math.PI) / k;

      ctx.save();
      ctx.shadowColor = band.color;
      ctx.shadowBlur = 10;
      ctx.strokeStyle = band.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let x = 28; x <= W - 28; x += 2) {
        const y = cy - Math.sin(x * k - t * (2.2 + fVal * 0.05)) * aVal;
        if (x === 28) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();

      // Marca visual de um comprimento de onda λ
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

      // Barra do Espectro Eletromagnético na base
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

      // Cursor da frequência atual
      const mx = barX + ((fVal - 5) / 95) * barW;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(mx, barY - 6);
      ctx.lineTo(mx, barY + barH + 6);
      ctx.stroke();

      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 10px system-ui';
      ctx.textAlign = 'left';
      ctx.fillText('Rádio · Micro-ondas · IV', barX, barY + barH + 18);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText('Luz Visível', barX + barW * 0.58, barY + barH + 18);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('UV · Raios X · Gama', barX + barW, barY + barH + 18);
    } else {
      // Mistura Aditiva RGB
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

      ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
      ctx.font = '600 11.5px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(`R ${red.value}%`, cx - 108, cy - 52);
      ctx.fillText(`G ${green.value}%`, cx + 108, cy - 52);
      ctx.fillText(`B ${blue.value}%`, cx, cy + 132);
    }

    if (!reduceMotion.matches) rafId = requestAnimationFrame(renderFrame);
  }

  function updateUI() {
    const isWave = mode.value === 'wave';
    waveControls.hidden = !isWave;
    rgbControls.hidden = isWave;
    rgbSummary.hidden = isWave;

    for (const s of [freq, amp, red, green, blue]) setSlider(s);

    if (isWave) {
      const band = spectrumBand(Number(freq.value));
      visual.querySelector('#wav-title').textContent = 'Onda Eletromagnética';
      visual.querySelector('#wav-badge').textContent = band.name;
      result.textContent = `${band.name}: ${band.desc} Quanto maior a frequência, menor o comprimento de onda (λ).`;
    } else {
      const r = Math.round((Number(red.value) / 100) * 255);
      const g = Math.round((Number(green.value) / 100) * 255);
      const b = Math.round((Number(blue.value) / 100) * 255);
      const name = rgbColorName(r, g, b);
      visual.querySelector('#wav-title').textContent = 'Mistura Aditiva de Luz (RGB)';
      visual.querySelector('#wav-badge').textContent = 'Telas e projetores';
      visual.querySelector('#rgb-name').textContent = name;
      visual.querySelector('#rgb-code').textContent = `rgb(${r}, ${g}, ${b})`;
      visual.querySelector('#rgb-dot').style.background = `rgb(${r}, ${g}, ${b})`;
      result.textContent = `No modelo aditivo RGB (usado em telas e projetores), somar luzes primárias gera cores mais claras: ${name.toLowerCase()}.`;
    }

    if (reduceMotion.matches) renderFrame(performance.now());
  }

  bind(form, updateUI);
  form.onreset = (event) => {
    event.preventDefault();
    mode.value = 'wave';
    freq.value = '56';
    amp.value = '45';
    red.value = '100';
    green.value = '100';
    blue.value = '100';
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

export const physicsPractices = {
  'optica-lentes-corretivas': { start: opticsLab },
  'circuitos-energia-eletrica': { start: circuitsLab },
  'ondas-luz-cores': { start: wavesLab },
};
