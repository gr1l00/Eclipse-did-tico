/**
 * Motor leve de prévias dinâmicas (Canvas 2D) para o catálogo Prisma.
 * Só executa o loop de animação enquanto o painel de prévia está visível.
 */

const W = 480;
const H = 360;

const STARS = Array.from({ length: 42 }, (_, i) => ({
  x: (i * 97) % W,
  y: (i * 53 + 19) % H,
  r: i % 3 === 0 ? 1.4 : 0.9,
  a: 0.2 + (i % 5) * 0.1,
}));

function drawBg(ctx, withStars = false) {
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, W, H);
  if (!withStars) return;
  for (const s of STARS) {
    ctx.fillStyle = `rgba(226, 232, 240, ${s.a})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSolsticios(ctx, t) {
  drawBg(ctx, true);

  const sunGrad = ctx.createRadialGradient(W + 30, H / 2, 10, W + 30, H / 2, 220);
  sunGrad.addColorStop(0, 'rgba(253, 224, 71, 0.85)');
  sunGrad.addColorStop(0.35, 'rgba(245, 158, 11, 0.24)');
  sunGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, W, H);

  for (let i = -2; i <= 2; i += 1) {
    const y = H / 2 + i * 34;
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.32)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(W, y);
    ctx.lineTo(255, y);
    ctx.stroke();

    const p = (t * 0.55 + (i + 3) * 0.17) % 1;
    const px = W - p * (W - 265);
    ctx.fillStyle = 'rgba(254, 240, 138, 0.85)';
    ctx.beginPath();
    ctx.arc(px, y, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }

  const cx = 195;
  const cy = H / 2;
  const R = 84;
  const tilt = (23.5 * Math.PI) / 180;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);

  ctx.strokeStyle = 'rgba(248, 250, 252, 0.78)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -R - 26);
  ctx.lineTo(0, R + 26);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  const earthGrad = ctx.createRadialGradient(28, -14, 12, 0, 0, R);
  earthGrad.addColorStop(0, '#38bdf8');
  earthGrad.addColorStop(0.55, '#1d4ed8');
  earthGrad.addColorStop(1, '#0b1530');
  ctx.fillStyle = earthGrad;
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.clip();

  const shift = ((t * 26) % 180) - 90;
  ctx.fillStyle = 'rgba(34, 197, 94, 0.42)';
  for (const off of [-180, 0, 180]) {
    ctx.beginPath();
    ctx.ellipse(shift + off - 18, -18, 28, 18, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(shift + off + 24, 26, 20, 28, -0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  const lines = [
    { lat: 0, color: '#fb7185', dash: [] },
    { lat: 23.5, color: '#fbbf24', dash: [4, 4] },
    { lat: -23.5, color: '#fbbf24', dash: [4, 4] },
    { lat: 66.5, color: '#7dd3fc', dash: [3, 4] },
    { lat: -66.5, color: '#7dd3fc', dash: [3, 4] },
  ];
  for (const l of lines) {
    const y = -Math.sin((l.lat * Math.PI) / 180) * R;
    const w = Math.cos((l.lat * Math.PI) / 180) * R;
    ctx.strokeStyle = l.color;
    ctx.lineWidth = l.lat === 0 ? 2 : 1.4;
    ctx.setLineDash(l.dash);
    ctx.beginPath();
    ctx.ellipse(0, y, w, w * 0.16, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();

  ctx.rotate(-tilt);
  ctx.beginPath();
  ctx.arc(0, 0, R, Math.PI / 2, -Math.PI / 2, false);
  ctx.fillStyle = 'rgba(4, 8, 18, 0.62)';
  ctx.fill();
  ctx.restore();
}

function drawEclipses(ctx, t) {
  drawBg(ctx, true);

  const sunX = 148;
  const sunY = H / 2;

  ctx.strokeStyle = 'rgba(96, 165, 250, 0.35)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(240, H / 2, 185, 86, 0, 0, Math.PI * 2);
  ctx.stroke();

  const sg = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 64);
  sg.addColorStop(0, '#fef08a');
  sg.addColorStop(0.45, '#f59e0b');
  sg.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 64, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 24, 0, Math.PI * 2);
  ctx.fill();

  const ex = 338;
  const ey = H / 2 + 12;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.beginPath();
  ctx.moveTo(ex, ey - 16);
  ctx.lineTo(ex + 135, ey - 3);
  ctx.lineTo(ex + 135, ey + 3);
  ctx.lineTo(ex, ey + 16);
  ctx.closePath();
  ctx.fill();

  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(-0.22);

  ctx.strokeStyle = 'rgba(251, 191, 36, 0.78)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(0, 0, 68, 24, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#34d399';
  ctx.beginPath();
  ctx.arc(-68, 0, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fb7185';
  ctx.beginPath();
  ctx.arc(68, 0, 4, 0, Math.PI * 2);
  ctx.fill();

  const ang = t * 1.1;
  const mx = Math.cos(ang) * 68;
  const my = Math.sin(ang) * 24;

  const eg = ctx.createRadialGradient(-5, -4, 3, 0, 0, 18);
  eg.addColorStop(0, '#60a5fa');
  eg.addColorStop(1, '#1e3a8a');
  ctx.fillStyle = eg;
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.arc(mx, my, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawOptica(ctx, t) {
  drawBg(ctx, false);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(24, H / 2);
  ctx.lineTo(W - 24, H / 2);
  ctx.stroke();
  ctx.setLineDash([]);

  const fx = 345 + Math.sin(t * 1.05) * 32;
  ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(220, 56);
  ctx.quadraticCurveTo(256, H / 2, 220, H - 56);
  ctx.quadraticCurveTo(184, H / 2, 220, 56);
  ctx.fill();
  ctx.stroke();

  [-78, -42, 42, 78].forEach((dy, idx) => {
    const y0 = H / 2 + dy;
    ctx.strokeStyle = idx % 2 === 0 ? '#fbbf24' : '#f59e0b';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(28, y0);
    ctx.lineTo(220, y0);
    const slope = (H / 2 - y0) / (fx - 220);
    ctx.lineTo(W - 20, H / 2 + slope * (W - 20 - fx));
    ctx.stroke();
  });

  ctx.fillStyle = 'rgba(253, 224, 71, 0.25)';
  ctx.beginPath();
  ctx.arc(fx, H / 2, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(fx, H / 2, 5.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawAlavancas(ctx, t) {
  drawBg(ctx, false);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(46, 286);
  ctx.lineTo(W - 46, 286);
  ctx.stroke();

  ctx.fillStyle = '#334155';
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(218, 286);
  ctx.lineTo(240, 214);
  ctx.lineTo(262, 286);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const angle = Math.sin(t * 1.35) * 0.16;
  ctx.save();
  ctx.translate(240, 214);
  ctx.rotate(angle);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-160, 0);
  ctx.lineTo(160, 0);
  ctx.stroke();

  ctx.fillStyle = 'rgba(59, 130, 246, 0.32)';
  ctx.strokeStyle = '#60a5fa';
  ctx.lineWidth = 2.2;
  ctx.fillRect(-132, -56, 52, 52);
  ctx.strokeRect(-132, -56, 52, 52);

  ctx.fillStyle = 'rgba(245, 158, 11, 0.32)';
  ctx.strokeStyle = '#fbbf24';
  ctx.fillRect(104, -34, 30, 30);
  ctx.strokeRect(104, -34, 30, 30);
  ctx.restore();

  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(240, 214, 6, 0, Math.PI * 2);
  ctx.fill();
}

function drawCalor(ctx, t) {
  drawBg(ctx, false);
  const prog = 0.3 + 0.55 * (0.5 + 0.5 * Math.sin(t * 0.9 - 1.2));
  const g = ctx.createLinearGradient(76, 0, 404, 0);
  g.addColorStop(0, '#ef4444');
  g.addColorStop(prog, '#f59e0b');
  g.addColorStop(1, '#38bdf8');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(76, 162, 328, 36, 18);
  ctx.fill();

  for (let i = 0; i < 12; i += 1) {
    const frac = i / 11;
    const amp = (1 - frac * 0.8) * 6;
    const x = 94 + frac * 292 + Math.sin(t * (10 - frac * 6) + i * 2) * amp;
    const y = 180 + Math.cos(t * (9 - frac * 5) + i * 3) * amp;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.beginPath();
    ctx.arc(x, y, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCircuitos(ctx, t) {
  drawBg(ctx, false);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(96, 86, 288, 188, 22);
  ctx.stroke();

  const glow = 0.22 + 0.08 * Math.sin(t * 4);
  ctx.fillStyle = `rgba(250, 204, 21, ${glow})`;
  ctx.beginPath();
  ctx.arc(240, 86, 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(240, 86, 14, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#60a5fa';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(212, 260, 56, 28, 7);
  ctx.fill();
  ctx.stroke();

  const perim = 2 * (288 + 188);
  for (let i = 0; i < 10; i += 1) {
    const d = (t * 110 + (i * perim) / 10) % perim;
    let x;
    let y;
    if (d < 288) {
      x = 96 + d;
      y = 86;
    } else if (d < 288 + 188) {
      x = 384;
      y = 86 + (d - 288);
    } else if (d < 576 + 188) {
      x = 384 - (d - 476);
      y = 274;
    } else {
      x = 96;
      y = 274 - (d - 764);
    }
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(x, y, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawNewton(ctx, t) {
  drawBg(ctx, false);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(40, 250);
  ctx.lineTo(W - 40, 250);
  ctx.stroke();

  const x = 130 + ((t * 58) % 210);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(x - 32, 192, 64, 56, 10);
  ctx.fill();
  ctx.stroke();

  // Vetor força aplicada (direita)
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + 36, 220);
  ctx.lineTo(x + 92, 220);
  ctx.stroke();

  // Vetor atrito (esquerda)
  ctx.strokeStyle = '#fb7185';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x - 36, 236);
  ctx.lineTo(x - 68, 236);
  ctx.stroke();
}

function drawLancamento(ctx, t) {
  drawBg(ctx, false);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(40, 294);
  ctx.lineTo(W - 40, 294);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(96, 165, 250, 0.55)';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(64, 292);
  ctx.quadraticCurveTo(240, 24, 416, 292);
  ctx.stroke();
  ctx.setLineDash([]);

  const u = (t * 0.42) % 1;
  const x = (1 - u) * (1 - u) * 64 + 2 * (1 - u) * u * 240 + u * u * 416;
  const y = (1 - u) * (1 - u) * 292 + 2 * (1 - u) * u * 24 + u * u * 292;
  const vx = 2 * (1 - u) * (240 - 64) + 2 * u * (416 - 240);
  const vy = 2 * (1 - u) * (24 - 292) + 2 * u * (292 - 24);
  const norm = Math.hypot(vx, vy) || 1;

  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + (vx / norm) * 44, y + (vy / norm) * 44);
  ctx.stroke();

  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(x, y, 8, 0, Math.PI * 2);
  ctx.fill();
}

function drawOndas(ctx, t) {
  drawBg(ctx, false);
  ctx.globalCompositeOperation = 'screen';
  const r = 56 + Math.sin(t * 1.4) * 4;
  ctx.fillStyle = 'rgba(239, 68, 68, 0.52)';
  ctx.beginPath();
  ctx.arc(214, 158, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(34, 197, 94, 0.52)';
  ctx.beginPath();
  ctx.arc(266, 158, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(59, 130, 246, 0.56)';
  ctx.beginPath();
  ctx.arc(240, 204, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';

  ctx.strokeStyle = 'rgba(248, 250, 252, 0.6)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let x = 26; x <= W - 26; x += 4) {
    const y = H / 2 + Math.sin(x * 0.045 - t * 3.2) * 34;
    if (x === 26) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function drawMisturas(ctx, t) {
  drawBg(ctx, false);
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(156, 76, 168, 212, 16);
  ctx.stroke();
  const sep = 0.5 + 0.5 * Math.sin(t * 0.8);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.fillRect(160, 192, 160, 92);
  ctx.fillStyle = 'rgba(251, 191, 36, 0.38)';
  ctx.fillRect(160, 126 + (1 - sep) * 20, 160, 62);
  for (let i = 0; i < 14; i += 1) {
    const px = 178 + ((i * 29) % 124);
    const py = 144 + ((i * 17) % 116) + Math.sin(t * 2 + i) * 6;
    ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#38bdf8';
    ctx.beginPath();
    ctx.arc(px, py, 3.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawEstados(ctx, t) {
  drawBg(ctx, false);
  for (const x of [38, 178, 318]) {
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(x, 72, 124, 216, 14);
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = '#38bdf8';
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      const x = 74 + c * 26 + Math.sin(t * 14 + r + c) * 1.4;
      const y = 204 + r * 26 + Math.cos(t * 14 + r * 2) * 1.4;
      ctx.beginPath();
      ctx.arc(x, y, 6.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.fillStyle = '#34d399';
  for (let i = 0; i < 9; i += 1) {
    const x = 204 + (i % 3) * 34 + Math.sin(t * 2.5 + i * 1.7) * 14;
    const y = 210 + Math.floor(i / 3) * 24 + Math.cos(t * 2.2 + i) * 9;
    ctx.beginPath();
    ctx.arc(x, y, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#fbbf24';
  for (let i = 0; i < 8; i += 1) {
    const x = 380 + Math.sin(t * (1.7 + i * 0.25) + i * 2) * 44;
    const y = 180 + Math.cos(t * (1.5 + i * 0.22) + i * 3) * 86;
    ctx.beginPath();
    ctx.arc(x, y, 5.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawAtomos(ctx, t) {
  drawBg(ctx, false);
  const shells = [
    { rot: 0.45, color: '#38bdf8', spd: 1.5, phase: 0 },
    { rot: -0.45, color: '#a78bfa', spd: 1.2, phase: 2.1 },
    { rot: Math.PI / 2, color: '#34d399', spd: 1.8, phase: 4.2 },
  ];
  for (const s of shells) {
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(s.rot);
    ctx.strokeStyle = `${s.color}88`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 128, 44, 0, 0, Math.PI * 2);
    ctx.stroke();
    const ex = Math.cos(t * s.spd + s.phase) * 128;
    const ey = Math.sin(t * s.spd + s.phase) * 44;
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(ex, ey, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(245, 158, 11, 0.25)';
  ctx.beginPath();
  ctx.arc(W / 2, H / 2, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fb7185';
  ctx.beginPath();
  ctx.arc(W / 2 - 5, H / 2 - 3, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#60a5fa';
  ctx.beginPath();
  ctx.arc(W / 2 + 6, H / 2 + 4, 7, 0, Math.PI * 2);
  ctx.fill();
}

function drawReacoes(ctx, t) {
  drawBg(ctx, false);
  // Balança de conservação das massas
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(240, 286);
  ctx.lineTo(240, 146);
  ctx.stroke();

  const tilt = Math.sin(t * 1.6) * 0.03;
  ctx.save();
  ctx.translate(240, 146);
  ctx.rotate(tilt);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-132, 0);
  ctx.lineTo(132, 0);
  ctx.stroke();

  // Reagentes (esq) e produtos (dir) com mesma massa
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(-112, -20, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fb7185';
  ctx.beginPath();
  ctx.arc(-84, -20, 11, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(92, -20, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fb7185';
  ctx.beginPath();
  ctx.arc(108, -20, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFuncoes(ctx, t) {
  drawBg(ctx, false);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1;
  for (let x = 60; x < W; x += 60) {
    ctx.beginPath();
    ctx.moveTo(x, 20);
    ctx.lineTo(x, H - 20);
    ctx.stroke();
  }
  for (let y = 60; y < H; y += 60) {
    ctx.beginPath();
    ctx.moveTo(20, y);
    ctx.lineTo(W - 20, y);
    ctx.stroke();
  }
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(W / 2, 16);
  ctx.lineTo(W / 2, H - 16);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(20, H / 2);
  ctx.lineTo(W - 20, H / 2);
  ctx.stroke();

  const a = 0.0045 + Math.sin(t * 1.1) * 0.0022;
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 40; x <= W - 40; x += 4) {
    const dx = x - W / 2;
    const y = H / 2 + 54 - a * dx * dx;
    if (x === 40) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(60, 266);
  ctx.lineTo(420, 92);
  ctx.stroke();
}

function drawPolinomios(ctx, t) {
  drawBg(ctx, false);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(W / 2, 20);
  ctx.lineTo(W / 2, H - 20);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(20, H / 2);
  ctx.lineTo(W - 20, H / 2);
  ctx.stroke();

  const shift = Math.sin(t * 1.1) * 1.1;
  ctx.strokeStyle = '#a78bfa';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let px = 40; px <= W - 40; px += 4) {
    const x = (px - W / 2) / 68;
    const y = x * x * x - (2.2 + shift * 0.5) * x;
    const py = H / 2 - y * 44;
    if (px === 40) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
}

function drawExponenciais(ctx, t) {
  drawBg(ctx, false);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(W / 2, 20);
  ctx.lineTo(W / 2, H - 20);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(20, H / 2 + 20);
  ctx.lineTo(W - 20, H / 2 + 20);
  ctx.stroke();

  ctx.strokeStyle = '#64748b';
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(80, H - 20);
  ctx.lineTo(400, 20);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let px = 40; px <= 345; px += 4) {
    const x = (px - W / 2) / 56;
    const y = Math.exp(x * 0.95);
    const py = H / 2 + 20 - y * 36;
    if (px === 40) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  ctx.strokeStyle = '#a78bfa';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let py = 320; py >= 60; py -= 4) {
    const x = (H / 2 + 20 - py) / 56;
    const val = Math.exp(x * 0.95);
    const px = W / 2 + val * 36;
    if (py === 320) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  const u = -0.8 + 1.9 * (0.5 + 0.5 * Math.sin(t * 1.1));
  const v = Math.exp(u * 0.95);
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(W / 2 + u * 56, H / 2 + 20 - v * 36, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(W / 2 + v * 36, H / 2 + 20 - u * 56, 5.5, 0, Math.PI * 2);
  ctx.fill();
}

const RENDERERS = {
  'solsticios-equinocios': drawSolsticios,
  eclipses: drawEclipses,
  'optica-lentes-corretivas': drawOptica,
  'maquinas-simples': drawAlavancas,
  'calor-equilibrio-termico': drawCalor,
  'circuitos-energia-eletrica': drawCircuitos,
  'leis-de-newton-forcas': drawNewton,
  lancamentos: drawLancamento,
  'ondas-luz-cores': drawOndas,
  'misturas-separacao': drawMisturas,
  'estados-fisicos-particulas': drawEstados,
  'modelos-atomicos': drawAtomos,
  'conservacao-massas-reacoes': drawReacoes,
  'funcoes-e-graficos': drawFuncoes,
  'polinomios-raizes': drawPolinomios,
  'exponenciais-logaritmos': drawExponenciais,
};

export function createPreviewEngine(canvas) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.scale(dpr, dpr);

  const reduceMotion =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let currentId = null;
  let rafId = null;
  let startTime = performance.now();

  function drawFrame(now) {
    if (!currentId) return;
    const fn = RENDERERS[currentId] || drawSolsticios;
    const t = reduceMotion ? 1.2 : (now - startTime) / 1000;
    fn(ctx, t);
    if (!reduceMotion) {
      rafId = requestAnimationFrame(drawFrame);
    }
  }

  return {
    show(simId) {
      const changed = currentId !== simId;
      currentId = simId;
      if (changed) {
        startTime = performance.now();
      }
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      drawFrame(performance.now());
    },
    stop() {
      currentId = null;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    },
  };
}
