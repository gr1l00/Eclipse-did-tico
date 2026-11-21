/**
 * Cálculos orbitais e didáticos para o sistema Sol–Terra–Lua.
 *
 * Mantém a física coerente com a simulação de referência:
 * - 1 volta completa da Terra = 365,25 dias
 * - 1 mês sideral da Lua = 27,32 dias (~13,37 voltas siderais / ~12,37 meses sinódicos por ano)
 * - Inclinação real da órbita lunar: 5,14° (ajustável de 0° a 25° para visualização didática)
 * - Orientação da Linha dos Nós fixa no espaço ao longo de 1 ano didático
 */

export const DEG_TO_RAD = Math.PI / 180;
export const RAD_TO_DEG = 180 / Math.PI;
export const TWO_PI = Math.PI * 2;

export const DAYS_PER_YEAR = 365.25;
export const SIDEREAL_MONTH_DAYS = 27.32;
export const MOON_TO_EARTH_ORBIT_RATIO = DAYS_PER_YEAR / SIDEREAL_MONTH_DAYS;

export const EARTH_ORBIT_RATE = 0.18; // rad/s (~35s por ano a 1x)
export const MOON_ORBIT_RATE = EARTH_ORBIT_RATE * MOON_TO_EARTH_ORBIT_RATIO;

export const REAL_LUNAR_TILT_DEG = 5.14;
export const ECLIPSE_LATITUDE_LIMIT_DEG = 1.5;

export const MONTH_LABELS_PT = [
  'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
  'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez',
];

export const MOON_PHASES = [
  { id: 'new', name: 'Lua Nova', short: 'Nova' },
  { id: 'waxing-crescent', name: 'Lua Crescente', short: 'Crescente' },
  { id: 'first-quarter', name: 'Quarto Crescente', short: 'Q. Crescente' },
  { id: 'waxing-gibbous', name: 'Gibosa Crescente', short: 'Gib. Crescente' },
  { id: 'full', name: 'Lua Cheia', short: 'Cheia' },
  { id: 'waning-gibbous', name: 'Gibosa Minguante', short: 'Gib. Minguante' },
  { id: 'last-quarter', name: 'Quarto Minguante', short: 'Q. Minguante' },
  { id: 'waning-crescent', name: 'Lua Minguante', short: 'Minguante' },
];

export function normalizeRadians(angle) {
  return ((angle % TWO_PI) + TWO_PI) % TWO_PI;
}

export function normalizeDegrees(deg) {
  return ((deg % 360) + 360) % 360;
}

/**
 * Calcula o limite angular (em graus) em torno da Linha dos Nós em que a
 * Lua em sizígia fica dentro da zona favorável a eclipses (~1,5° da eclíptica).
 * Usa no máximo a inclinação real (5,14°) para que o exagero visual (15°)
 * continue representando corretamente a janela real de eclipses.
 */
export function getFavorableZoneHalfWidthDeg(tiltDegrees) {
  const effectiveTiltRad = Math.min(tiltDegrees, REAL_LUNAR_TILT_DEG) * DEG_TO_RAD;
  if (effectiveTiltRad < 1e-3) return 90;
  const ratio = Math.min(1, Math.sin(ECLIPSE_LATITUDE_LIMIT_DEG * DEG_TO_RAD) / Math.sin(effectiveTiltRad));
  return Math.asin(ratio) * RAD_TO_DEG;
}

/**
 * Calcula as faixas favoráveis (em graus de 0 a 360) para destacar na barra do ano.
 */
export function getFavorableYearBands(nodeLineAngleRad, tiltDegrees) {
  const halfWidth = getFavorableZoneHalfWidthDeg(tiltDegrees);
  const nodeDeg = ((nodeLineAngleRad * RAD_TO_DEG) % 180 + 180) % 180;
  const rawBands = [];

  [nodeDeg, nodeDeg + 180].forEach((center) => {
    const start = center - halfWidth;
    const end = center + halfWidth;
    if (start < 0) {
      rawBands.push([0, Math.min(360, end)]);
      rawBands.push([Math.max(0, start + 360), 360]);
    } else if (end > 360) {
      rawBands.push([Math.max(0, start), 360]);
      rawBands.push([0, Math.min(360, end - 360)]);
    } else {
      rawBands.push([start, end]);
    }
  });

  rawBands.sort((a, b) => a[0] - b[0]);

  // Une intervalos sobrepostos (ex.: quando inclinação = 0°)
  const merged = [];
  for (const [start, end] of rawBands) {
    if (!merged.length || start > merged[merged.length - 1][1]) {
      merged.push([start, end]);
    } else {
      merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], end);
    }
  }
  return merged;
}

/**
 * Calcula o estado astronômico completo para o HUD e efeitos visuais de eclipse.
 * @param {object} params
 * @param {{x:number,y:number,z:number}} params.sunPos
 * @param {{x:number,y:number,z:number}} params.earthPos
 * @param {{x:number,y:number,z:number}} params.moonWorldPos
 * @param {number} params.nodeLineAngle
 * @param {number} params.tiltDegrees
 */
