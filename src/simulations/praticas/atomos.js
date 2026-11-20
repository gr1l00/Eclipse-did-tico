import { isDarkTheme, onThemeChange } from '../../shared/ui/theme.js';
import { bind, range, resetButton, select, setSlider } from './ui.js';

const ELEMENTS = [
  { z: 1, sym: 'H', name: 'Hidrogênio', defaultN: 0, stableN: [0, 1] },
  { z: 2, sym: 'He', name: 'Hélio', defaultN: 2, stableN: [1, 2] },
  { z: 3, sym: 'Li', name: 'Lítio', defaultN: 4, stableN: [3, 4] },
  { z: 4, sym: 'Be', name: 'Berílio', defaultN: 5, stableN: [5] },
  { z: 5, sym: 'B', name: 'Boro', defaultN: 6, stableN: [5, 6] },
  { z: 6, sym: 'C', name: 'Carbono', defaultN: 6, stableN: [6, 7] },
  { z: 7, sym: 'N', name: 'Nitrogênio', defaultN: 7, stableN: [7, 8] },
  { z: 8, sym: 'O', name: 'Oxigênio', defaultN: 8, stableN: [8, 9, 10] },
  { z: 9, sym: 'F', name: 'Flúor', defaultN: 10, stableN: [10] },
  { z: 10, sym: 'Ne', name: 'Neônio', defaultN: 10, stableN: [10, 11, 12] },
  { z: 11, sym: 'Na', name: 'Sódio', defaultN: 12, stableN: [12] },
  { z: 12, sym: 'Mg', name: 'Magnésio', defaultN: 12, stableN: [12, 13, 14] },
  { z: 13, sym: 'Al', name: 'Alumínio', defaultN: 14, stableN: [14] },
  { z: 14, sym: 'Si', name: 'Silício', defaultN: 14, stableN: [14, 15, 16] },
  { z: 15, sym: 'P', name: 'Fósforo', defaultN: 16, stableN: [16] },
  { z: 16, sym: 'S', name: 'Enxofre', defaultN: 16, stableN: [16, 17, 18, 20] },
  { z: 17, sym: 'Cl', name: 'Cloro', defaultN: 18, stableN: [18, 20] },
  { z: 18, sym: 'Ar', name: 'Argônio', defaultN: 22, stableN: [18, 20, 22] },
];

const MODELS = {
  builder: ['Montar átomo (Bohr)', 'O número de prótons (Z) identifica o elemento. Nêutrons definem o isótopo e a massa (A). Elétrons definem a carga elétrica.'],
  dalton: ['Dalton (1803)', 'Esfera maciça, homogênea e indivisível ("bola de bilhar"). Explicava a conservação das massas e as proporções fixas das reações.'],
  thomson: ['Thomson (1897)', 'Após descobrir o elétron, propôs uma esfera positiva com elétrons negativos incrustados ("pudim de passas"), ainda sem núcleo.'],
  rutherford: ['Rutherford (1911)', 'No experimento da folha de ouro, a maioria das partículas alfa atravessou o espaço vazio e poucas sofreram forte desvio — revelando um núcleo minúsculo, denso e positivo.'],
  bohr: ['Bohr (1913)', 'Elétrons ocupam níveis discretos de energia (camadas). Ao absorver um fóton, saltam para um nível mais externo; ao retornar, emitem luz.'],
};

const SIZE = 340;
const CX = SIZE / 2;
const CY = SIZE / 2;

function getShellDistribution(electrons) {
  let rem = electrons;
  return [2, 8, 8].map((cap) => {
    const count = Math.min(cap, rem);
    rem -= count;
    return count;
  });
}

