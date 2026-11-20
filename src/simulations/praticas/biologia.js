import { isDarkTheme, onThemeChange } from '../../shared/ui/theme.js';
import { bind, clamp, fmt, percent, range, resetButton, select, setSlider } from './ui.js';
import './biologia.css';

/* ============================================================================
 * 1. Célula Animal e Vegetal (6º ano) — Ilustração científica detalhada em 2D
 * ========================================================================== */

const ORGANELLES = {
  nucleo: {
    name: 'Núcleo e Nucléolo',
    plantOnly: false,
    color: '#c084fc',
    desc: 'Armazena o DNA (material genético) protegido pela carioteca e coordena todas as atividades celulares.',
  },
  reticulo: {
    name: 'Retículo e Golgi',
    plantOnly: false,
    color: '#f472b6',
    desc: 'O retículo endoplasmático fabrica e transporta proteínas/lipídios; o complexo de Golgi empacota e distribui substâncias.',
  },
  mitocondria: {
    name: 'Mitocôndria',
    plantOnly: false,
    color: '#fb7185',
    desc: 'Realiza a respiração celular em suas cristas internas, convertendo glicose e O₂ em energia (ATP).',
  },
  membrana: {
    name: 'Membrana plasmática',
    plantOnly: false,
    color: '#38bdf8',
    desc: 'Bicamada lipídica flexível que delimita a célula e seleciona o que entra e sai.',
  },
  citoplasma: {
    name: 'Citoplasma',
    plantOnly: false,
    color: '#60a5fa',
    desc: 'Meio aquoso (citosol) onde ficam suspensas as organelas e acontecem reações vitais.',
  },
  ribossomos: {
    name: 'Ribossomos',
    plantOnly: false,
    color: '#fbbf24',
    desc: 'Grânulos responsáveis pela síntese (montagem) das proteínas da célula.',
  },
  parede: {
    name: 'Parede celular',
    plantOnly: true,
    color: '#22c55e',
    desc: 'Exclusiva da célula vegetal: camada espessa e rígida de celulose que sustenta a planta e protege contra rompimento.',
  },
  cloroplasto: {
    name: 'Cloroplasto',
    plantOnly: true,
    color: '#10b981',
    desc: 'Exclusivo da célula vegetal: contém pilhas de tilacoides com clorofila para realizar a fotossíntese.',
  },
  vacuolo: {
    name: 'Vacúolo central',
    plantOnly: true,
    color: '#0ea5e9',
    desc: 'Grande bolsa hídrica típica da célula vegetal: armazena água e mantém a firmeza (turgidez) das folhas.',
  },
};

function drawDetailedMito(ctx, x, y, scale, rot, highlighted) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const rx = 18 * scale;
  const ry = 8.5 * scale;

  if (highlighted) {
    ctx.shadowColor = '#fb7185';
    ctx.shadowBlur = 14;
  }
  const g = ctx.createLinearGradient(-rx, -ry, rx, ry);
  g.addColorStop(0, '#fb7185');
  g.addColorStop(1, '#be123c');
  ctx.fillStyle = g;
  ctx.strokeStyle = highlighted ? '#ffe4e6' : '#fda4af';
  ctx.lineWidth = highlighted ? 2 : 1.1;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cristas mitocondriais internas (zigue-zague orgânico)
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255, 228, 230, 0.72)';
  ctx.lineWidth = 1.2 * scale;
  ctx.beginPath();
  ctx.moveTo(-rx * 0.65, 0);
  for (let i = -2; i <= 2; i += 1) {
    ctx.lineTo(i * rx * 0.24, (i % 2 === 0 ? -1 : 1) * ry * 0.48);
  }
  ctx.lineTo(rx * 0.65, 0);
  ctx.stroke();
  ctx.restore();
}