export function computeAstronomicalState({
  sunPos,
  earthPos,
  moonWorldPos,
  nodeLineAngle,
  tiltDegrees,
}) {
  // Vetores unitários a partir da Terra
  const sx = sunPos.x - earthPos.x;
  const sy = sunPos.y - earthPos.y;
  const sz = sunPos.z - earthPos.z;
  const sLen = Math.hypot(sx, sy, sz) || 1;
  const sunDir = { x: sx / sLen, y: sy / sLen, z: sz / sLen };

  const mx = moonWorldPos.x - earthPos.x;
  const my = moonWorldPos.y - earthPos.y;
  const mz = moonWorldPos.z - earthPos.z;
  const mLen = Math.hypot(mx, my, mz) || 1;
  const moonDir = { x: mx / mLen, y: my / mLen, z: mz / mLen };

  // Elongação: 0 = Lua Nova (em direção ao Sol), PI = Lua Cheia (oposta ao Sol)
  const dotSM = Math.max(-1, Math.min(1, sunDir.x * moonDir.x + sunDir.y * moonDir.y + sunDir.z * moonDir.z));
  const elongationRad = Math.acos(dotSM);

  // Produto vetorial Y indica se a Lua está crescendo ou minguando
  const crossY = sunDir.z * moonDir.x - sunDir.x * moonDir.z;
  const isWaxing = crossY > 0;
  const phaseAngleRad = isWaxing ? elongationRad : TWO_PI - elongationRad; // 0..2PI (0=Nova, PI=Cheia)
  const phaseFraction = phaseAngleRad / TWO_PI; // 0..1
  const phaseIndex = Math.round(phaseFraction * 8) % 8;
  const phase = MOON_PHASES[phaseIndex];

  // Ângulo entre a Linha dos Nós e a direção Terra->Sol
  const nodeAxisX = Math.cos(nodeLineAngle);
  const nodeAxisZ = -Math.sin(nodeLineAngle);
  const dotNodeSun = Math.min(1, Math.abs(nodeAxisX * sunDir.x + nodeAxisZ * sunDir.z));
  const nodeSunAngleDeg = Math.acos(dotNodeSun) * RAD_TO_DEG;

  const zoneHalfWidthDeg = getFavorableZoneHalfWidthDeg(tiltDegrees);
  const inFavorableZone = nodeSunAngleDeg <= zoneHalfWidthDeg;

  const elongationDeg = elongationRad * RAD_TO_DEG;
  const isSolarEclipse = inFavorableZone && elongationDeg < 11;
  const isLunarEclipse = inFavorableZone && elongationDeg > 169;

  // Intensidade contínua (0..1) para animar "Lua de Sangue" e sombra solar na Terra
  const moonHeightRatio = Math.abs(my) / mLen; // 0 quando exatamente na eclíptica
  let lunarEclipseIntensity = 0;
  if (elongationDeg > 164) {
    const alignFactor = Math.max(0, 1 - (180 - elongationDeg) / 16);
    const heightFactor = Math.max(0, 1 - moonHeightRatio / 0.14);
    lunarEclipseIntensity = alignFactor * heightFactor;
  }

  let solarEclipseIntensity = 0;
  if (elongationDeg < 16) {
    const alignFactor = Math.max(0, 1 - elongationDeg / 16);
    const heightFactor = Math.max(0, 1 - moonHeightRatio / 0.14);
    solarEclipseIntensity = alignFactor * heightFactor;
  }

  return {
    phase,
    phaseAngleRad,
    phaseFraction,
    elongationDeg,
    nodeSunAngleDeg,
    zoneHalfWidthDeg,
    inFavorableZone,
    isSolarEclipse,
    isLunarEclipse,
    lunarEclipseIntensity,
    solarEclipseIntensity,
  };
}

export const DEFAULT_NODE_LINE_DEG = 75; // Temporadas de eclipse centradas em Março e Setembro
export const DEFAULT_NODE_LINE_ANGLE = DEFAULT_NODE_LINE_DEG * DEG_TO_RAD;

const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/**
 * Converte o ângulo da órbita terrestre (0..360°) em data do calendário (1 Jan até 31 Dez).
 */
export function formatYearDate(earthOrbitRad) {
  const deg = normalizeDegrees(earthOrbitRad * RAD_TO_DEG);
  let dayOfYear = Math.min(365, Math.max(1, Math.floor((deg / 360) * 365) + 1));
  let monthIdx = 0;

  while (monthIdx < 11 && dayOfYear > DAYS_IN_MONTH[monthIdx]) {
    dayOfYear -= DAYS_IN_MONTH[monthIdx];
    monthIdx += 1;
  }

  return {
    day: dayOfYear,
    month: MONTH_LABELS_PT[monthIdx],
    label: `${dayOfYear === 1 ? '1º' : dayOfYear} ${MONTH_LABELS_PT[monthIdx]}`,
    degrees: Math.round(deg),
  };
}
