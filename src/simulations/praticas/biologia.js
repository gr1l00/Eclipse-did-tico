import { isDarkTheme, onThemeChange } from '../../shared/ui/theme.js';
import { createSafeResizeObserver, drawWrappedCenterText, syncCanvasResolution } from '../../shared/ui/canvasDpr.js';
import {
  getQualityProfile,
  isLightMode,
  isReducedMotion,
  onPerfChange,
} from '../../shared/ui/performanceTier.js';
import { isWebGL2Available } from '../../shared/ui/webgl.js';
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
    desc: 'Armazena o DNA (material genético) protegido pela membrana nuclear (carioteca) e coordena todas as atividades celulares.',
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
    desc: 'Película fina e flexível (formada por lipídios) que envolve a célula e seleciona o que entra e sai.',
  },
  citoplasma: {
    name: 'Citoplasma',
    plantOnly: false,
    color: '#60a5fa',
    desc: 'Líquido gelatinoso (citosol) onde ficam suspensas as organelas e acontecem reações vitais.',
  },
  ribossomos: {
    name: 'Ribossomos',
    plantOnly: false,
    color: '#fbbf24',
    desc: 'Grânulos responsáveis por montar (sintetizar) as proteínas da célula.',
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
    desc: 'Exclusivo da célula vegetal: contém clorofila, o pigmento verde usado para realizar a fotossíntese.',
  },
  vacuolo: {
    name: 'Vacúolo central',
    plantOnly: true,
    color: '#0ea5e9',
    desc: 'Grande bolsa hídrica típica da célula vegetal: armazena água e mantém a firmeza (turgidez) da planta.',
  },
};