function drawDetailedChloroplast(ctx, x, y, scale, rot, highlighted) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const rx = 17 * scale;
  const ry = 8.5 * scale;

  if (highlighted) {
    ctx.shadowColor = '#34d399';
    ctx.shadowBlur = 14;
  }
  const g = ctx.createLinearGradient(-rx, -ry, rx, ry);
  g.addColorStop(0, '#34d399');
  g.addColorStop(1, '#15803d');
  ctx.fillStyle = g;
  ctx.strokeStyle = highlighted ? '#d1fae5' : '#6ee7b7';
  ctx.lineWidth = highlighted ? 2 : 1.1;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Pilhas de tilacoides (grana) no interior do cloroplasto
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(187, 247, 208, 0.75)';
  for (const gx of [-7.5, 0, 7.5]) {
    for (const gy of [-2.4, 0, 2.4]) {
      ctx.beginPath();
      ctx.ellipse(gx * scale, gy * scale, 3 * scale, 1 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawDetailedNucleus(ctx, x, y, r, highlighted) {
  ctx.save();
  if (highlighted) {
    ctx.shadowColor = '#c084fc';
    ctx.shadowBlur = 18;
  }
  const ng = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.12, x, y, r);
  ng.addColorStop(0, '#e9d5ff');
  ng.addColorStop(0.5, '#9333ea');
  ng.addColorStop(1, '#4c1d95');
  ctx.fillStyle = ng;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  // Carioteca (envelope nuclear com poros)
  ctx.strokeStyle = highlighted ? '#faf5ff' : 'rgba(216, 180, 254, 0.75)';
  ctx.lineWidth = highlighted ? 2.6 : 1.6;
  ctx.setLineDash([5, 3]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Filamentos sutis de cromatina + nucléolo central
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(243, 232, 255, 0.28)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(x + r * 0.1, y - r * 0.05, r * 0.56, 0.4, 2.6);
  ctx.stroke();

  const nuc = ctx.createRadialGradient(x - r * 0.2, y - r * 0.15, 1, x - r * 0.14, y - r * 0.1, r * 0.36);
  nuc.addColorStop(0, '#581c87');
  nuc.addColorStop(1, '#2e1065');
  ctx.fillStyle = nuc;
  ctx.beginPath();
  ctx.arc(x - r * 0.14, y - r * 0.08, r * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGolgiAndER(ctx, nx, ny, nr, scale, highlighted) {
  ctx.save();
  if (highlighted) {
    ctx.shadowColor = '#f472b6';
    ctx.shadowBlur = 12;
  }
  ctx.strokeStyle = highlighted ? '#fbcfe8' : 'rgba(244, 114, 182, 0.72)';
  ctx.lineWidth = highlighted ? 3.2 : 2.2;
  ctx.lineCap = 'round';

  // Retículo endoplasmático abraçando o núcleo
  for (let i = 1; i <= 3; i += 1) {
    ctx.beginPath();
    ctx.arc(nx, ny, nr + i * 6.5 * scale, -0.6, 1.35);
    ctx.stroke();
  }

  // Complexo de Golgi (cisternas empilhadas próximas)
  const gx = nx + nr + 22 * scale;
  const gy = ny + 20 * scale;
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(gx - 12 * scale, gy + i * 5.5 * scale);
    ctx.quadraticCurveTo(gx, gy - 4 * scale + i * 5.5 * scale, gx + 12 * scale, gy + i * 5.5 * scale);
    ctx.stroke();
  }
  ctx.restore();
}

function roundedHexPath(ctx, cx, cy, rx, ry, corner = 16) {
  const pts = Array.from({ length: 6 }, (_, i) => {
    const a = (i * Math.PI) / 3 - Math.PI / 6;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
  });
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const prev = pts[(i + 5) % 6];
    const curr = pts[i];
    const next = pts[(i + 1) % 6];
    const d1 = Math.hypot(curr[0] - prev[0], curr[1] - prev[1]);
    const d2 = Math.hypot(next[0] - curr[0], next[1] - curr[1]);
    const c = Math.min(corner, d1 * 0.35, d2 * 0.35);
    const p1x = curr[0] - ((curr[0] - prev[0]) / d1) * c;
    const p1y = curr[1] - ((curr[1] - prev[1]) / d1) * c;
    const p2x = curr[0] + ((next[0] - curr[0]) / d2) * c;
    const p2y = curr[1] + ((next[1] - curr[1]) / d2) * c;
    if (i === 0) ctx.moveTo(p1x, p1y);
    else ctx.lineTo(p1x, p1y);
    ctx.quadraticCurveTo(curr[0], curr[1], p2x, p2y);
  }
  ctx.closePath();
}

function cellsLab({ form, visual, result }) {
  form.innerHTML = `${select('view', 'Visualização', [
    ['3d-plant', '3D · Célula Vegetal (corte)'],
    ['3d-animal', '3D · Célula Animal (corte)'],
    ['both', '2D · Comparar lado a lado'],
    ['animal', '2D · Célula Animal'],
    ['plant', '2D · Célula Vegetal'],
  ])}
  <div class="lab-field"><label>Organela em destaque</label></div>
  <div class="bio-chips" id="org-chips">
    ${Object.entries(ORGANELLES).map(([id, o]) =>
      `<button type="button" data-org="${id}">${o.name}${o.plantOnly ? ' *' : ''}</button>`).join('')}
  </div>
  ${resetButton}`;

  const W = 560;
  const H = 326;
  visual.innerHTML = `
    <div class="lab-caption">
      <strong id="cell-title">Célula Vegetal 3D (corte)</strong>
      <span id="cell-tag" class="lab-badge">Presente em ambas</span>
    </div>
    <div id="cell-3d-host" class="bio-canvas" style="height:340px;overflow:hidden;cursor:grab"></div>
    <canvas id="cell-canvas" width="${W}" height="${H}" class="bio-canvas bio-canvas--interactive" hidden role="img" aria-label="Ilustração interativa de célula animal e célula vegetal"></canvas>
    <p id="cell-3d-hint" class="lab-note">Arraste para girar a célula em 3D, use o scroll para zoom e clique nas organelas ao lado para destacar.</p>
    <p class="lab-note">* Exclusivas da célula vegetal: parede celular de celulose, cloroplastos e grande vacúolo central.</p>`;

  const host3D = visual.querySelector('#cell-3d-host');
  const hint3D = visual.querySelector('#cell-3d-hint');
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
  let cell3d = null;
  let cell3dLoading = false;
  let disposed = false;
  const startTime = performance.now();

  async function ensureCell3D(type) {
    if (cell3d) {
      cell3d.setCellType(type);
      cell3d.setHighlight(selectedOrg);
      return;
    }
    if (cell3dLoading || disposed) return;
    cell3dLoading = true;
    try {
      const mod = await import('./cell3d.js');
      if (disposed) return;
      cell3d = mod.mountCell3D(host3D);
      cell3d.setCellType(viewSelect.value === '3d-animal' ? 'animal' : 'plant');
      cell3d.setHighlight(selectedOrg);
    } finally {
      cell3dLoading = false;
    }
  }

  function drawAnimalCell(cx, cy, scale, t, zones) {
    const hl = (id) => selectedOrg === id;
    const rx = 104 * scale;
    const ry = 90 * scale;

    // Forma orgânica levemente ondulada (membrana flexível sem parede rígida)
    const traceMembrane = (factor = 1) => {
      ctx.beginPath();
      const steps = 64;
      for (let i = 0; i <= steps; i += 1) {
        const a = (i / steps) * Math.PI * 2;
        const wobble = 1 + 0.032 * Math.sin(a * 3 + 0.4) + 0.018 * Math.cos(a * 5 - t * 0.6);
        const px = cx + Math.cos(a) * rx * factor * wobble;
        const py = cy + Math.sin(a) * ry * factor * wobble;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };

    // Halo externo suave + bicamada da membrana
    const bgGrad = ctx.createRadialGradient(cx - 24 * scale, cy - 22 * scale, 10, cx, cy, rx * 1.1);
    bgGrad.addColorStop(0, hl('citoplasma') ? 'rgba(56, 189, 248, 0.34)' : 'rgba(56, 189, 248, 0.2)');
    bgGrad.addColorStop(1, 'rgba(15, 23, 42, 0.82)');

    traceMembrane(1);
    ctx.fillStyle = bgGrad;
    ctx.fill();
    ctx.strokeStyle = hl('membrana') ? '#bae6fd' : '#38bdf8';
    ctx.lineWidth = hl('membrana') ? 4.5 : 2.6;
    ctx.stroke();

    traceMembrane(0.955);
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Retículo + Golgi ao redor do núcleo
    const nx = cx - 16 * scale;
    const ny = cy - 8 * scale;
    const nr = 28 * scale;
    drawGolgiAndER(ctx, nx, ny, nr, scale, hl('reticulo'));
    zones.push({ id: 'reticulo', x: nx + nr + 18 * scale, y: ny + 18 * scale, r: 22 * scale });

    // Ribossomos
    const ribos = [[-60, -34], [-42, 48], [52, -38], [62, 16], [12, -58], [-64, 14], [24, 56]];
    for (const [ox, oy] of ribos) {
      ctx.fillStyle = hl('ribossomos') ? '#fde047' : 'rgba(251, 191, 36, 0.78)';
      ctx.beginPath();
      ctx.arc(cx + ox * scale, cy + oy * scale, hl('ribossomos') ? 4 * scale : 2.2 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    zones.push({ id: 'ribossomos', x: cx - 60 * scale, y: cy - 34 * scale, r: 16 * scale });

    // Mitocôndrias detalhadas
    const mitos = [[48, -32, 0.55], [-54, 32, -0.45], [30, 50, 0.2]];
    for (const [ox, oy, rot] of mitos) {
      const mx = cx + ox * scale + Math.sin(t * 1.1 + ox) * 1.5;
      const my = cy + oy * scale + Math.cos(t * 1 + oy) * 1.5;
      drawDetailedMito(ctx, mx, my, scale, rot, hl('mitocondria'));
      zones.push({ id: 'mitocondria', x: mx, y: my, r: 18 * scale });
    }

    // Núcleo detalhado
    drawDetailedNucleus(ctx, nx, ny, nr, hl('nucleo'));
    zones.push({ id: 'nucleo', x: nx, y: ny, r: nr + 4 });
    zones.push({ id: 'membrana', x: cx, y: cy, r: rx + 4, ringOnly: true, innerR: rx - 14 });
    zones.push({ id: 'citoplasma', x: cx, y: cy, r: rx - 14 });

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 12.5px -apple-system, BlinkMacSystemFont, Inter Variable, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Célula Animal', cx, cy + ry + 24);
  }

  function drawPlantCell(cx, cy, scale, t, zones) {
    const hl = (id) => selectedOrg === id;
    const rx = 112 * scale;
    const ry = 100 * scale;

    // Parede celular espessa (celulose com cantos arredondados e gradiente orgânico)
    const wallGrad = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
    wallGrad.addColorStop(0, hl('parede') ? '#4ade80' : '#22c55e');
    wallGrad.addColorStop(1, '#14532d');

    roundedHexPath(ctx, cx, cy, rx, ry, 20 * scale);
    ctx.fillStyle = hl('parede') ? 'rgba(34, 197, 94, 0.34)' : 'rgba(22, 163, 74, 0.2)';
    ctx.fill();
    ctx.strokeStyle = wallGrad;
    ctx.lineWidth = hl('parede') ? 9 * scale : 7 * scale;
    ctx.stroke();

    // Interior: membrana plasmática + citosol
    const cytoGrad = ctx.createRadialGradient(cx, cy, 12, cx, cy, rx);
    cytoGrad.addColorStop(0, hl('citoplasma') ? 'rgba(56, 189, 248, 0.32)' : 'rgba(16, 185, 129, 0.16)');
    cytoGrad.addColorStop(1, 'rgba(10, 22, 30, 0.88)');

    roundedHexPath(ctx, cx, cy, rx - 7 * scale, ry - 7 * scale, 15 * scale);
    ctx.fillStyle = cytoGrad;
    ctx.fill();
    ctx.strokeStyle = hl('membrana') ? '#bae6fd' : 'rgba(56, 189, 248, 0.72)';
    ctx.lineWidth = hl('membrana') ? 3.2 : 1.6;
    ctx.stroke();

    // Grande vacúolo central com brilho aquoso
    const vx = cx - 18 * scale;
    const vy = cy + 12 * scale;
    const vacGrad = ctx.createRadialGradient(vx - 14 * scale, vy - 12 * scale, 4, vx, vy, 54 * scale);
    vacGrad.addColorStop(0, hl('vacuolo') ? 'rgba(186, 230, 253, 0.58)' : 'rgba(125, 211, 252, 0.38)');
    vacGrad.addColorStop(1, 'rgba(14, 165, 233, 0.14)');
    ctx.save();
    if (hl('vacuolo')) {
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 16;
    }
    ctx.fillStyle = vacGrad;
    ctx.strokeStyle = hl('vacuolo') ? '#e0f2fe' : 'rgba(125, 211, 252, 0.65)';
    ctx.lineWidth = hl('vacuolo') ? 2.6 : 1.4;
    ctx.beginPath();
    ctx.ellipse(vx, vy, 46 * scale, 34 * scale, -0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    zones.push({ id: 'vacuolo', x: vx, y: vy, r: 38 * scale });

    // Núcleo + Retículo/Golgi deslocados para o quadrante superior direito
    const nx = cx + 40 * scale;
    const ny = cy - 28 * scale;
    const nr = 22 * scale;
    drawGolgiAndER(ctx, nx, ny, nr, scale * 0.78, hl('reticulo'));
    zones.push({ id: 'reticulo', x: nx + 18 * scale, y: ny + 26 * scale, r: 18 * scale });
    drawDetailedNucleus(ctx, nx, ny, nr, hl('nucleo'));
    zones.push({ id: 'nucleo', x: nx, y: ny, r: nr + 4 });

    // Cloroplastos detalhados com grana
    const chloros = [[-54, -34, 0.35], [-52, 42, -0.3], [46, 38, 0.65], [-2, -56, 0.08]];
    for (const [ox, oy, rot] of chloros) {
      const mx = cx + ox * scale + Math.sin(t * 1 + ox) * 1.4;
      const my = cy + oy * scale + Math.cos(t * 0.95 + oy) * 1.4;
      drawDetailedChloroplast(ctx, mx, my, scale, rot, hl('cloroplasto'));
      zones.push({ id: 'cloroplasto', x: mx, y: my, r: 17 * scale });
    }

    // Mitocôndrias detalhadas
    const mitos = [[58, 4, 0.9], [-12, 60, -0.15]];
    for (const [ox, oy, rot] of mitos) {
      const mx = cx + ox * scale;
      const my = cy + oy * scale;
      drawDetailedMito(ctx, mx, my, scale * 0.85, rot, hl('mitocondria'));
      zones.push({ id: 'mitocondria', x: mx, y: my, r: 15 * scale });
    }

    // Ribossomos
    for (const [ox, oy] of [[18, 56], [-66, 4], [28, -56]]) {
      ctx.fillStyle = hl('ribossomos') ? '#fde047' : 'rgba(251, 191, 36, 0.75)';
      ctx.beginPath();
      ctx.arc(cx + ox * scale, cy + oy * scale, hl('ribossomos') ? 3.8 * scale : 2.1 * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    zones.push({ id: 'parede', x: cx, y: cy, r: rx + 6, ringOnly: true, innerR: rx - 16 });
    zones.push({ id: 'citoplasma', x: cx, y: cy, r: rx - 16 });

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 12.5px -apple-system, BlinkMacSystemFont, Inter Variable, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Célula Vegetal', cx, cy + ry + 20);
  }

  function renderFrame(now) {
    if (viewSelect.value.startsWith('3d-')) return;
    const t = reduceMotion.matches ? 0 : (now - startTime) / 1000;
    const bg = ctx.createRadialGradient(W / 2, H / 2, 24, W / 2, H / 2, W * 0.75);
    bg.addColorStop(0, '#0e1a2e');
    bg.addColorStop(1, '#070c17');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const zones = [];
    const view = viewSelect.value;
    if (view === 'both') {
      drawAnimalCell(148, 152, 0.96, t, zones);
      drawPlantCell(412, 152, 0.96, t, zones);
    } else if (view === 'animal') {
      drawAnimalCell(W / 2, 154, 1.24, t, zones);
    } else {
      drawPlantCell(W / 2, 154, 1.22, t, zones);
    }
    hitZones = zones;

    if (!reduceMotion.matches) rafId = requestAnimationFrame(renderFrame);
  }

  function updateUI() {
    const org = ORGANELLES[selectedOrg];
    form.querySelectorAll('[data-org]').forEach((btn) => {
      btn.classList.toggle('is-selected', btn.dataset.org === selectedOrg);
    });

    const view = viewSelect.value;
    const is3D = view.startsWith('3d-');
    host3D.hidden = !is3D;
    hint3D.hidden = !is3D;
    canvas.hidden = is3D;

    const titles = {
      '3d-plant': 'Célula Vegetal 3D (corte)',
      '3d-animal': 'Célula Animal 3D (corte)',
      both: 'Célula Animal × Célula Vegetal',
      animal: 'Célula Animal',
      plant: 'Célula Vegetal',
    };
    visual.querySelector('#cell-title').textContent = titles[view] || 'Célula';

    const tag = visual.querySelector('#cell-tag');
    if (org.plantOnly && (view === 'animal' || view === '3d-animal')) {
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

    cancelAnimationFrame(rafId);
    if (is3D) {
      ensureCell3D(view === '3d-animal' ? 'animal' : 'plant');
    } else {
      renderFrame(performance.now());
    }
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
    viewSelect.value = '3d-plant';
    selectedOrg = 'nucleo';
    updateUI();
  };

  const stopTheme = onThemeChange(() => {
    if (!viewSelect.value.startsWith('3d-') && reduceMotion.matches) renderFrame(performance.now());
  });
  updateUI();

  return () => {
    disposed = true;
    cancelAnimationFrame(rafId);
    cell3d?.dispose();
    stopTheme();
  };
}

/* ============================================================================
 * 2. Ecossistema e Cadeia Alimentar (7º ano) — Agentes autônomos a 60 fps
 * ========================================================================== */

function drawPlantTuft(ctx, x, y, sway, dry) {
  ctx.save();
  ctx.translate(x, y);
  const col = dry ? '#84cc16' : '#22c55e';
  const colLight = dry ? '#a3e635' : '#4ade80';
  ctx.strokeStyle = col;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (const [dx, h] of [[-4, 8], [0, 11], [4, 8]]) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(dx + sway, -h * 0.6, dx * 1.4 + sway * 1.4, -h);
    ctx.stroke();
  }
  ctx.fillStyle = colLight;
  ctx.beginPath();
  ctx.arc(sway, -10, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRabbit(ctx, x, y, dir, hopPhase) {
  ctx.save();
  ctx.translate(x, y - Math.abs(Math.sin(hopPhase)) * 3.5);
  ctx.scale(dir >= 0 ? 1 : -1, 1);

  // Sombra
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 5, 6.5, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rabinho branco
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(-6.5, 0.5, 2.4, 0, Math.PI * 2);
  ctx.fill();

  // Corpo + cabeça
  ctx.fillStyle = '#e0f2fe';
  ctx.beginPath();
  ctx.ellipse(0, 0.5, 6.2, 4.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(5, -1.8, 3.6, 0, Math.PI * 2);
  ctx.fill();

  // Orelhas compridas
  ctx.fillStyle = '#bae6fd';
  ctx.beginPath();
  ctx.ellipse(3.6, -6.8, 1.5, 4.2, -0.2, 0, Math.PI * 2);
  ctx.ellipse(5.8, -6.5, 1.4, 3.8, 0.15, 0, Math.PI * 2);
  ctx.fill();

  // Olho
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(6.5, -2.2, 0.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFox(ctx, x, y, dir, stride) {
  ctx.save();
  ctx.translate(x, y - Math.abs(Math.sin(stride)) * 2);
  ctx.scale(dir >= 0 ? 1 : -1, 1);

  // Sombra
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 9, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cauda felpuda laranja com ponta clara
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.ellipse(-9, 0, 5.8, 2.8, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.arc(-13.2, -1.2, 2.1, 0, Math.PI * 2);
  ctx.fill();

  // Corpo esguio + cabeça pontuda
  ctx.fillStyle = '#fb7185';
  ctx.beginPath();
  ctx.ellipse(0, 0.5, 8.2, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.moveTo(5, -4);
  ctx.lineTo(13, -1);
  ctx.lineTo(6, 3.2);
  ctx.closePath();
  ctx.fill();

  // Orelhas pontudas
  ctx.fillStyle = '#ea580c';
  ctx.beginPath();
  ctx.moveTo(4.5, -3.5);
  ctx.lineTo(6.2, -8);
  ctx.lineTo(8.2, -3.5);
  ctx.closePath();
  ctx.fill();

  // Olho
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(8.5, -1.6, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function ecosystemLab({ form, visual, result }) {
  form.innerHTML = `${select('climate', 'Clima e recursos', [
    ['normal', 'Equilibrado (chuvas normais)'],
    ['drought', 'Seca severa (pouca vegetação)'],
    ['abundant', 'Chuva abundante (muitas plantas)'],
  ])}
  <div class="lab-actions" style="margin-bottom:0.75rem">
    <button type="button" data-eco="add-prey">+12 Coelhos</button>
    <button type="button" data-eco="add-pred">+5 Raposas</button>
    <button type="button" data-eco="remove-pred">Remover predadores</button>
  </div>
  <div class="lab-actions">
    <button type="button" data-eco="pause" aria-pressed="false">Pausar</button>
    ${resetButton}
  </div>`;

  const W = 560;
  const FIELD_H = 220;
  visual.innerHTML = `
    <div class="lab-caption">
      <strong>Dinâmica da cadeia alimentar (60 fps)</strong>
      <span id="eco-status" class="lab-badge lab-badge--accent">Em equilíbrio</span>
    </div>
    <canvas id="eco-field" width="${W}" height="${FIELD_H}" class="bio-canvas" role="img" aria-label="Ecossistema animado com plantas, coelhos e raposas"></canvas>
    <div class="bio-metrics">
      <div class="bio-metric"><span>Plantas (produtores)</span><strong id="eco-plants">65</strong></div>
      <div class="bio-metric"><span>Coelhos (herbívoros)</span><strong id="eco-prey">24</strong></div>
      <div class="bio-metric"><span>Raposas (predadores)</span><strong id="eco-pred">8</strong></div>
    </div>
    <canvas id="eco-chart" height="124" class="bio-chart" aria-label="Gráfico de evolução das três populações"></canvas>
    <div class="bio-legend">
      <span class="bio-legend-item"><i class="bio-dot" style="background:#22c55e"></i>Plantas</span>
      <span class="bio-legend-item"><i class="bio-dot" style="background:#38bdf8"></i>Coelhos (herbívoros)</span>
      <span class="bio-legend-item"><i class="bio-dot" style="background:#f97316"></i>Raposas (predadores)</span>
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

  // Agentes reais com posição e velocidade suave (60fps)
  const plantSpots = Array.from({ length: 84 }, (_, i) => ({
    x: 24 + ((i * 73 + 17) % (W - 48)),
    y: 26 + ((i * 47 + 13) % (FIELD_H - 42)),
    phase: i * 0.9,
  }));

  function makeAgent(speed) {
    const a = Math.random() * Math.PI * 2;
    return {
      x: 28 + Math.random() * (W - 56),
      y: 28 + Math.random() * (FIELD_H - 56),
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      phase: Math.random() * 6,
    };
  }

  let rabbits = [];
  let foxes = [];

  function syncAgents() {
    const targetR = clamp(Math.round(prey * 0.65), 0, 36);
    const targetF = clamp(Math.round(pred * 0.85), 0, 18);
    while (rabbits.length < targetR) rabbits.push(makeAgent(36));
    while (rabbits.length > targetR) rabbits.pop();
    while (foxes.length < targetF) foxes.push(makeAgent(52));
    while (foxes.length > targetF) foxes.pop();
  }

  function stepAgents(dt) {
    const activePlants = Math.min(plantSpots.length, Math.round(plants * 0.7));

    // Coelhos buscam plantas próximas e fogem de raposas próximas
    for (const r of rabbits) {
      let ax = 0;
      let ay = 0;
      // Fuga da raposa mais próxima
      let nearestFox = null;
      let minFD = 95;
      for (const f of foxes) {
        const d = Math.hypot(r.x - f.x, r.y - f.y);
        if (d < minFD && d > 1) {
          minFD = d;
          nearestFox = f;
        }
      }
      if (nearestFox) {
        ax += ((r.x - nearestFox.x) / minFD) * 140;
        ay += ((r.y - nearestFox.y) / minFD) * 140;
      } else if (activePlants > 0) {
        const p = plantSpots[Math.floor(r.phase * 10) % activePlants];
        const d = Math.hypot(p.x - r.x, p.y - r.y) || 1;
        ax += ((p.x - r.x) / d) * 32;
        ay += ((p.y - r.y) / d) * 32;
      }

      r.vx = clamp(r.vx + ax * dt, -58, 58);
      r.vy = clamp(r.vy + ay * dt, -58, 58);
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.phase += dt * 7;

      if (r.x < 16) { r.x = 16; r.vx = Math.abs(r.vx); }
      if (r.x > W - 16) { r.x = W - 16; r.vx = -Math.abs(r.vx); }
      if (r.y < 18) { r.y = 18; r.vy = Math.abs(r.vy); }
      if (r.y > FIELD_H - 16) { r.y = FIELD_H - 16; r.vy = -Math.abs(r.vy); }
    }

    // Raposas perseguem o coelho mais próximo
    for (const f of foxes) {
      let nearest = null;
      let minD = 180;
      for (const r of rabbits) {
        const d = Math.hypot(r.x - f.x, r.y - f.y);
        if (d < minD && d > 1) {
          minD = d;
          nearest = r;
        }
      }
      if (nearest) {
        f.vx = clamp(f.vx + ((nearest.x - f.x) / minD) * 95 * dt, -68, 68);
        f.vy = clamp(f.vy + ((nearest.y - f.y) / minD) * 95 * dt, -68, 68);
      }
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.phase += dt * 8;

      if (f.x < 18) { f.x = 18; f.vx = Math.abs(f.vx); }
      if (f.x > W - 18) { f.x = W - 18; f.vx = -Math.abs(f.vx); }
      if (f.y < 18) { f.y = 18; f.vy = Math.abs(f.vy); }
      if (f.y > FIELD_H - 16) { f.y = FIELD_H - 16; f.vy = -Math.abs(f.vy); }
    }
  }

  function recordPoint() {
    history.push({ plants, prey, pred });
    if (history.length > 180) history.shift();
  }

  function stepEco(dt) {
    const climate = climateSelect.value;
    const carry = climate === 'drought' ? 38 : climate === 'abundant' ? 115 : 85;
    const growth = climate === 'drought' ? 0.34 : climate === 'abundant' ? 0.85 : 0.62;

    const dPlants = growth * plants * (1 - plants / carry) - 0.014 * plants * prey + (plants < 4 ? 0.8 : 0);
    const dPrey = 0.011 * plants * prey - 0.038 * prey * pred - 0.14 * prey;
    const dPred = 0.018 * prey * pred - 0.32 * pred;

    plants = clamp(plants + dPlants * dt * 2.1, 2, 120);
    prey = clamp(prey + dPrey * dt * 2.1, 0, 90);
    pred = clamp(pred + dPred * dt * 2.1, 0, 45);
    if (prey < 0.4) prey = 0;
    if (pred < 0.3) pred = 0;
    syncAgents();
  }

  function drawField(t) {
    const climate = climateSelect.value;
    const dry = climate === 'drought';

    // Solo/gramado com gradiente natural
    const bg = fCtx.createLinearGradient(0, 0, 0, FIELD_H);
    if (dry) {
      bg.addColorStop(0, '#2a2219');
      bg.addColorStop(1, '#1b1611');
    } else if (climate === 'abundant') {
      bg.addColorStop(0, '#0c231c');
      bg.addColorStop(1, '#081815');
    } else {
      bg.addColorStop(0, '#10231b');
      bg.addColorStop(1, '#0b1815');
    }
    fCtx.fillStyle = bg;
    fCtx.fillRect(0, 0, W, FIELD_H);

    // Lagoa natural (encolhe na seca, expande na chuva)
    const pondR = dry ? 22 : climate === 'abundant' ? 54 : 38;
    const pondGrad = fCtx.createRadialGradient(W - 92, FIELD_H - 52, 4, W - 92, FIELD_H - 52, pondR);
    pondGrad.addColorStop(0, 'rgba(56, 189, 248, 0.38)');
    pondGrad.addColorStop(1, 'rgba(14, 116, 144, 0.06)');
    fCtx.fillStyle = pondGrad;
    fCtx.beginPath();
    fCtx.ellipse(W - 92, FIELD_H - 52, pondR * 1.35, pondR * 0.72, -0.15, 0, Math.PI * 2);
    fCtx.fill();

    // Plantas balançando ao vento
    const nPlants = Math.min(plantSpots.length, Math.round(plants * 0.7));
    for (let i = 0; i < nPlants; i += 1) {
      const s = plantSpots[i];
      drawPlantTuft(fCtx, s.x, s.y, Math.sin(t * 2 + s.phase) * 1.8, dry);
    }

    // Coelhos e raposas ordenados por Y (profundidade visual)
    const actors = [
      ...rabbits.map((r) => ({ kind: 'r', a: r })),
      ...foxes.map((f) => ({ kind: 'f', a: f })),
    ].sort((u, v) => u.a.y - v.a.y);

    for (const item of actors) {
      if (item.kind === 'r') drawRabbit(fCtx, item.a.x, item.a.y, item.a.vx, item.a.phase);
      else drawFox(fCtx, item.a.x, item.a.y, item.a.vx, item.a.phase);
    }

    // Chuva leve no modo "Chuva abundante"
    if (climate === 'abundant') {
      fCtx.strokeStyle = 'rgba(125, 211, 252, 0.22)';
      fCtx.lineWidth = 1.2;
      for (let i = 0; i < 24; i += 1) {
        const rx = ((i * 53 + t * 90) % (W + 40)) - 20;
        const ry = ((i * 31 + t * 240) % (FIELD_H + 20)) - 10;
        fCtx.beginPath();
        fCtx.moveTo(rx, ry);
        fCtx.lineTo(rx - 4, ry + 11);
        fCtx.stroke();
      }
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
    drawLine('pred', '#f97316', 2);
  }

  function updateReadouts() {
    visual.querySelector('#eco-plants').textContent = String(Math.round(plants));
    visual.querySelector('#eco-prey').textContent = String(Math.round(prey));
    visual.querySelector('#eco-pred').textContent = String(Math.round(pred));

    const badge = visual.querySelector('#eco-status');
    if (pred < 1 && prey > 40) {
      badge.textContent = 'Superpopulação de coelhos';
      badge.className = 'lab-badge lab-badge--warn';
      result.textContent = 'Sem predadores, os coelhos crescem rapidamente e consomem a vegetação — efeito cascata clássico na cadeia alimentar.';
    } else if (climateSelect.value === 'drought') {
      badge.textContent = 'Estresse hídrico (seca)';
      badge.className = 'lab-badge lab-badge--warn';
      result.textContent = 'A seca reduz a base de produtores (plantas), diminuindo o alimento para os coelhos e, depois, para as raposas.';
    } else if (prey < 2) {
      badge.textContent = 'Herbívoros escassos';
      badge.className = 'lab-badge lab-badge--warn';
      result.textContent = 'Com poucos coelhos, a vegetação se recupera enquanto as raposas diminuem por falta de presas.';
    } else {
      badge.textContent = 'Oscilação ecológica ativa';
      badge.className = 'lab-badge lab-badge--accent';
      result.textContent = 'Plantas, coelhos e raposas regulam uns aos outros em ciclos interligados de energia e população.';
    }
  }

  function animate(now) {
    const dt = lastTime === undefined ? 0 : Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    if (!paused) {
      stepEco(dt);
      stepAgents(dt);
      sampleAccum += dt;
      if (sampleAccum >= 0.14) {
        sampleAccum = 0;
        recordPoint();
        updateReadouts();
        drawChart();
      }
    }
    drawField(now / 1000);
    if (!paused) rafId = requestAnimationFrame(animate);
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
    rabbits = [];
    foxes = [];
    syncAgents();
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
    syncAgents();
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
 * 3. Sistema Circulatório e Trocas Gasosas (8º ano) — Anatômico, sem sobreposição
 * ========================================================================== */

function activityForBpm(val) {
  if (val <= 62) return { label: 'Sono / Repouso profundo', tone: 'accent', desc: 'Demanda energética mínima: batimentos lentos mantêm a oxigenação basal dos órgãos.' };
  if (val <= 84) return { label: 'Repouso acordado', tone: 'accent', desc: 'O lado direito do coração (AD/VD) envia sangue venoso aos pulmões; após a hematose, o lado esquerdo (AE/VE) distribui sangue rico em O₂ ao corpo.' };
  if (val <= 114) return { label: 'Caminhada leve', tone: 'normal', desc: 'A atividade muscular aumenta levemente o consumo de O₂ e a liberação de CO₂, acelerando batimentos e respiração.' };
  if (val <= 144) return { label: 'Trote / Ciclismo', tone: 'warn', desc: 'O débito cardíaco dobra para acelerar o transporte de oxigênio dos alvéolos até os músculos ativos.' };
  return { label: 'Corrida intensa', tone: 'warn', desc: 'Esforço máximo: coração e pulmões trabalham em ritmo elevado para suprir O₂ e eliminar o excesso de CO₂ produzido nas células.' };
}

function circulatoryLab({ form, visual, result }) {
  form.innerHTML = `
  ${range('bpm', 'Frequência cardíaca (bpm)', 50, 180, 72, 2)}
  <p class="lab-note" id="activity-equiv" style="margin:-0.35rem 0 0.95rem">Atividade equivalente: <strong>Repouso acordado</strong></p>
  <div class="lab-actions">
    <button type="button" data-circ="pause" aria-pressed="false">Pausar</button>
    ${resetButton}
  </div>`;

  const W = 560;
  const H = 376;
  visual.innerHTML = `
    <div class="lab-caption">
      <strong>Circulação dupla (pulmonar e sistêmica)</strong>
      <span id="circ-mode" class="lab-badge lab-badge--accent">Repouso acordado</span>
    </div>
    <canvas id="circ-canvas" width="${W}" height="${H}" class="bio-canvas" role="img" aria-label="Esquema anatômico animado da circulação sanguínea entre pulmões, coração e tecidos"></canvas>
    <div class="bio-metrics">
      <div class="bio-metric"><span>Batimentos</span><strong id="m-bpm">72 bpm</strong></div>
      <div class="bio-metric"><span>Respiração estimada</span><strong id="m-rpm">15 rpm</strong></div>
      <div class="bio-metric"><span>Débito cardíaco</span><strong id="m-flow">5,2 L/min</strong></div>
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

  const { bpm } = form.elements;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = reduceMotion.matches;
  let rafId = null;
  let phase = 0;
  let lastTime;

  function drawDiagram(currentBpm) {
    const bg = ctx.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, W * 0.72);
    bg.addColorStop(0, '#0e192d');
    bg.addColorStop(1, '#070c17');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const cx = W / 2;
    const heartY = H / 2 + 4;
    const lungY = 58;
    const tissueY = H - 56;

    // Vasos da pequena circulação (coração <-> pulmões) conectando pelas laterais dos pulmões
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(99, 102, 241, 0.36)';
    ctx.beginPath();
    ctx.moveTo(cx - 22, heartY - 22);
    ctx.bezierCurveTo(cx - 126, heartY - 36, cx - 128, lungY + 12, cx - 72, lungY);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(239, 68, 68, 0.4)';
    ctx.beginPath();
    ctx.moveTo(cx + 72, lungY);
    ctx.bezierCurveTo(cx + 128, lungY + 12, cx + 126, heartY - 36, cx + 22, heartY - 22);
    ctx.stroke();

    // Vasos da grande circulação (coração <-> tecidos) conectando pelas laterais dos tecidos
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.4)';
    ctx.beginPath();
    ctx.moveTo(cx + 22, heartY + 24);
    ctx.bezierCurveTo(cx + 158, heartY + 42, cx + 158, tissueY - 12, cx + 86, tissueY);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(99, 102, 241, 0.36)';
    ctx.beginPath();
    ctx.moveTo(cx - 86, tissueY);
    ctx.bezierCurveTo(cx - 158, tissueY - 12, cx - 158, heartY + 42, cx - 22, heartY + 24);
    ctx.stroke();

    // Função de Bézier cúbica para animar hemácias exatamente dentro dos vasos
    const cubic = (p0, p1, p2, p3, u) => {
      const m = 1 - u;
      return [
        m * m * m * p0[0] + 3 * m * m * u * p1[0] + 3 * m * u * u * p2[0] + u * u * u * p3[0],
        m * m * m * p0[1] + 3 * m * m * u * p1[1] + 3 * m * u * u * p2[1] + u * u * u * p3[1],
      ];
    };

    const drawCellsOnCurve = (p0, p1, p2, p3, count, color, speed) => {
      for (let i = 0; i < count; i += 1) {
        const u = (phase * speed + i / count) % 1;
        const [px, py] = cubic(p0, p1, p2, p3, u);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(px, py, 4.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.beginPath();
        ctx.arc(px - 1.2, py - 1.2, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    // Fluxo venoso subindo aos pulmões e arterial descendo
    drawCellsOnCurve([cx - 22, heartY - 22], [cx - 126, heartY - 36], [cx - 128, lungY + 12], [cx - 72, lungY], 5, '#818cf8', 0.55);
    drawCellsOnCurve([cx + 72, lungY], [cx + 128, lungY + 12], [cx + 126, heartY - 36], [cx + 22, heartY - 22], 5, '#f87171', 0.55);

    // Fluxo arterial descendo aos tecidos e venoso retornando ao coração
    drawCellsOnCurve([cx + 22, heartY + 24], [cx + 158, heartY + 42], [cx + 158, tissueY - 12], [cx + 86, tissueY], 6, '#f87171', 0.45);
    drawCellsOnCurve([cx - 86, tissueY], [cx - 158, tissueY - 12], [cx - 158, heartY + 42], [cx - 22, heartY + 24], 6, '#818cf8', 0.45);

    // Pulmões estilizados (dois lobos + rótulo limpo acima, sem sobrepor vasos!)
    const breathe = 1 + Math.sin(phase * 0.9) * 0.04;
    ctx.save();
    ctx.translate(cx, lungY);
    ctx.scale(breathe, breathe);
    for (const s of [-1, 1]) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(s * 34, 2, 34, 24, s * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = '#e0f2fe';
    ctx.font = '600 12px -apple-system, BlinkMacSystemFont, Inter Variable, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Pulmões (Alvéolos)', cx, 22);
    ctx.fillStyle = '#7dd3fc';
    ctx.font = '500 10.5px system-ui';
    ctx.fillText('Hematose: sai CO₂ · entra O₂', cx, lungY + 4);

    // Leito capilar dos tecidos e músculos (sem sobreposição!)
    ctx.fillStyle = 'rgba(251, 191, 36, 0.16)';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(cx - 88, tissueY - 22, 176, 44, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fef3c7';
    ctx.font = '600 12px -apple-system, BlinkMacSystemFont, Inter Variable, system-ui, sans-serif';
    ctx.fillText('Tecidos e Músculos', cx, tissueY - 3);
    ctx.fillStyle = '#fde68a';
    ctx.font = '500 10.5px system-ui';
    ctx.fillText('Consome O₂ · libera CO₂', cx, tissueY + 13);

    // Coração anatômico simplificado (4 câmaras) pulsando no ritmo real
    const beatPulse = Math.pow(Math.max(0, Math.sin(phase * Math.PI)), 6);
    const scale = 1 + beatPulse * 0.14;
    ctx.save();
    ctx.translate(cx, heartY);
    ctx.scale(scale, scale);

    ctx.fillStyle = '#4f46e5';
    ctx.beginPath();
    ctx.roundRect(-28, -26, 27, 52, [14, 4, 4, 16]);
    ctx.fill();

    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.roundRect(1, -26, 27, 52, [4, 14, 16, 4]);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(0, 24);
    ctx.moveTo(-26, 0);
    ctx.lineTo(26, 0);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 10px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('AD', -14, -9);
    ctx.fillText('VD', -14, 14);
    ctx.fillText('AE', 14, -9);
    ctx.fillText('VE', 14, 14);
    ctx.restore();

    // Legendas laterais limpas (fora do anel)
    ctx.fillStyle = '#a5b4fc';
    ctx.font = '500 10.5px system-ui';
    ctx.textAlign = 'right';
    ctx.fillText('Artéria pulmonar', cx - 122, lungY + 62);
    ctx.fillText('Veias cavas', cx - 148, tissueY - 52);

    ctx.fillStyle = '#fca5a5';
    ctx.textAlign = 'left';
    ctx.fillText('Veias pulmonares', cx + 122, lungY + 62);
    ctx.fillText('Artéria aorta', cx + 148, tissueY - 52);

    ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
    ctx.textAlign = 'center';
    ctx.fillText(`${currentBpm} bpm`, cx, heartY + 42);
  }

  function updateUI() {
    setSlider(bpm);
    const currentBpm = Number(bpm.value);
    const act = activityForBpm(currentBpm);
    const rpm = Math.round(10 + (currentBpm - 50) * 0.25);
    const flow = (currentBpm * 0.072).toFixed(1).replace('.', ',');

    visual.querySelector('#m-bpm').textContent = `${currentBpm} bpm`;
    visual.querySelector('#m-rpm').textContent = `${rpm} rpm`;
    visual.querySelector('#m-flow').textContent = `${flow} L/min`;

    const equivEl = form.querySelector('#activity-equiv');
    if (equivEl) equivEl.innerHTML = `Atividade equivalente: <strong>${act.label}</strong>`;

    const badge = visual.querySelector('#circ-mode');
    badge.textContent = act.label;
    badge.className = act.tone === 'warn'
      ? 'lab-badge lab-badge--warn'
      : act.tone === 'accent'
        ? 'lab-badge lab-badge--accent'
        : 'lab-badge';

    result.textContent = act.desc;
    drawDiagram(currentBpm);
  }

  function animate(now) {
    const dt = lastTime === undefined ? 0 : Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    const currentBpm = Number(bpm.value);
    if (!paused) phase += (currentBpm / 60) * dt;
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
    bpm.value = '72';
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
    if (event.target === initA) resetAll();
    else updateUI();
  };
  form.onclick = (event) => {
    const btn = event.target.closest('[data-sel]');
    if (!btn) return;
    if (btn.dataset.sel === 'step') {
      nextGeneration();
    } else if (btn.dataset.sel === 'auto') {
      if (autoTimer) stopAuto();
      else {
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
