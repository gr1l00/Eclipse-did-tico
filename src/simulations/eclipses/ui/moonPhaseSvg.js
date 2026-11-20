/**
 * Renderizador SVG contínuo e astronômico da fase da Lua (e eclipses)
 * para o painel de observação em tempo real.
 *
 * phaseAngleRad: 0 = Lua Nova, PI/2 = Quarto Crescente, PI = Lua Cheia, 3PI/2 = Quarto Minguante
 * (Perspectiva do Hemisfério Sul / Brasil: na fase crescente a luz cresce pela esquerda ou direita?
 * Mantemos a convenção universal clara e legível com terminador elíptico contínuo.)
 */
export function renderMoonPhaseSVG(container, { phaseAngleRad, lunarEclipseIntensity = 0, solarEclipseIntensity = 0 }) {
  const r = 24;
  const cx = 32;
  const cy = 32;

  // Eclipse solar visual: silhueta escura da Lua cercada pela coroa dourada do Sol
  if (solarEclipseIntensity > 0.35) {
    const glow = Math.min(1, solarEclipseIntensity);
    container.innerHTML = `
      <svg viewBox="0 0 64 64" width="56" height="56" aria-hidden="true">
        <defs>
          <radialGradient id="solar-corona" cx="50%" cy="50%" r="50%">
            <stop offset="62%" stop-color="#ffd573" stop-opacity="${(0.95 * glow).toFixed(2)}" />
            <stop offset="78%" stop-color="#f29b38" stop-opacity="${(0.45 * glow).toFixed(2)}" />
            <stop offset="100%" stop-color="#f29b38" stop-opacity="0" />
          </radialGradient>
        </defs>
        <circle cx="${cx}" cy="${cy}" r="31" fill="url(#solar-corona)" />
        <circle cx="${cx}" cy="${cy}" r="${r - 2}" fill="#0a0e18" stroke="#ffe194" stroke-width="1.3" />
      </svg>
    `;
    return;
  }

  // Terminador elíptico exato para qualquer ângulo de fase (0..2PI)
  const cosP = Math.cos(phaseAngleRad); // +1 Nova, 0 Quarto, -1 Cheia
  const rx = Math.abs(cosP) * r;
  const isWaxing = phaseAngleRad <= Math.PI;

  // Caminho da metade iluminada
  let litPath = '';
  if (Math.abs(1 - cosP) < 0.015) {
    // Lua Nova (quase totalmente escura)
    litPath = '';
  } else if (Math.abs(-1 - cosP) < 0.015) {
    // Lua Cheia (disco completo)
    litPath = `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx} ${cy + r} A ${r} ${r} 0 1 1 ${cx} ${cy - r} Z`;
  } else if (isWaxing) {
    // Crescente: borda externa à direita; terminador curva à esquerda (>90°) ou direita (<90°)
    const innerSweep = cosP > 0 ? 0 : 1;
    litPath = `M ${cx} ${cy - r} A ${r} ${r} 0 0 1 ${cx} ${cy + r} A ${rx.toFixed(2)} ${r} 0 0 ${innerSweep} ${cx} ${cy - r} Z`;
  } else {
    // Minguante: borda externa à esquerda
    const innerSweep = cosP > 0 ? 1 : 0;
    litPath = `M ${cx} ${cy - r} A ${r} ${r} 0 0 0 ${cx} ${cy + r} A ${rx.toFixed(2)} ${r} 0 0 ${innerSweep} ${cx} ${cy - r} Z`;
  }

  // Cor da face iluminada (muda suavemente para cobre avermelhado no eclipse lunar!)
  const blood = Math.max(0, Math.min(1, lunarEclipseIntensity));
  const litColor = blood > 0.25 ? '#d96945' : '#edeae0';
  const craterColor = blood > 0.25 ? 'rgba(92, 24, 12, 0.35)' : 'rgba(118, 126, 145, 0.28)';

  container.innerHTML = `
    <svg viewBox="0 0 64 64" width="56" height="56" aria-hidden="true">
      <defs>
        <clipPath id="moon-disc-clip">
          <circle cx="${cx}" cy="${cy}" r="${r}" />
        </clipPath>
      </defs>
      <!-- Disco escuro base -->
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="#171e2f" stroke="rgba(244,241,234,0.22)" stroke-width="1.2" />
      <!-- Face iluminada -->
      <g clip-path="url(#moon-disc-clip)">
        ${litPath ? `<path d="${litPath}" fill="${litColor}" />` : ''}
        <!-- Mares sutis para dar leitura natural -->
        <circle cx="26" cy="25" r="6" fill="${craterColor}" />
        <circle cx="38" cy="28" r="5" fill="${craterColor}" />
        <circle cx="31" cy="39" r="7" fill="${craterColor}" />
      </g>
    </svg>
  `;
}