function drawDetailedMito(ctx, x, y, scale, rot, highlighted) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const rx = 18 * scale;
  const ry = 8.5 * scale;

  if (highlighted) {
    ctx.strokeStyle = 'rgba(251, 113, 133, 0.38)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx + 2, ry + 2, 0, 0, Math.PI * 2);
    ctx.stroke();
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
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.38)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx + 2, ry + 2, 0, 0, Math.PI * 2);
    ctx.stroke();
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
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.34)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(x, y, r + 3, 0, Math.PI * 2);
    ctx.stroke();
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
  ctx.lineCap = 'round';
  const traceOrganelle = () => {
    for (let i = 1; i <= 3; i += 1) {
      ctx.beginPath();
      ctx.arc(nx, ny, nr + i * 6.5 * scale, -0.6, 1.35);
      ctx.stroke();
    }
    const gx = nx + nr + 22 * scale;
    const gy = ny + 20 * scale;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(gx - 12 * scale, gy + i * 5.5 * scale);
      ctx.quadraticCurveTo(gx, gy - 4 * scale + i * 5.5 * scale, gx + 12 * scale, gy + i * 5.5 * scale);
      ctx.stroke();
    }
  };
  if (highlighted) {
    ctx.strokeStyle = 'rgba(244, 114, 182, 0.34)';
    ctx.lineWidth = 7;
    traceOrganelle();
  }
  ctx.strokeStyle = highlighted ? '#fbcfe8' : 'rgba(244, 114, 182, 0.72)';
  ctx.lineWidth = highlighted ? 3.2 : 2.2;
  traceOrganelle();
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
    <p id="cell-fallback-note" class="lab-fallback-note" role="status" hidden></p>
    <div id="cell-3d-host" class="bio-canvas" style="height:340px;overflow:hidden;cursor:grab"></div>
    <canvas id="cell-canvas" width="${W}" height="${H}" class="bio-canvas bio-canvas--interactive" hidden role="img" aria-label="Ilustração interativa de célula animal e célula vegetal"></canvas>
    <p id="cell-3d-hint" class="lab-note">Arraste para girar a célula em 3D, role para aproximar ou afastar e clique nas organelas ao lado para destacar.</p>
    <p class="lab-note">* Exclusivas da célula vegetal: parede celular de celulose, cloroplastos e grande vacúolo central.</p>`;

  const host3D = visual.querySelector('#cell-3d-host');
  const hint3D = visual.querySelector('#cell-3d-hint');
  const fallbackNote = visual.querySelector('#cell-fallback-note');
  const canvas = visual.querySelector('#cell-canvas');
  const ctx = canvas.getContext('2d');
  const syncCanvas = () => syncCanvasResolution(canvas, ctx, W, H, { minScale: 1 });
  syncCanvas();

  const viewSelect = form.elements.view;
  const can3D = isWebGL2Available();
  if (getQualityProfile().prefer2D || !can3D) {
    viewSelect.value = 'plant';
  }
  let selectedOrg = 'nucleo';
  let hitZones = [];
  let rafId = null;
  let cell3d = null;
  let cell3dLoading = false;
  let disposed = false;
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

  if (!can3D) {
    setFallbackMessage('WebGL 2 indisponível neste dispositivo — exibição em modo 2D leve.');
  } else if (isLightMode()) {
    setFallbackMessage('Modo leve ativo — iniciando em 2D (você pode alternar para 3D quando quiser).');
  }

  function fallbackTo2D(message) {
    if (disposed) return;
    if (cell3d) {
      cell3d.dispose();
      cell3d = null;
    }
    viewSelect.value = viewSelect.value === '3d-animal' ? 'animal' : 'plant';
    setFallbackMessage(message);
    updateUI();
  }

  async function ensureCell3D(type) {
    if (!isWebGL2Available()) {
      fallbackTo2D('WebGL 2 indisponível neste navegador — exibindo célula em 2D.');
      return;
    }
    if (cell3d) {
      cell3d.setActive(true);
      cell3d.setCellType(type);
      cell3d.setHighlight(selectedOrg);
      return;
    }
    if (cell3dLoading || disposed) return;
    cell3dLoading = true;
    try {
      const mod = await import('./cell3d.js');
      if (disposed) return;
      cell3d = mod.mountCell3D(host3D, {
        onContextLost: () => {
          fallbackTo2D('O contexto gráfico 3D foi perdido — alternado automaticamente para 2D.');
        },
      });
      if (!viewSelect.value.startsWith('3d-')) {
        cell3d.setActive(false);
        return;
      }
      setFallbackMessage('');
      cell3d.setCellType(viewSelect.value === '3d-animal' ? 'animal' : 'plant');
      cell3d.setHighlight(selectedOrg);
    } catch {
      fallbackTo2D('Não foi possível iniciar o modo 3D neste dispositivo — exibindo célula em 2D.');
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
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.36)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(vx, vy, 48 * scale, 36 * scale, -0.18, 0, Math.PI * 2);
      ctx.stroke();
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

  function stop2DLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function renderFrame(now) {
    rafId = null;
    if (disposed || viewSelect.value.startsWith('3d-')) return;
    const reduced = isReducedMotion();
    const t = reduced ? 0 : (now - startTime) / 1000;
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

    if (!reduced && !document.hidden) rafId = requestAnimationFrame(renderFrame);
  }

  function start2DLoop() {
    stop2DLoop();
    if (disposed || viewSelect.value.startsWith('3d-')) return;
    renderFrame(performance.now());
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

    stop2DLoop();
    if (is3D) {
      ensureCell3D(view === '3d-animal' ? 'animal' : 'plant');
    } else {
      cell3d?.setActive(false);
      syncCanvas();
      start2DLoop();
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
    viewSelect.value = (getQualityProfile().prefer2D || !isWebGL2Available()) ? 'plant' : '3d-plant';
    selectedOrg = 'nucleo';
    updateUI();
  };

  const onVisibilityChange = () => {
    if (document.hidden) stop2DLoop();
    else if (!viewSelect.value.startsWith('3d-')) start2DLoop();
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  const ro = createSafeResizeObserver(canvas, () => {
    if (!viewSelect.value.startsWith('3d-') && canvas.clientWidth > 0) {
      syncCanvas();
      if (isReducedMotion()) renderFrame(performance.now());
    }
  });

  const stopTheme = onThemeChange(() => {
    if (!viewSelect.value.startsWith('3d-') && isReducedMotion()) renderFrame(performance.now());
  });
  const stopPerf = onPerfChange(() => {
    if (!viewSelect.value.startsWith('3d-')) {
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
    cell3d?.dispose();
    stopTheme();
    stopPerf();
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
  const bob = Math.abs(Math.sin(stride)) * 2.2;
  ctx.translate(x, y - bob);
  ctx.scale(dir >= 0 ? 1 : -1, 1);
  const legSwing = Math.sin(stride) * 2.6;

  // Sombra no solo
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(0, 7.2 + bob * 0.5, 11.5, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Patas escuras (característica marcante da raposa-vermelha)
  ctx.strokeStyle = '#3b1506';
  ctx.lineWidth = 2.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-5.5, 2.5);
  ctx.lineTo(-6.2 - legSwing, 7.2);
  ctx.moveTo(-2.5, 2.8);
  ctx.lineTo(-2.2 + legSwing * 0.8, 7.2);
  ctx.moveTo(4.2, 2.6);
  ctx.lineTo(4.8 - legSwing * 0.8, 7.2);
  ctx.moveTo(6.6, 2.2);
  ctx.lineTo(7.4 + legSwing, 7.0);
  ctx.stroke();

  // Cauda longa e felpuda laranja-ferrugem com ponta branca bem marcada
  ctx.save();
  ctx.translate(-8.2, 0.5);
  ctx.rotate(-0.28 + Math.sin(stride * 0.6) * 0.1);
  ctx.fillStyle = '#ea580c';
  ctx.beginPath();
  ctx.moveTo(2, 0);
  ctx.quadraticCurveTo(-5, -5.2, -13, -1.6);
  ctx.quadraticCurveTo(-7, 4.8, 2, 1.8);
  ctx.closePath();
  ctx.fill();
  // Ponta branca da cauda
  ctx.fillStyle = '#fffbeb';
  ctx.beginPath();
  ctx.moveTo(-9.2, -2.5);
  ctx.quadraticCurveTo(-13.8, -1.6, -13.2, -0.4);
  ctx.quadraticCurveTo(-11.4, 2.2, -8.4, 1.4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Corpo esguio laranja-avermelhado
  ctx.fillStyle = '#ea580c';
  ctx.beginPath();
  ctx.ellipse(0.5, 0.4, 8.6, 4.2, -0.05, 0, Math.PI * 2);
  ctx.fill();

  // Peito/barriga creme
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.ellipse(4.8, 2.0, 4.4, 2.1, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Orelha de trás (pontuda, laranja com ponta preta)
  ctx.fillStyle = '#c2410c';
  ctx.beginPath();
  ctx.moveTo(7.2, -4.5);
  ctx.lineTo(9.0, -10.2);
  ctx.lineTo(10.8, -4.4);
  ctx.closePath();
  ctx.fill();

  // Cabeça triangular de raposa + focinho afilado
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.moveTo(5.2, -4.8);
  ctx.quadraticCurveTo(9.8, -5.8, 15.8, -1.4);
  ctx.lineTo(14.8, 0.4);
  ctx.quadraticCurveTo(9.5, 2.4, 5.4, 0.8);
  ctx.closePath();
  ctx.fill();

  // Bochecha branca característica da raposa
  ctx.fillStyle = '#fffbeb';
  ctx.beginPath();
  ctx.moveTo(6.6, -0.6);
  ctx.quadraticCurveTo(10.6, -0.4, 14.5, 0.1);
  ctx.quadraticCurveTo(10.2, 2.2, 6.2, 0.9);
  ctx.closePath();
  ctx.fill();

  // Orelha da frente (grande, triangular, interior claro e ponta preta)
  ctx.fillStyle = '#ea580c';
  ctx.beginPath();
  ctx.moveTo(5.6, -4.2);
  ctx.lineTo(6.8, -10.4);
  ctx.lineTo(9.4, -4.8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.moveTo(6.4, -4.8);
  ctx.lineTo(7.1, -8.3);
  ctx.lineTo(8.5, -5.1);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1c1917';
  ctx.beginPath();
  ctx.moveTo(6.5, -8.6);
  ctx.lineTo(6.8, -10.4);
  ctx.lineTo(7.8, -8.5);
  ctx.closePath();
  ctx.fill();

  // Narizinho preto na ponta do focinho + olho expressivo
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(15.6, -1.0, 1.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(10.4, -2.4, 1.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(10.7, -2.7, 0.35, 0, Math.PI * 2);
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
      <strong>Dinâmica da cadeia alimentar</strong>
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
  const syncFieldCanvas = () => syncCanvasResolution(fieldCanvas, fCtx, W, FIELD_H, { minScale: 1 });
  syncFieldCanvas();

  const chartCanvas = visual.querySelector('#eco-chart');
  const climateSelect = form.elements.climate;

  let plants = 65;
  let prey = 24;
  let pred = 8;
  let history = [];
  let paused = isReducedMotion();
  let rafId = null;
  let disposed = false;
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
    const carry = climate === 'drought' ? 42 : climate === 'abundant' ? 145 : 92;
    const growth = climate === 'drought' ? 0.34 : climate === 'abundant' ? 0.88 : 0.62;

    const dPlants = growth * plants * (1 - plants / carry) - 0.013 * plants * prey + (plants < 4 ? 0.9 : 0);
    const dPrey = 0.011 * plants * prey - 0.036 * prey * pred - 0.13 * prey;
    // Competição territorial suave evita explosão artificial sem travar em teto fixo
    const dPred = 0.017 * prey * pred - 0.34 * pred - 0.0045 * pred * pred;

    plants = clamp(plants + dPlants * dt * 2.1, 2, 180);
    prey = clamp(prey + dPrey * dt * 2.1, 0, 180);
    pred = clamp(pred + dPred * dt * 2.1, 0, 100);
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
    const chartDpr = Math.min(window.devicePixelRatio || 1, getQualityProfile().maxDpr);
    const targetW = Math.max(1, Math.round(width * chartDpr));
    const targetH = Math.max(1, Math.round(height * chartDpr));
    if (chartCanvas.width !== targetW || chartCanvas.height !== targetH) {
      chartCanvas.width = targetW;
      chartCanvas.height = targetH;
    }
    const ctx = chartCanvas.getContext('2d');
    if (!ctx) return;

    const dark = isDarkTheme();
    ctx.setTransform(chartDpr, 0, 0, chartDpr, 0, 0);
    ctx.fillStyle = dark ? '#101827' : '#f8fafc';
    ctx.fillRect(0, 0, width, height);

    const pad = 12;
    const pw = width - pad * 2;
    const ph = height - pad * 2;
    const peak = Math.max(120, ...history.map((pt) => Math.max(pt.plants, pt.prey * 1.15, pt.pred * 1.8)));
    const yOf = (val) => pad + ph * (1 - clamp(val / peak, 0, 1));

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

  function stopEcoLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    lastTime = undefined;
  }

  function animate(now) {
    rafId = null;
    if (disposed || paused || document.hidden) return;
    const dt = lastTime === undefined ? 0 : Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    stepEco(dt);
    stepAgents(dt);
    sampleAccum += dt;
    if (sampleAccum >= 0.14) {
      sampleAccum = 0;
      recordPoint();
      updateReadouts();
      drawChart();
    }
    drawField(now / 1000);
    if (!paused && !document.hidden) rafId = requestAnimationFrame(animate);
  }

  function syncPlayback() {
    stopEcoLoop();
    const btn = form.querySelector('[data-eco="pause"]');
    if (btn) {
      btn.setAttribute('aria-pressed', String(paused));
      btn.textContent = paused ? 'Retomar' : 'Pausar';
    }
    if (!paused && !document.hidden) rafId = requestAnimationFrame(animate);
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
    if (act === 'add-prey') prey = clamp(prey + 12, 0, 180);
    if (act === 'add-pred') pred = clamp(pred + 5, 0, 100);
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

  const onVisibilityChange = () => {
    if (document.hidden) stopEcoLoop();
    else if (!paused) syncPlayback();
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  const fieldRo = createSafeResizeObserver(fieldCanvas, () => {
    if (fieldCanvas.clientWidth > 0) {
      syncFieldCanvas();
      drawField(performance.now() / 1000);
    }
  });
  const chartRo = createSafeResizeObserver(chartCanvas, () => {
    if (chartCanvas.clientWidth > 0) drawChart();
  });

  const stopTheme = onThemeChange(drawChart);
  const stopPerf = onPerfChange(() => {
    syncFieldCanvas();
    drawField(performance.now() / 1000);
    drawChart();
  });
  resetAll();
  syncPlayback();

  return () => {
    disposed = true;
    stopEcoLoop();
    document.removeEventListener('visibilitychange', onVisibilityChange);
    fieldRo.disconnect();
    chartRo.disconnect();
    stopTheme();
    stopPerf();
  };
}

/* ============================================================================
 * 3. Sistema Circulatório e Trocas Gasosas (8º ano) — Anatômico, sem sobreposição
 * ========================================================================== */

function activityForBpm(val) {
  if (val <= 62) return { label: 'Sono / Repouso profundo', tone: 'accent', desc: 'Demanda energética mínima: batimentos lentos mantêm a oxigenação basal dos órgãos.' };
  if (val <= 84) return { label: 'Repouso acordado', tone: 'accent', desc: 'O lado direito do coração (átrio e ventrículo direitos: AD/VD) envia sangue venoso aos pulmões; após a hematose (troca de gases), o lado esquerdo (átrio e ventrículo esquerdos: AE/VE) distribui sangue rico em O₂ ao corpo.' };
  if (val <= 114) return { label: 'Caminhada leve', tone: 'normal', desc: 'A atividade muscular aumenta levemente o consumo de O₂ e a liberação de CO₂, acelerando batimentos e respiração.' };
  if (val <= 144) return { label: 'Trote / Ciclismo', tone: 'warn', desc: 'O débito cardíaco aumenta bastante (pode chegar a dobrar) para acelerar o transporte de oxigênio dos alvéolos até os músculos ativos.' };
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
      <div class="bio-metric"><span>Respiração estimada</span><strong id="m-rpm">15 resp./min</strong></div>
      <div class="bio-metric"><span>Débito cardíaco</span><strong id="m-flow">5,2 L/min</strong></div>
    </div>
    <div class="bio-legend">
      <span class="bio-legend-item"><i class="bio-dot" style="background:#ef4444"></i>Sangue arterial (rico em O₂)</span>
      <span class="bio-legend-item"><i class="bio-dot" style="background:#6366f1"></i>Sangue venoso (rico em CO₂)</span>
    </div>`;

  const canvas = visual.querySelector('#circ-canvas');
  const ctx = canvas.getContext('2d');
  const syncCanvas = () => syncCanvasResolution(canvas, ctx, W, H, { minScale: 1 });
  syncCanvas();

  const { bpm } = form.elements;
  let paused = isReducedMotion();
  let rafId = null;
  let disposed = false;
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
    visual.querySelector('#m-rpm').textContent = `${rpm} resp./min`;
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

  function stopCircLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    lastTime = undefined;
  }

  function animate(now) {
    rafId = null;
    if (disposed || paused || document.hidden) return;
    const dt = lastTime === undefined ? 0 : Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    const currentBpm = Number(bpm.value);
    phase += (currentBpm / 60) * dt;
    drawDiagram(currentBpm);
    if (!paused && !document.hidden) rafId = requestAnimationFrame(animate);
  }

  function syncPlayback() {
    stopCircLoop();
    const btn = form.querySelector('[data-circ="pause"]');
    if (btn) {
      btn.setAttribute('aria-pressed', String(paused));
      btn.textContent = paused ? 'Retomar' : 'Pausar';
    }
    if (!paused && !document.hidden) rafId = requestAnimationFrame(animate);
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

  const onVisibilityChange = () => {
    if (document.hidden) stopCircLoop();
    else if (!paused) syncPlayback();
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  const ro = createSafeResizeObserver(canvas, () => {
    if (canvas.clientWidth > 0) {
      syncCanvas();
      drawDiagram(Number(bpm.value));
    }
  });
  const stopTheme = onThemeChange(() => drawDiagram(Number(bpm.value)));
  const stopPerf = onPerfChange(() => {
    syncCanvas();
    drawDiagram(Number(bpm.value));
  });
  updateUI();
  syncPlayback();

  return () => {
    disposed = true;
    stopCircLoop();
    document.removeEventListener('visibilitychange', onVisibilityChange);
    ro.disconnect();
    stopTheme();
    stopPerf();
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
      <div class="bio-metric"><span>Mariposas escuras (AA / Aa)</span><strong id="sel-dark">75%</strong></div>
      <div class="bio-metric"><span>Mariposas claras (aa)</span><strong id="sel-light">25%</strong></div>
      <div class="bio-metric"><span>Alelo dominante (A)</span><strong id="sel-allele">50%</strong></div>
    </div>
    <canvas id="sel-chart" height="118" class="bio-chart" aria-label="Gráfico da evolução dos fenótipos ao longo das gerações"></canvas>`;

  const canvas = visual.querySelector('#sel-canvas');
  const ctx = canvas.getContext('2d');
  const syncCanvas = () => syncCanvasResolution(canvas, ctx, W, ENV_H, { minScale: 1 });
  syncCanvas();

  const chartCanvas = visual.querySelector('#sel-chart');
  const { env, initA } = form.elements;

  let generation = 1;
  let alleleA = 0.5;
  let population = [];
  let dyingMoths = [];
  let history = [];
  let autoRunning = false;
  let autoAccum = 0;
  let autoIntervalId = null;
  let lastFrameNow;
  let rafId = null;
  let disposed = false;
  const POP_SIZE = 44;

  function makeMoth(a1, a2, x, y, born = false) {
    const dark = a1 === 'A' || a2 === 'A';
    const ang = Math.random() * Math.PI * 2;
    const spd = 16 + Math.random() * 20;
    return {
      genotype: a1 === 'a' && a2 === 'A' ? 'Aa' : `${a1}${a2}`,
      dark,
      x: clamp(x, 22, W - 22),
      y: clamp(y, 22, ENV_H - 22),
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      seed: Math.random() * 100,
      alpha: born ? 0.05 : 1,
    };
  }

  function buildPopulation(freqA) {
    const pop = [];
    for (let i = 0; i < POP_SIZE; i += 1) {
      const a1 = Math.random() < freqA ? 'A' : 'a';
      const a2 = Math.random() < freqA ? 'A' : 'a';
      const dark = a1 === 'A' || a2 === 'A';
      // No ambiente misto inicial, distribui metade em cada habitat para facilitar a visualização
      const x = env.value === 'mixed'
        ? (dark ? W * 0.45 + Math.random() * (W * 0.5 - 24) : 24 + Math.random() * (W * 0.55 - 24))
        : 24 + Math.random() * (W - 48);
      const y = 24 + Math.random() * (ENV_H - 48);
      pop.push(makeMoth(a1, a2, x, y, false));
    }
    return pop;
  }

  function recordGen() {
    const darkCount = population.filter((p) => p.dark).length;
    const darkFrac = darkCount / Math.max(1, population.length);
    history.push({ gen: generation, darkFrac, alleleA });
    if (history.length > 48) history.shift();
  }

  function nextGeneration() {
    const mode = env.value;
    const survivors = [];
    const eaten = [];

    // Avalia sobrevivência por camuflagem real no habitat
    for (const ind of population) {
      let survProb;
      if (mode === 'dark') {
        survProb = ind.dark ? 0.92 : 0.42;
      } else if (mode === 'light') {
        survProb = ind.dark ? 0.42 : 0.92;
      } else {
        // Ambiente misto: metade esquerda clara (refúgio das claras), metade direita escura (refúgio das escuras)
        const onDarkSide = ind.x >= W / 2;
        const camouflaged = (ind.dark && onDarkSide) || (!ind.dark && !onDarkSide);
        survProb = camouflaged ? 0.9 : 0.45;
      }
      if (Math.random() < survProb) {
        survivors.push(ind);
      } else {
        eaten.push({ ...ind, life: 0.45 });
      }
    }

    // Adiciona animações de predação suave (sem teleporte brusco)
    dyingMoths.push(...eaten);
    if (dyingMoths.length > 60) dyingMoths = dyingMoths.slice(-60);

    const pool = survivors.length >= 6 ? survivors : population;

    // Reprodução mendeliana com nichos no ambiente misto para manter polimorfismo estável
    const nextPop = [...survivors];
    const lightPool = pool.filter((m) => !m.dark);
    const darkPool = pool.filter((m) => m.dark);

    while (nextPop.length < POP_SIZE) {
      let p1;
      let p2;
      if (mode === 'mixed' && lightPool.length > 0 && darkPool.length > 0) {
        // Cada nicho (troncos claros à esquerda, escuros à direita) repõe sua metade do ecossistema
        const curLight = nextPop.filter((m) => !m.dark).length;
        const preferLight = curLight < POP_SIZE * 0.48;
        const chosenPool = preferLight ? lightPool : darkPool;
        p1 = chosenPool[Math.floor(Math.random() * chosenPool.length)];
        // 80% cruzamento no mesmo habitat, 20% fluxo gênico entre habitats
        const matePool = Math.random() < 0.8 ? chosenPool : pool;
        p2 = matePool[Math.floor(Math.random() * matePool.length)];
      } else {
        p1 = pool[Math.floor(Math.random() * pool.length)];
        p2 = pool[Math.floor(Math.random() * pool.length)];
      }
      const a1 = p1.genotype[Math.random() < 0.5 ? 0 : 1];
      const a2 = p2.genotype[Math.random() < 0.5 ? 0 : 1];
      const spawnX = p1.x + (Math.random() - 0.5) * 44;
      const spawnY = p1.y + (Math.random() - 0.5) * 34;
      nextPop.push(makeMoth(a1, a2, spawnX, spawnY, true));
    }

    // Limita exatamente a POP_SIZE preservando a fluidez
    if (nextPop.length > POP_SIZE) nextPop.length = POP_SIZE;
    population = nextPop;

    let countA = 0;
    for (const ind of population) {
      if (ind.genotype[0] === 'A') countA += 1;
      if (ind.genotype[1] === 'A') countA += 1;
    }
    alleleA = clamp(countA / (population.length * 2), 0.02, 0.98);
    generation += 1;
    recordGen();
    updateUI();
  }

  function stepMoths60fps(dt) {
    const mode = env.value;
    for (const ind of population) {
      // Fade-in suave de recém-nascidas
      if (ind.alpha < 1) ind.alpha = Math.min(1, ind.alpha + dt * 2.8);

      // Movimento orgânico suave com leve preferência pelo habitat camuflado no modo misto
      ind.vx += (Math.random() - 0.5) * 42 * dt;
      ind.vy += (Math.random() - 0.5) * 42 * dt;
      if (mode === 'mixed') {
        const targetX = ind.dark ? W * 0.76 : W * 0.24;
        ind.vx += Math.sign(targetX - ind.x) * 14 * dt;
      }
      ind.vx = clamp(ind.vx, -36, 36);
      ind.vy = clamp(ind.vy, -28, 28);
      ind.x += ind.vx * dt;
      ind.y += ind.vy * dt;

      if (ind.x < 18) { ind.x = 18; ind.vx = Math.abs(ind.vx); }
      if (ind.x > W - 18) { ind.x = W - 18; ind.vx = -Math.abs(ind.vx); }
      if (ind.y < 18) { ind.y = 18; ind.vy = Math.abs(ind.vy); }
      if (ind.y > ENV_H - 18) { ind.y = ENV_H - 18; ind.vy = -Math.abs(ind.vy); }
    }

    for (let i = dyingMoths.length - 1; i >= 0; i -= 1) {
      dyingMoths[i].life -= dt;
      if (dyingMoths[i].life <= 0) dyingMoths.splice(i, 1);
    }
  }

  function drawMoth(ind, t, alpha, scale = 1, flashRed = false) {
    const wing = 1 + Math.sin(t * 9 + ind.seed) * 0.2;
    const heading = Math.atan2(ind.vy, ind.vx) * 0.12;
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.translate(ind.x, ind.y);
    ctx.rotate(heading);
    ctx.scale(scale, scale);

    if (flashRed) {
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.75)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = ind.dark ? '#1f2937' : '#f1f5f9';
    ctx.strokeStyle = ind.dark ? '#475569' : '#94a3b8';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(-6, 0, 7.5, 5 * wing, -0.35, 0, Math.PI * 2);
    ctx.ellipse(6, 0, 7.5, 5 * wing, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Corpinho central
    ctx.fillStyle = ind.dark ? '#0f172a' : '#cbd5e1';
    ctx.beginPath();
    ctx.ellipse(0, 0, 1.8, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function stopSelLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    lastFrameNow = undefined;
  }

  function clearAutoInterval() {
    if (autoIntervalId !== null) {
      clearInterval(autoIntervalId);
      autoIntervalId = null;
    }
  }

  function renderEnvironmentScene(t) {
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
      ctx.fillStyle = 'rgba(120, 113, 108, 0.14)';
      for (let x = 18; x < W / 2 - 20; x += 64) ctx.fillRect(x, 0, 24, ENV_H);
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(W / 2, 0, W / 2, ENV_H);
      ctx.fillStyle = 'rgba(68, 64, 60, 0.35)';
      for (let x = W / 2 + 18; x < W; x += 64) ctx.fillRect(x, 0, 24, ENV_H);
    }

    for (const dead of dyingMoths) {
      const f = clamp(dead.life / 0.45, 0, 1);
      drawMoth(dead, t, f * 0.85, 0.7 + f * 0.35, true);
    }

    for (const ind of population) {
      drawMoth(ind, t, ind.alpha, 0.78 + ind.alpha * 0.22, false);
    }
  }

  function drawEnvironment(now) {
    rafId = null;
    if (disposed) return;
    const reduced = isReducedMotion();
    const dt = lastFrameNow === undefined ? 0 : Math.min(0.05, (now - lastFrameNow) / 1000);
    lastFrameNow = now;
    const t = reduced || !autoRunning ? 0 : now / 1000;

    if (!reduced && autoRunning) {
      stepMoths60fps(dt);
      autoAccum += dt;
      if (autoAccum >= 0.72) {
        autoAccum = 0;
        nextGeneration();
      }
    }

    renderEnvironmentScene(t);

    if (autoRunning && !reduced && !document.hidden) {
      rafId = requestAnimationFrame(drawEnvironment);
    } else {
      lastFrameNow = undefined;
    }
  }

  function syncAutoLoop() {
    stopSelLoop();
    clearAutoInterval();
    if (!autoRunning || disposed || document.hidden) {
      // Sem loop 60 fps quando automático está desligado
      for (const ind of population) ind.alpha = 1;
      dyingMoths = [];
      renderEnvironmentScene(0);
      return;
    }
    if (isReducedMotion()) {
      // Fallback via setInterval para que "Rodar automático" funcione com prefers-reduced-motion: reduce
      autoIntervalId = setInterval(() => {
        if (disposed || !autoRunning || document.hidden) return;
        nextGeneration();
        for (const ind of population) ind.alpha = 1;
        dyingMoths = [];
        renderEnvironmentScene(0);
      }, 720);
      renderEnvironmentScene(0);
    } else {
      rafId = requestAnimationFrame(drawEnvironment);
    }
  }

  function drawChart() {
    const width = chartCanvas.clientWidth || 520;
    const height = 118;
    const chartDpr = Math.min(window.devicePixelRatio || 1, getQualityProfile().maxDpr);
    const targetW = Math.max(1, Math.round(width * chartDpr));
    const targetH = Math.max(1, Math.round(height * chartDpr));
    if (chartCanvas.width !== targetW || chartCanvas.height !== targetH) {
      chartCanvas.width = targetW;
      chartCanvas.height = targetH;
    }
    const c = chartCanvas.getContext('2d');
    if (!c) return;

    const dark = isDarkTheme();
    c.setTransform(chartDpr, 0, 0, chartDpr, 0, 0);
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
      c.textBaseline = 'middle';
      drawWrappedCenterText(
        c,
        'Avance gerações para ver a seleção natural atuando nas frequências',
        width / 2,
        height / 2,
        Math.max(80, pw - 12),
        15,
      );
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
    autoRunning = false;
    autoAccum = 0;
    stopSelLoop();
    clearAutoInterval();
    const btn = form.querySelector('[data-sel="auto"]');
    if (btn) {
      btn.setAttribute('aria-pressed', 'false');
      btn.textContent = 'Rodar automático';
    }
    for (const ind of population) ind.alpha = 1;
    dyingMoths = [];
    renderEnvironmentScene(0);
  }

  function resetAll() {
    stopAuto();
    generation = 1;
    alleleA = Number(initA.value) / 100;
    dyingMoths = [];
    population = buildPopulation(alleleA);
    history = [];
    recordGen();
    updateUI();
    renderEnvironmentScene(0);
  }

  form.oninput = (event) => {
    if (event.target === initA) resetAll();
    else {
      updateUI();
      if (!autoRunning) renderEnvironmentScene(0);
    }
  };
  form.onclick = (event) => {
    const btn = event.target.closest('[data-sel]');
    if (!btn) return;
    if (btn.dataset.sel === 'step') {
      nextGeneration();
      if (!autoRunning) {
        for (const ind of population) ind.alpha = 1;
        dyingMoths = [];
        renderEnvironmentScene(0);
      }
    } else if (btn.dataset.sel === 'auto') {
      if (autoRunning) stopAuto();
      else {
        autoRunning = true;
        autoAccum = 0;
        btn.setAttribute('aria-pressed', 'true');
        btn.textContent = 'Pausar automático';
        syncAutoLoop();
      }
    }
  };
  form.onreset = (event) => {
    event.preventDefault();
    env.value = 'light';
    initA.value = '50';
    resetAll();
  };

  const onVisibilityChange = () => {
    if (document.hidden) {
      stopSelLoop();
      clearAutoInterval();
    } else if (autoRunning) {
      syncAutoLoop();
    }
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  const envRo = createSafeResizeObserver(canvas, () => {
    if (canvas.clientWidth > 0) {
      syncCanvas();
      renderEnvironmentScene(0);
    }
  });
  const chartRo = createSafeResizeObserver(chartCanvas, () => {
    if (chartCanvas.clientWidth > 0) drawChart();
  });

  const stopTheme = onThemeChange(drawChart);
  const stopPerf = onPerfChange(() => {
    syncCanvas();
    drawChart();
    syncAutoLoop();
  });
  resetAll();

  return () => {
    disposed = true;
    stopAuto();
    document.removeEventListener('visibilitychange', onVisibilityChange);
    envRo.disconnect();
    chartRo.disconnect();
    stopTheme();
    stopPerf();
  };
}

export const bioPractices = {
  'celula-animal-vegetal': { start: cellsLab },
  'ecossistema-cadeia-alimentar': { start: ecosystemLab },
  'sistema-circulatorio': { start: circulatoryLab },
  'selecao-natural-genetica': { start: naturalSelectionLab },
};