function drawNucleusCluster(ctx, protons, neutrons, t) {
  const total = protons + neutrons;
  // Monta uma lista intercalada de prótons e nêutrons
  const nucleons = [];
  let pLeft = protons;
  let nLeft = neutrons;
  for (let i = 0; i < total; i += 1) {
    if (pLeft > 0 && (nLeft === 0 || i % 2 === 0)) {
      nucleons.push('p');
      pLeft -= 1;
    } else {
      nucleons.push('n');
      nLeft -= 1;
    }
  }

  const particleR = total > 24 ? 5.2 : total > 10 ? 6.2 : 7.4;
  const spread = total === 1 ? 0 : Math.min(26, 6 + Math.sqrt(total) * 3.8);

  // Brilho suave do núcleo
  const glow = ctx.createRadialGradient(CX, CY, 2, CX, CY, spread + 16);
  glow.addColorStop(0, 'rgba(248, 113, 113, 0.35)');
  glow.addColorStop(1, 'rgba(248, 113, 113, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(CX, CY, spread + 16, 0, Math.PI * 2);
  ctx.fill();

  nucleons.forEach((kind, i) => {
    const r = total === 1 ? 0 : spread * Math.sqrt((i + 0.5) / total);
    const angle = i * 2.39996 + t * 0.22;
    const x = CX + Math.cos(angle) * r + Math.sin(t * 3 + i) * 0.6;
    const y = CY + Math.sin(angle) * r + Math.cos(t * 2.7 + i) * 0.6;

    const grad = ctx.createRadialGradient(x - 2, y - 2, 1, x, y, particleR);
    if (kind === 'p') {
      grad.addColorStop(0, '#fca5a5');
      grad.addColorStop(1, '#dc2626');
    } else {
      grad.addColorStop(0, '#cbd5e1');
      grad.addColorStop(1, '#475569');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, particleR, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawElectron(ctx, x, y) {
  ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
  ctx.beginPath();
  ctx.arc(x, y, 9.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(x, y, 5.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0c1c30';
  ctx.font = '700 9px system-ui';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('−', x, y + 0.5);
}

function drawScene(ctx, state, t) {
  const { mode, protons, neutrons, electrons, bohrLevel, photonAnim } = state;

  ctx.fillStyle = '#0c1526';
  ctx.fillRect(0, 0, SIZE, SIZE);

  if (mode === 'builder') {
    const shells = getShellDistribution(electrons);
    const radii = [56, 94, 132];
    const shellNames = ['K', 'L', 'M'];

    shells.forEach((count, sIdx) => {
      const r = radii[sIdx];
      ctx.strokeStyle = count > 0 ? 'rgba(148, 163, 184, 0.42)' : 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(CX, CY, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
      ctx.font = '600 10px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(shellNames[sIdx], CX, CY - r - 6);

      const speed = (sIdx % 2 === 0 ? 1 : -1) * (0.7 - sIdx * 0.16);
      for (let i = 0; i < count; i += 1) {
        const theta = (i * 2 * Math.PI) / count + t * speed + sIdx * 0.4;
        drawElectron(ctx, CX + Math.cos(theta) * r, CY + Math.sin(theta) * r);
      }
    });

    drawNucleusCluster(ctx, protons, neutrons, t);
  } else if (mode === 'dalton') {
    const grad = ctx.createRadialGradient(CX - 32, CY - 34, 10, CX, CY, 96);
    grad.addColorStop(0, '#93c5fd');
    grad.addColorStop(0.55, '#2563eb');
    grad.addColorStop(1, '#1e3a8a');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(CX, CY, 92, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '600 13px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('Esfera maciça e indivisível', CX, SIZE - 26);
  } else if (mode === 'thomson') {
    const grad = ctx.createRadialGradient(CX - 20, CY - 20, 12, CX, CY, 98);
    grad.addColorStop(0, 'rgba(244, 114, 182, 0.78)');
    grad.addColorStop(1, 'rgba(157, 23, 77, 0.78)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(CX, CY, 94, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 228, 230, 0.75)';
    ctx.font = '700 18px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const [px, py] of [[-46, -18], [4, -52], [44, 14], [-10, 48], [16, -4]]) {
      ctx.fillText('+', CX + px, CY + py);
    }

    const spots = [[-44, -46], [42, -38], [-54, 24], [38, 48], [-8, -22], [12, 26], [-24, 52], [58, -4]];
    spots.forEach(([ox, oy], i) => {
      const ex = CX + ox + Math.sin(t * 2.2 + i) * 3;
      const ey = CY + oy + Math.cos(t * 2 + i * 1.4) * 3;
      drawElectron(ctx, ex, ey);
    });
  } else if (mode === 'rutherford') {
    // Feixe animado de partículas alfa (experimento da folha de ouro)
    const lanes = [-108, -72, -36, -11, 13, 44, 80, 112];
    lanes.forEach((laneY, idx) => {
      const p = (t * 0.42 + idx * 0.14) % 1;
      const startX = 12;
      const x = startX + p * (SIZE - 24);
      const nearNucleus = Math.abs(laneY) < 22;

      let y = CY + laneY;
      let drawX = x;
      if (nearNucleus && x > CX - 24) {
        // Forte desvio coulombiano perto do núcleo positivo!
        const progress = (x - (CX - 24)) / (SIZE - (CX - 24));
        const sign = laneY < 0 ? -1 : 1;
        drawX = CX - 24 - progress * 120;
        y = CY + laneY + sign * progress * 118;
      }

      // Trilha
      ctx.strokeStyle = nearNucleus ? 'rgba(251, 191, 36, 0.55)' : 'rgba(251, 191, 36, 0.25)';
      ctx.lineWidth = nearNucleus ? 1.8 : 1.1;
      ctx.beginPath();
      if (nearNucleus) {
        ctx.moveTo(12, CY + laneY);
        ctx.lineTo(CX - 22, CY + laneY);
        ctx.lineTo(drawX, y);
      } else {
        ctx.moveTo(12, y);
        ctx.lineTo(drawX, y);
      }
      ctx.stroke();

      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(drawX, y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    });

    // Órbitas elípticas sutis + elétrons
    for (let k = 0; k < 3; k += 1) {
      ctx.save();
      ctx.translate(CX, CY);
      ctx.rotate((k * Math.PI) / 3);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(0, 0, 112, 42, 0, 0, Math.PI * 2);
      ctx.stroke();

      const ang = t * (1.2 + k * 0.2) + k * 2.1;
      drawElectron(ctx, Math.cos(ang) * 112, Math.sin(ang) * 42);
      ctx.restore();
    }

    // Núcleo minúsculo e denso
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(CX, CY, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '700 12px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+', CX, CY + 0.5);

    ctx.fillStyle = 'rgba(251, 191, 36, 0.85)';
    ctx.font = '600 10.5px system-ui';
    ctx.fillText('Feixe de partículas α (folha de ouro)', CX, SIZE - 16);
  } else if (mode === 'bohr') {
    const radii = [52, 92, 132];
    radii.forEach((r, idx) => {
      const active = idx + 1 === bohrLevel;
      ctx.strokeStyle = active ? 'rgba(56, 189, 248, 0.7)' : 'rgba(148, 163, 184, 0.3)';
      ctx.lineWidth = active ? 1.8 : 1.1;
      ctx.beginPath();
      ctx.arc(CX, CY, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = active ? '#7dd3fc' : 'rgba(148, 163, 184, 0.7)';
      ctx.font = '600 10.5px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(`n = ${idx + 1}`, CX, CY - r - 8);
    });

    // Núcleo do hidrogênio
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(CX, CY, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '700 12px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+', CX, CY + 0.5);

    // Elétron no nível atual
    const r = radii[bohrLevel - 1];
    const ang = t * (1.3 - (bohrLevel - 1) * 0.28);
    const ex = CX + Math.cos(ang) * r;
    const ey = CY + Math.sin(ang) * r;
    drawElectron(ctx, ex, ey);

    // Onda do fóton (absorção ou emissão)
    if (photonAnim && t - photonAnim.start < 1.35) {
      const p = (t - photonAnim.start) / 1.35;
      const dir = photonAnim.kind === 'emit' ? 1 : -1;
      const dist = photonAnim.kind === 'emit' ? r + p * 120 : r + (1 - p) * 120;
      const px = CX + Math.cos(photonAnim.angle) * dist;
      const py = CY + Math.sin(photonAnim.angle) * dist;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(photonAnim.angle);
      ctx.strokeStyle = photonAnim.kind === 'emit' ? '#34d399' : '#fbbf24';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let s = -18; s <= 18; s += 2) {
        const wy = Math.sin(s * 0.45 - t * 14 * dir) * 5;
        if (s === -18) ctx.moveTo(s, wy);
        else ctx.lineTo(s, wy);
      }
      ctx.stroke();
      ctx.restore();
    }
  }
}

export function atoms({ form, visual, result, example }) {
  form.innerHTML = `${select('renderMode', 'Visualização', [
    ['3d', '3D Interativo'],
    ['2d', '2D Plano'],
  ])}
    ${select('model', 'Modelo atômico', Object.entries(MODELS).map(([id, [name]]) => [id, name]))}
    <div id="build-controls">
      ${range('protons', 'Prótons (Z)', 1, 18, 6)}
      ${range('neutrons', 'Nêutrons (N)', 0, 24, 6)}
      ${range('electrons', 'Elétrons (e⁻)', 0, 18, 6)}
      <div class="lab-actions" style="margin-bottom:0.85rem">
        <button type="button" data-preset="1,0,1">H</button>
        <button type="button" data-preset="6,6,6">C</button>
        <button type="button" data-preset="8,8,8">O</button>
        <button type="button" data-preset="11,12,10">Na⁺</button>
        <button type="button" data-preset="17,18,18">Cl⁻</button>
      </div>
    </div>
    <div id="bohr-controls" hidden class="lab-actions" style="margin-bottom:0.85rem">
      <button type="button" class="lab-btn-primary" data-bohr="absorb">Absorver fóton (subir nível)</button>
      <button type="button" data-bohr="emit">Emitir fóton (descer nível)</button>
    </div>
    ${resetButton}`;

  const { renderMode, model, protons, neutrons, electrons } = form.elements;
  const builderControls = form.querySelector('#build-controls');
  const bohrControls = form.querySelector('#bohr-controls');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  const animState = {
    mode: 'builder',
    protons: 6,
    neutrons: 6,
    electrons: 6,
    bohrLevel: 1,
    photonAnim: null,
  };

  let rafId = null;
  let atom3d = null;
  let atom3dLoading = false;
  let disposed = false;
  const startTime = performance.now();

  visual.innerHTML = `
    <div class="lab-caption">
      <strong id="atom-model-name"></strong>
      <span id="atom-scale-tag" class="lab-badge">Fora de escala</span>
    </div>
    <div id="atom-3d-host" style="width:100%;height:340px;border-radius:10px;overflow:hidden;cursor:grab"></div>
    <p id="atom-3d-hint" class="lab-note">Arraste para girar o átomo em 3D e use o scroll para dar zoom.</p>
    <div class="atom-stage-wrap" hidden>
      <canvas id="atom-canvas" width="${SIZE}" height="${SIZE}" role="img" aria-label="Representação animada do átomo"></canvas>
    </div>
    <div id="atom-details" class="atom-reading"></div>`;

  const host3D = visual.querySelector('#atom-3d-host');
  const hint3D = visual.querySelector('#atom-3d-hint');
  const stage2D = visual.querySelector('.atom-stage-wrap');
  const canvas = visual.querySelector('#atom-canvas');
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(SIZE * dpr);
  canvas.height = Math.round(SIZE * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  async function ensureAtom3D() {
    if (atom3d) {
      atom3d.update(animState);
      return;
    }
    if (atom3dLoading || disposed) return;
    atom3dLoading = true;
    try {
      const mod = await import('./atom3d.js');
      if (disposed) return;
      atom3d = mod.mountAtom3D(host3D);
      atom3d.update(animState);
    } finally {
      atom3dLoading = false;
    }
  }

  function renderFrame(now) {
    if (renderMode.value === '3d') return;
    const t = reduceMotion.matches ? 0.5 : (now - startTime) / 1000;
    drawScene(ctx, animState, t);
    if (!reduceMotion.matches) {
      rafId = requestAnimationFrame(renderFrame);
    }
  }

  function update(event) {
    const z = Number(protons.value);
    const el = ELEMENTS[z - 1];
    if (event?.target === protons) {
      neutrons.value = el.defaultN;
      electrons.value = z;
    }

    for (const slider of [protons, neutrons, electrons]) setSlider(slider);

    const n = Number(neutrons.value);
    const e = Number(electrons.value);
    const charge = z - e;
    const chargeSymbol = charge === 0 ? '' : `${Math.abs(charge) === 1 ? '' : Math.abs(charge)}${charge < 0 ? '−' : '+'}`;
    const ionType = charge === 0 ? 'Átomo neutro' : charge > 0 ? `Cátion (${chargeSymbol})` : `Ânion (${chargeSymbol})`;
    const isStable = el.stableN.includes(n);
    const shells = getShellDistribution(e);
    const shellText = ['K', 'L', 'M'].map((name, i) => `${name}: ${shells[i]}`).join(' · ');

    animState.mode = model.value;
    animState.protons = z;
    animState.neutrons = n;
    animState.electrons = e;

    const [name, description] = MODELS[model.value];
    const isBuild = model.value === 'builder';
    const isBohr = model.value === 'bohr';
    const is3D = renderMode.value === '3d';

    builderControls.hidden = !isBuild;
    bohrControls.hidden = !isBohr;
    host3D.hidden = !is3D;
    hint3D.hidden = !is3D;
    stage2D.hidden = is3D;

    visual.querySelector('#atom-model-name').textContent = name;
    const details = visual.querySelector('#atom-details');

    if (isBuild) {
      details.innerHTML = `
        <div class="atom-symbol-line">
          <strong><sup>${z + n}</sup><sub>${z}</sub>${el.sym}<sup>${chargeSymbol}</sup></strong>
          <div class="atom-meta-stack">
            <span class="atom-element-name">${el.name}</span>
            <span class="atom-tags">
              <span class="lab-badge">${ionType}</span>
              <span class="lab-badge ${isStable ? 'lab-badge--accent' : 'lab-badge--warn'}">${isStable ? 'Isótopo estável' : 'Isótopo instável'}</span>
            </span>
          </div>
        </div>
        <p class="atom-shells">Camadas eletrônicas: <strong>${shellText}</strong></p>`;
      result.textContent = `${el.name} (${el.sym}): número atômico Z = ${z}, massa A = ${z + n} (${z}p + ${n}n), ${e} elétrons (${ionType.toLowerCase()}).`;
    } else if (isBohr) {
      const absorbBtn = bohrControls.querySelector('[data-bohr="absorb"]');
      const emitBtn = bohrControls.querySelector('[data-bohr="emit"]');
      absorbBtn.disabled = animState.bohrLevel >= 3;
      emitBtn.disabled = animState.bohrLevel <= 1;
      details.innerHTML = `<p class="atom-shells">Elétron atualmente no nível <strong>n = ${animState.bohrLevel}</strong> (estado ${animState.bohrLevel === 1 ? 'fundamental' : 'excitado'}).</p>`;
      result.textContent = description;
    } else {
      details.innerHTML = '';
      result.textContent = description;
    }

    cancelAnimationFrame(rafId);
    if (is3D) {
      ensureAtom3D();
    } else {
      renderFrame(performance.now());
    }
  }

  bind(form, update);

  form.onclick = (event) => {
    const presetBtn = event.target.closest('[data-preset]');
    if (presetBtn) {
      const [p, n, e] = presetBtn.dataset.preset.split(',').map(Number);
      protons.value = p;
      neutrons.value = n;
      electrons.value = e;
      update();
      return;
    }

    const bohrBtn = event.target.closest('[data-bohr]');
    if (bohrBtn) {
      const nowSec = (performance.now() - startTime) / 1000;
      let photonKind = null;
      if (bohrBtn.dataset.bohr === 'absorb' && animState.bohrLevel < 3) {
        animState.bohrLevel += 1;
        animState.photonAnim = { kind: 'absorb', start: nowSec, angle: -0.4 };
        photonKind = 'absorb';
      } else if (bohrBtn.dataset.bohr === 'emit' && animState.bohrLevel > 1) {
        animState.bohrLevel -= 1;
        animState.photonAnim = { kind: 'emit', start: nowSec, angle: -0.4 };
        photonKind = 'emit';
      }
      update();
      if (photonKind && atom3d) atom3d.triggerPhoton(photonKind);
    }
  };

  form.onreset = (event) => {
    event.preventDefault();
    renderMode.value = '3d';
    model.value = 'builder';
    protons.value = '6';
    neutrons.value = '6';
    electrons.value = '6';
    animState.bohrLevel = 1;
    update();
  };

  example.onclick = () => {
    model.value = 'builder';
    protons.value = 11;
    neutrons.value = 12;
    electrons.value = 10;
    update();
  };

  const stopTheme = onThemeChange(() => {
    if (renderMode.value === '2d' && reduceMotion.matches) renderFrame(performance.now());
  });

  update();

  return () => {
    disposed = true;
    cancelAnimationFrame(rafId);
    atom3d?.dispose();
    stopTheme();
  };
}
