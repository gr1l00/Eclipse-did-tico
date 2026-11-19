/**
 * Mini diagrama SVG ao vivo mostrando a inclinação do feixe de raios solares
 * atingindo o solo ao meio-dia na latitude selecionada (estilo EarthSpaceLab / UNL NAAP).
 *
 * Quanto mais vertical (próximo de 90°), mais concentrada é a energia no chão (mais quente).
 * Quanto mais inclinado, maior a área espalhada (menos energia por m²).
 */

export function renderSunAngleSVG(
  container,
  { noonElevationDeg, noonElevationSignedDeg = noonElevationDeg, polarState, solarIntensityPct }
) {
  const W = 236;
  const H = 86;
  const groundY = 68;
  const cx = 118;

  // Noite polar verdadeira (Sol abaixo do horizonte ao meio-dia)
  if (polarState === 'polar-night' && noonElevationSignedDeg < -0.05) {
    container.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="Noite polar: o Sol não sobe acima do horizonte ao meio-dia">
        <rect x="0" y="0" width="${W}" height="${groundY}" rx="8" fill="rgba(12, 20, 38, 0.85)" />
        <rect x="0" y="${groundY}" width="${W}" height="${H - groundY}" rx="4" fill="rgba(56, 102, 160, 0.25)" />
        <line x1="12" y1="${groundY}" x2="${W - 12}" y2="${groundY}" stroke="rgba(244, 241, 234, 0.35)" stroke-width="1.2" />
        <circle cx="48" cy="24" r="1.2" fill="#e2e8f0" opacity="0.7" />
        <circle cx="178" cy="19" r="1.4" fill="#e2e8f0" opacity="0.8" />
        <circle cx="142" cy="34" r="1" fill="#e2e8f0" opacity="0.6" />
        <text x="${cx}" y="44" text-anchor="middle" fill="#a8b4c9" font-size="11" font-weight="600" font-family="var(--font-sans)">Sol abaixo do horizonte (Noite polar)</text>
      </svg>
    `;
    return;
  }

  // Sol tangenciando o horizonte (0° exato no círculo polar no solstício de inverno)
  if (noonElevationSignedDeg <= 0.05) {
    container.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="Sol no horizonte ao meio-dia (0 grau)">
        <rect x="0" y="0" width="${W}" height="${groundY}" rx="8" fill="rgba(18, 28, 50, 0.82)" />
        <rect x="0" y="${groundY}" width="${W}" height="${H - groundY}" fill="rgba(56, 102, 160, 0.22)" />
        <line x1="10" y1="${groundY}" x2="${W - 10}" y2="${groundY}" stroke="rgba(244, 241, 234, 0.4)" stroke-width="1.2" />
        <path d="M ${cx - 8} ${groundY} A 8 8 0 0 1 ${cx + 8} ${groundY} Z" fill="#fde08d" opacity="0.9" />
        <text x="10" y="16" fill="#a8b4c9" font-size="9.5" font-weight="600" font-family="var(--font-sans)">SOL AO MEIO-DIA</text>
        <text x="10" y="30" fill="#f8e6ba" font-size="13" font-weight="700" font-family="var(--font-mono)">0°</text>
        <text x="${W - 10}" y="${H - 5}" text-anchor="end" fill="#a8b4c9" font-size="9.5" font-family="var(--font-sans)">Tangencia o horizonte</text>
      </svg>
    `;
    return;
  }

  // Preserva o valor real para o texto; usa piso visual só no traçado do polígono
  const actualElev = Math.max(0, Math.min(90, noonElevationDeg));
  const drawElev = Math.max(5, actualElev);
  const rad = (drawElev * Math.PI) / 180;
  const sinE = Math.sin(rad);
  const cosE = Math.cos(rad);
  const actualSinE = Math.sin((actualElev * Math.PI) / 180);

  const elevLabel =
    actualElev < 10
      ? `${actualElev.toFixed(1).replace('.', ',')}°`
      : `${Math.round(actualElev)}°`;

  // Largura perpendicular fixa do feixe; projeção no chão = beamWidth / sin(elev)
  const beamWidth = 24;
  const halfGroundSpread = Math.min(96, (beamWidth * 0.5) / sinE);
  const rayLen = 62;

  // Direção de chegada do feixe (vindo do quadrante superior direito)
  const dx = cosE * rayLen;
  const dy = -sinE * rayLen;

  const xLeftGround = cx - halfGroundSpread;
  const xRightGround = cx + halfGroundSpread;

  const xLeftTop = xLeftGround + dx;
  const xRightTop = xRightGround + dx;
  const xMidTop = cx + dx;
  const yTop = groundY + dy;

  const heatAlpha = (0.28 + 0.62 * actualSinE).toFixed(2);
  const spreadLabel =
    actualElev >= 75
      ? `Luz concentrada (${solarIntensityPct}%)`
      : actualElev >= 45
        ? `Luz moderada (${solarIntensityPct}%)`
        : `Luz espalhada (${solarIntensityPct}%)`;

  container.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="Raios solares ao meio-dia a ${elevLabel}">
      <defs>
        <linearGradient id="beam-grad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#fde08d" stop-opacity="0.48" />
          <stop offset="100%" stop-color="#f2b94b" stop-opacity="0.14" />
        </linearGradient>
      </defs>
      <!-- Céu -->
      <rect x="0" y="0" width="${W}" height="${groundY}" rx="8" fill="rgba(18, 30, 54, 0.72)" />
      <!-- Solo -->
      <rect x="0" y="${groundY}" width="${W}" height="${H - groundY}" fill="rgba(64, 96, 76, 0.25)" />
      <line x1="10" y1="${groundY}" x2="${W - 10}" y2="${groundY}" stroke="rgba(244, 241, 234, 0.35)" stroke-width="1.2" />

      <!-- Feixe luminoso paralelo -->
      <polygon
        points="${xLeftTop.toFixed(1)},${yTop.toFixed(1)} ${xRightTop.toFixed(1)},${yTop.toFixed(1)} ${xRightGround.toFixed(1)},${groundY} ${xLeftGround.toFixed(1)},${groundY}"
        fill="url(#beam-grad)"
      />
      <line x1="${xLeftTop.toFixed(1)}" y1="${yTop.toFixed(1)}" x2="${xLeftGround.toFixed(1)}" y2="${groundY}" stroke="#f2b94b" stroke-width="1.2" stroke-opacity="0.7" />
      <line x1="${xMidTop.toFixed(1)}" y1="${yTop.toFixed(1)}" x2="${cx}" y2="${groundY}" stroke="#fde68a" stroke-width="1.4" stroke-dasharray="3 3" />
      <line x1="${xRightTop.toFixed(1)}" y1="${yTop.toFixed(1)}" x2="${xRightGround.toFixed(1)}" y2="${groundY}" stroke="#f2b94b" stroke-width="1.2" stroke-opacity="0.7" />

      <!-- Área iluminada no solo -->
      <line
        x1="${xLeftGround.toFixed(1)}"
        y1="${groundY}"
        x2="${xRightGround.toFixed(1)}"
        y2="${groundY}"
        stroke="#f59e0b"
        stroke-width="3.6"
        stroke-linecap="round"
        stroke-opacity="${heatAlpha}"
      />

      <!-- Pequeno Sol na origem do feixe -->
      <circle cx="${Math.min(W - 14, Math.max(14, xMidTop)).toFixed(1)}" cy="${Math.max(11, yTop).toFixed(1)}" r="5.5" fill="#fde08d" />

      <!-- Legenda compacta -->
      <text x="10" y="16" fill="#a8b4c9" font-size="9.5" font-weight="600" font-family="var(--font-sans)">SOL AO MEIO-DIA</text>
      <text x="10" y="30" fill="#f8e6ba" font-size="13" font-weight="700" font-family="var(--font-mono)">${elevLabel}</text>
      <text x="${W - 10}" y="${H - 5}" text-anchor="end" fill="#a8b4c9" font-size="9.5" font-family="var(--font-sans)">${spreadLabel}</text>
    </svg>
  `;
}
