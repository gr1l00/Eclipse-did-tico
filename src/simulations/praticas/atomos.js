import { onThemeChange } from '../../shared/ui/theme.js';
import { createSafeResizeObserver, syncCanvasResolution } from '../../shared/ui/canvasDpr.js';
import {
  getQualityProfile,
  isLightMode,
  isReducedMotion,
  onPerfChange,
} from '../../shared/ui/performanceTier.js';
import { isWebGL2Available } from '../../shared/ui/webgl.js';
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
  builder: ['Montar átomo (Bohr)', 'O número de prótons (Z) identifica o elemento. Prótons e nêutrons somados dão o número de massa (A), e os nêutrons diferenciam os isótopos. A diferença entre prótons e elétrons define a carga elétrica.'],
  dalton: ['Dalton (1803)', 'Esferas maciças e indivisíveis ("bola de bilhar"): cada elemento tem sua massa característica e, nas reações químicas, os átomos apenas se rearranjam sem se partir (conservação de massa e proporções fixas).'],
  thomson: ['Thomson (1897)', 'Após descobrir o elétron no tubo de raios catódicos, propôs uma esfera positiva com elétrons negativos incrustados ("pudim de passas"). Ative o campo elétrico para ver os elétrons sendo atraídos pela placa positiva!'],
  rutherford: ['Rutherford (1911)', 'No experimento da folha de ouro, a maioria das partículas alfa atravessou o espaço vazio e poucas sofreram forte desvio — revelando um núcleo minúsculo, denso e positivo.'],
  bohr: ['Bohr (1913)', 'Elétrons ocupam níveis discretos de energia (camadas). Ao absorver um fóton, saltam para um nível mais externo; ao retornar, emitem um fóton (luz ou outra radiação).'],
  cloud: ['Nuvem Eletrônica (Schrödinger, 1926)', 'No modelo quântico atual, não existem órbitas fixas como trilhos: descrevemos o elétron por orbitais — regiões tridimensionais onde há maior probabilidade de encontrá-lo.'],
};

const SIZE = 340;
const CX = SIZE / 2;
const CY = SIZE / 2;

// Sementes pré-computadas para a nuvem eletrônica 2D (evita Math.sin/pow repetido por ponto)
const CLOUD_SEEDS = Array.from({ length: 360 }, (_, i) => {
  const h1 = Math.abs(Math.sin(i * 12.9898 + 4.1414) * 43758.5453) % 1;
  const h2 = Math.abs(Math.sin(i * 78.233 + 1.2345) * 29713.1234) % 1;
  return {
    r1s: Math.pow(h1, 1.45) * 126,
    a1s: h2 * Math.PI * 2,
    r2p: 18 + Math.pow(h1, 0.9) * 96,
    s2p: (h2 - 0.5) * 1.15,
    r3d: 20 + Math.pow(h1, 0.95) * 102,
    a3d: (i % 4) * (Math.PI / 2) + Math.PI / 4 + (h2 - 0.5) * 0.62,
    even: i % 2 === 0,
    phase: i * 0.7,
  };
});

const BLUE_BUCKETS = [
  'rgba(56, 189, 248, 0.30)',
  'rgba(56, 189, 248, 0.50)',
  'rgba(56, 189, 248, 0.70)',
  'rgba(56, 189, 248, 0.88)',
];
const VIOLET_BUCKETS = [
  'rgba(167, 139, 250, 0.30)',
  'rgba(167, 139, 250, 0.50)',
  'rgba(167, 139, 250, 0.70)',
  'rgba(167, 139, 250, 0.88)',
];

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
  const particleR = total > 24 ? 5.2 : total > 10 ? 6.2 : 7.4;
  const spread = total === 1 ? 0 : Math.min(26, 6 + Math.sqrt(total) * 3.8);

  // Halo suave sem gradiente pesado em modo leve
  if (isLightMode()) {
    ctx.fillStyle = 'rgba(248, 113, 113, 0.16)';
  } else {
    const glow = ctx.createRadialGradient(CX, CY, 2, CX, CY, spread + 16);
    glow.addColorStop(0, 'rgba(248, 113, 113, 0.35)');
    glow.addColorStop(1, 'rgba(248, 113, 113, 0)');
    ctx.fillStyle = glow;
  }
  ctx.beginPath();
  ctx.arc(CX, CY, spread + 16, 0, Math.PI * 2);
  ctx.fill();

  // Sombreamento em 2 círculos (base + reflexo especular) sem criar 42 gradientes por quadro
  const protonCoords = [];
  const neutronCoords = [];
  let pLeft = protons;
  let nLeft = neutrons;
  for (let i = 0; i < total; i += 1) {
    const isP = pLeft > 0 && (nLeft === 0 || i % 2 === 0);
    if (isP) pLeft -= 1;
    else nLeft -= 1;

    const r = total === 1 ? 0 : spread * Math.sqrt((i + 0.5) / total);
    const angle = i * 2.39996 + t * 0.22;
    const x = CX + Math.cos(angle) * r + Math.sin(t * 3 + i) * 0.6;
    const y = CY + Math.sin(angle) * r + Math.cos(t * 2.7 + i) * 0.6;
    if (isP) protonCoords.push(x, y);
    else neutronCoords.push(x, y);
  }

  const drawBatch = (coords, baseCol, hiCol) => {
    if (coords.length === 0) return;
    ctx.fillStyle = baseCol;
    ctx.beginPath();
    for (let i = 0; i < coords.length; i += 2) {
      const x = coords[i];
      const y = coords[i + 1];
      ctx.moveTo(x + particleR, y);
      ctx.arc(x, y, particleR, 0, Math.PI * 2);
    }
    ctx.fill();

    const hiR = particleR * 0.44;
    const off = particleR * 0.28;
    ctx.fillStyle = hiCol;
    ctx.beginPath();
    for (let i = 0; i < coords.length; i += 2) {
      const x = coords[i] - off;
      const y = coords[i + 1] - off;
      ctx.moveTo(x + hiR, y);
      ctx.arc(x, y, hiR, 0, Math.PI * 2);
    }
    ctx.fill();
  };

  drawBatch(neutronCoords, '#475569', 'rgba(203, 213, 225, 0.72)');
  drawBatch(protonCoords, '#dc2626', 'rgba(252, 165, 165, 0.76)');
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
  const { mode, protons, neutrons, electrons, bohrLevel, photonAnim, daltonDemo, thomsonField, cloudOrbital } = state;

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
    const drawSphere = (x, y, r, cLight, cDark, sym) => {
      const grad = ctx.createRadialGradient(x - r * 0.32, y - r * 0.34, r * 0.1, x, y, r);
      grad.addColorStop(0, cLight);
      grad.addColorStop(1, cDark);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      if (sym) {
        ctx.fillStyle = '#ffffff';
        ctx.font = `700 ${Math.max(10, Math.round(r * 0.6))}px system-ui`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(sym, x, y + 0.5);
      }
    };

    if (daltonDemo === 'elements') {
      const list = [
        { x: 64, r: 16, l: '#e2e8f0', d: '#64748b', s: 'H', m: '1 u' },
        { x: 126, r: 26, l: '#94a3b8', d: '#1e293b', s: 'C', m: '12 u' },
        { x: 200, r: 30, l: '#fca5a5', d: '#b91c1c', s: 'O', m: '16 u' },
        { x: 282, r: 38, l: '#fde047', d: '#a16207', s: 'Au', m: '197 u' },
      ];
      list.forEach((it, idx) => {
        const bob = Math.sin(t * 1.8 + idx) * 4;
        drawSphere(it.x, CY - 8 + bob, it.r, it.l, it.d, it.s);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 10.5px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText(it.m, it.x, CY + 54);
      });
      ctx.fillStyle = 'rgba(226,232,240,0.85)';
      ctx.font = '600 11.5px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('Cada elemento tem esferas de massa própria', CX, SIZE - 20);
    } else {
      const phase = (Math.sin(t * 0.9 - Math.PI / 2) + 1) / 2;
      const ease = phase * phase * (3 - 2 * phase);
      const lerp = (a, b) => a + (b - a) * ease;

      const atomsList = [
        { s: 'O', r: 24, l: '#fca5a5', d: '#dc2626', x0: 215, y0: CY - 24, x1: 112, y1: CY },
        { s: 'O', r: 24, l: '#fca5a5', d: '#dc2626', x0: 215, y0: CY + 24, x1: 236, y1: CY },
        { s: 'H', r: 14, l: '#e0f2fe', d: '#0284c7', x0: 96, y0: CY - 52, x1: 86, y1: CY - 26 },
        { s: 'H', r: 14, l: '#e0f2fe', d: '#0284c7', x0: 124, y0: CY - 52, x1: 86, y1: CY + 26 },
        { s: 'H', r: 14, l: '#e0f2fe', d: '#0284c7', x0: 96, y0: CY + 52, x1: 262, y1: CY - 26 },
        { s: 'H', r: 14, l: '#e0f2fe', d: '#0284c7', x0: 124, y0: CY + 52, x1: 262, y1: CY + 26 },
      ];
      for (const a of atomsList) {
        drawSphere(lerp(a.x0, a.x1), lerp(a.y0, a.y1), a.r, a.l, a.d, a.s);
      }

      ctx.fillStyle = ease > 0.55 ? '#34d399' : '#93c5fd';
      ctx.font = '600 12px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(ease > 0.55 ? 'Produtos: 2 H₂O (mesmos 6 átomos!)' : 'Reagentes: 2 H₂ + O₂', CX, SIZE - 20);
    }
  } else if (mode === 'thomson') {
    const fieldOn = Boolean(thomsonField);
    if (fieldOn) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.fillRect(16, 46, 14, SIZE - 92);
      ctx.fillStyle = 'rgba(248, 113, 113, 0.28)';
      ctx.fillRect(SIZE - 30, 46, 14, SIZE - 92);
      ctx.font = '700 15px system-ui';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('−', 23, 34);
      ctx.fillStyle = '#f87171';
      ctx.fillText('+', SIZE - 23, 34);
    }

    const grad = ctx.createRadialGradient(CX - 20, CY - 20, 12, CX, CY, 94);
    grad.addColorStop(0, 'rgba(244, 114, 182, 0.78)');
    grad.addColorStop(1, 'rgba(157, 23, 77, 0.78)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(CX, CY, 88, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 228, 230, 0.78)';
    ctx.font = '700 17px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const [px, py] of [[-44, -18], [4, -48], [40, 14], [-10, 44], [14, -4]]) {
      ctx.fillText('+', CX + px - (fieldOn ? 6 : 0), CY + py);
    }

    const spots = [[-42, -44], [38, -36], [-50, 22], [36, 44], [-8, -20], [12, 24], [-22, 48], [54, -4]];
    spots.forEach(([ox, oy], i) => {
      const shiftX = fieldOn ? 22 : 0;
      const ex = CX + ox + shiftX + Math.sin(t * 2.4 + i) * 3;
      const ey = CY + oy + Math.cos(t * 2.2 + i * 1.4) * 3;
      drawElectron(ctx, ex, ey);
    });

    if (fieldOn) {
      for (let k = 0; k < 4; k += 1) {
        const u = (t * 0.8 + k * 0.25) % 1;
        const bx = CX + 40 + u * (SIZE - 78 - CX);
        const by = CY + (k - 1.5) * 18 * (1 - u * 0.35);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.38)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(CX + 40, CY + (k - 1.5) * 18);
        ctx.lineTo(bx, by);
        ctx.stroke();
        drawElectron(ctx, bx, by);
      }
      ctx.fillStyle = '#7dd3fc';
      ctx.font = '600 10.5px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('Raios catódicos (e⁻) atraídos pela placa +', CX, SIZE - 16);
    }
  } else if (mode === 'rutherford') {
    const lanes = [-108, -72, -36, -11, 13, 44, 80, 112];
    lanes.forEach((laneY, idx) => {
      const p = (t * 0.42 + idx * 0.14) % 1;
      const startX = 12;
      const x = startX + p * (SIZE - 24);
      const nearNucleus = Math.abs(laneY) < 22;

      let y = CY + laneY;
      let drawX = x;
      if (nearNucleus && x > CX - 24) {
        const progress = (x - (CX - 24)) / (SIZE - (CX - 24));
        const sign = laneY < 0 ? -1 : 1;
        drawX = CX - 24 - progress * 120;
        y = CY + laneY + sign * progress * 118;
      }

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

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(CX, CY, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '700 12px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+', CX, CY + 0.5);

    const r = radii[bohrLevel - 1];
    const ang = t * (1.3 - (bohrLevel - 1) * 0.28);
    const ex = CX + Math.cos(ang) * r;
    const ey = CY + Math.sin(ang) * r;
    drawElectron(ctx, ex, ey);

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
  } else if (mode === 'cloud') {
    const orb = cloudOrbital || '1s';
    if (orb === '1s') {
      const g = ctx.createRadialGradient(CX, CY, 6, CX, CY, 128);
      g.addColorStop(0, 'rgba(56, 189, 248, 0.52)');
      g.addColorStop(0.5, 'rgba(99, 102, 241, 0.22)');
      g.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(CX, CY, 128, 0, Math.PI * 2);
      ctx.fill();
    }

    // Agrupa os pontos por cor e faixa de opacidade (4-8 draw calls em vez de 360)
    const totalPts = isLightMode() ? 180 : 360;
    const bluePts = [[], [], [], []];
    const violetPts = [[], [], [], []];
    const drift = t * 0.14;

    for (let i = 0; i < totalPts; i += 1) {
      const s = CLOUD_SEEDS[i];
      const shimmer = 0.5 + 0.5 * Math.sin(t * 3.2 + s.phase);
      const bucket = Math.min(3, Math.floor(shimmer * 4));
      let px;
      let py;
      if (orb === '1s') {
        const a = s.a1s + drift;
        px = CX + Math.cos(a) * s.r1s;
        py = CY + Math.sin(a) * s.r1s;
      } else if (orb === '2p') {
        const sign = s.even ? 1 : -1;
        px = CX + Math.sin(s.s2p) * s.r2p * 0.62;
        py = CY + sign * Math.cos(s.s2p) * s.r2p;
      } else {
        px = CX + Math.cos(s.a3d) * s.r3d;
        py = CY + Math.sin(s.a3d) * s.r3d;
      }
      if (orb === '2p' && s.even) {
        violetPts[bucket].push(px, py);
      } else {
        bluePts[bucket].push(px, py);
      }
    }

    const flushBuckets = (groups, styles) => {
      for (let b = 0; b < 4; b += 1) {
        const arr = groups[b];
        if (arr.length === 0) continue;
        ctx.fillStyle = styles[b];
        ctx.beginPath();
        for (let i = 0; i < arr.length; i += 2) {
          const x = arr[i];
          const y = arr[i + 1];
          ctx.moveTo(x + 1.8, y);
          ctx.arc(x, y, 1.8, 0, Math.PI * 2);
        }
        ctx.fill();
      }
    };

    flushBuckets(bluePts, BLUE_BUCKETS);
    if (orb === '2p') flushBuckets(violetPts, VIOLET_BUCKETS);

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(CX, CY, 6.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
    ctx.font = '600 11px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(`Orbital ${orb} · densidade de probabilidade (|ψ|²)`, CX, SIZE - 16);
  }
}

export function atoms({ form, visual, result, example }) {
  const can3D = isWebGL2Available();
  const prefer2D = getQualityProfile().prefer2D || !can3D;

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
    <div id="dalton-controls" hidden>
      ${select('daltonDemo', 'Demonstração de Dalton', [
        ['reaction', 'Reação 2 H₂ + O₂ → 2 H₂O (rearranjo)'],
        ['elements', 'Comparar massas (H, C, O, Au)'],
      ])}
    </div>
    <div id="thomson-controls" hidden class="lab-actions" style="margin-bottom:0.85rem">
      <button type="button" class="lab-btn-primary" data-thomson="field">Ativar campo elétrico (+ / −)</button>
    </div>
    <div id="cloud-controls" hidden>
      ${select('cloudOrbital', 'Orbital quântico (probabilidade)', [
        ['1s', 'Orbital 1s (nuvem esférica)'],
        ['2p', 'Orbital 2p (dois lóbulos)'],
        ['3d', 'Orbital 3d (quatro lóbulos)'],
      ])}
    </div>
    ${resetButton}`;

  const { renderMode, model, protons, neutrons, electrons, daltonDemo, cloudOrbital } = form.elements;
  renderMode.value = prefer2D ? '2d' : '3d';

  const builderControls = form.querySelector('#build-controls');
  const bohrControls = form.querySelector('#bohr-controls');
  const daltonControls = form.querySelector('#dalton-controls');
  const thomsonControls = form.querySelector('#thomson-controls');
  const cloudControls = form.querySelector('#cloud-controls');

  const animState = {
    mode: 'builder',
    protons: 6,
    neutrons: 6,
    electrons: 6,
    bohrLevel: 1,
    daltonDemo: 'reaction',
    thomsonField: false,
    cloudOrbital: '1s',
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
    <p id="atom-fallback-note" class="lab-fallback-note" role="status" hidden></p>
    <div id="atom-3d-host" style="width:100%;height:340px;border-radius:10px;overflow:hidden;cursor:grab"></div>
    <p id="atom-3d-hint" class="lab-note">Arraste para girar o átomo em 3D e role para aproximar ou afastar.</p>
    <div class="atom-stage-wrap" hidden>
      <canvas id="atom-canvas" width="${SIZE}" height="${SIZE}" role="img" aria-label="Representação animada do átomo"></canvas>
    </div>
    <div id="atom-details" class="atom-reading"></div>`;

  const host3D = visual.querySelector('#atom-3d-host');
  const hint3D = visual.querySelector('#atom-3d-hint');
  const fallbackNote = visual.querySelector('#atom-fallback-note');
  const stage2D = visual.querySelector('.atom-stage-wrap');
  const canvas = visual.querySelector('#atom-canvas');
  const ctx = canvas.getContext('2d');

  function syncCanvas() {
    syncCanvasResolution(canvas, ctx, SIZE, SIZE, { minScale: 1 });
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
    setFallbackMessage('Modo leve ativo — iniciando em 2D plano (você pode alternar para 3D quando quiser).');
  }

  function fallbackTo2D(message) {
    if (disposed) return;
    if (atom3d) {
      atom3d.dispose();
      atom3d = null;
    }
    renderMode.value = '2d';
    setFallbackMessage(message);
    update();
  }

  async function ensureAtom3D() {
    if (!isWebGL2Available()) {
      fallbackTo2D('WebGL 2 indisponível neste navegador — exibindo visualização em 2D.');
      return;
    }
    if (atom3d) {
      atom3d.setActive(true);
      atom3d.update(animState);
      return;
    }
    if (atom3dLoading || disposed) return;
    atom3dLoading = true;
    try {
      const mod = await import('./atom3d.js');
      if (disposed) return;
      atom3d = mod.mountAtom3D(host3D, {
        onContextLost: () => {
          fallbackTo2D('O contexto gráfico 3D foi perdido — alternado automaticamente para 2D.');
        },
      });
      if (renderMode.value !== '3d') {
        atom3d.setActive(false);
        return;
      }
      setFallbackMessage('');
      atom3d.update(animState);
    } catch {
      fallbackTo2D('Não foi possível iniciar o modo 3D neste dispositivo — exibindo em 2D.');
    } finally {
      atom3dLoading = false;
    }
  }

  function stop2DLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function renderFrame(now) {
    rafId = null;
    if (disposed || renderMode.value === '3d') return;
    const reduced = isReducedMotion();
    const t = reduced ? 0.5 : (now - startTime) / 1000;
    drawScene(ctx, animState, t);
    if (!reduced && !document.hidden) {
      rafId = requestAnimationFrame(renderFrame);
    }
  }

  function start2DLoop() {
    stop2DLoop();
    if (disposed || renderMode.value === '3d') return;
    renderFrame(performance.now());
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
    animState.daltonDemo = daltonDemo.value;
    animState.cloudOrbital = cloudOrbital.value;

    const [name, description] = MODELS[model.value];
    const isBuild = model.value === 'builder';
    const isBohr = model.value === 'bohr';
    const isDalton = model.value === 'dalton';
    const isThomson = model.value === 'thomson';
    const isCloud = model.value === 'cloud';
    const is3D = renderMode.value === '3d';

    builderControls.hidden = !isBuild;
    bohrControls.hidden = !isBohr;
    daltonControls.hidden = !isDalton;
    thomsonControls.hidden = !isThomson;
    cloudControls.hidden = !isCloud;
    host3D.hidden = !is3D;
    hint3D.hidden = !is3D;
    stage2D.hidden = is3D;

    const fieldBtn = thomsonControls.querySelector('[data-thomson="field"]');
    if (fieldBtn) {
      fieldBtn.textContent = animState.thomsonField ? 'Desligar campo elétrico' : 'Ativar campo elétrico (+ / −)';
    }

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
      result.textContent = `${el.name} (${el.sym}): número atômico Z = ${z}, número de massa A = ${z + n} (${z}p + ${n}n), ${e} ${e === 1 ? 'elétron' : 'elétrons'} (${ionType.toLowerCase()}).`;
    } else if (isBohr) {
      const absorbBtn = bohrControls.querySelector('[data-bohr="absorb"]');
      const emitBtn = bohrControls.querySelector('[data-bohr="emit"]');
      absorbBtn.disabled = animState.bohrLevel >= 3;
      emitBtn.disabled = animState.bohrLevel <= 1;
      details.innerHTML = `<p class="atom-shells">Elétron atualmente no nível <strong>n = ${animState.bohrLevel}</strong> (estado ${animState.bohrLevel === 1 ? 'fundamental' : 'excitado'}).</p>`;
      result.textContent = description;
    } else if (isCloud) {
      details.innerHTML = `<p class="atom-shells">Orbital selecionado: <strong>${animState.cloudOrbital}</strong> — regiões mais densas indicam maior probabilidade de encontrar o elétron.</p>`;
      result.textContent = description;
    } else if (isThomson) {
      details.innerHTML = `<p class="atom-shells">Campo elétrico: <strong>${animState.thomsonField ? 'Ligado — elétrons (raios catódicos) atraídos para a placa positiva (+)' : 'Desligado — elétrons distribuídos na esfera positiva'}</strong>.</p>`;
      result.textContent = description;
    } else if (isDalton) {
      details.innerHTML = `<p class="atom-shells">${animState.daltonDemo === 'reaction' ? 'Demonstração: <strong>2 H₂ + O₂ → 2 H₂O</strong> (os mesmos 6 átomos se recombinam sem se dividir).' : 'Demonstração: elementos distintos possuem esferas de massas diferentes (H, C, O, Au).'}</p>`;
      result.textContent = description;
    } else {
      details.innerHTML = '';
      result.textContent = description;
    }

    stop2DLoop();
    if (is3D) {
      ensureAtom3D();
    } else {
      atom3d?.setActive(false);
      syncCanvas();
      start2DLoop();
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
      return;
    }

    const thomsonBtn = event.target.closest('[data-thomson="field"]');
    if (thomsonBtn) {
      animState.thomsonField = !animState.thomsonField;
      update();
    }
  };

  form.onreset = (event) => {
    event.preventDefault();
    renderMode.value = (getQualityProfile().prefer2D || !isWebGL2Available()) ? '2d' : '3d';
    model.value = 'builder';
    protons.value = '6';
    neutrons.value = '6';
    electrons.value = '6';
    daltonDemo.value = 'reaction';
    cloudOrbital.value = '1s';
    animState.thomsonField = false;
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

  const onVisibilityChange = () => {
    if (document.hidden) {
      stop2DLoop();
    } else if (renderMode.value === '2d') {
      start2DLoop();
    }
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  const canvasRo = createSafeResizeObserver(canvas, () => {
    if (renderMode.value === '2d' && canvas.clientWidth > 0) {
      syncCanvas();
      if (isReducedMotion()) renderFrame(performance.now());
    }
  });

  const stopTheme = onThemeChange(() => {
    if (renderMode.value === '2d' && isReducedMotion()) renderFrame(performance.now());
  });

  const stopPerf = onPerfChange(() => {
    if (renderMode.value === '2d') {
      syncCanvas();
      start2DLoop();
    }
  });

  update();

  return () => {
    disposed = true;
    stop2DLoop();
    document.removeEventListener('visibilitychange', onVisibilityChange);
    canvasRo.disconnect();
    atom3d?.dispose();
    stopTheme();
    stopPerf();
  };
}
