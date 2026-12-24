/**
 * Cálculos astronômicos didáticos para Solstícios, Equinócios e Estações do Ano.
 *
 * - Ano de 365 dias (1 Jan = dia 0 ... 31 Dez = dia 364)
 * - 4 marcos astronômicos exatos:
 *   - 20 Mar (dia 78)  -> longitude eclíptica 0°   (Equinócio de Março)
 *   - 21 Jun (dia 171) -> longitude eclíptica 90°  (Solstício de Junho)
 *   - 22 Set (dia 264) -> longitude eclíptica 180° (Equinócio de Setembro)
 *   - 21 Dez (dia 354) -> longitude eclíptica 270° (Solstício de Dezembro)
 * - Inclinação real do eixo terrestre: 23,5° (ajustável de 0° a 45°)
 */

export const DEG_TO_RAD = Math.PI / 180;
export const RAD_TO_DEG = 180 / Math.PI;
export const TWO_PI = Math.PI * 2;

export const DAYS_PER_YEAR = 365;
export const DEFAULT_AXIAL_TILT_DEG = 23.5;
export const DEFAULT_LATITUDE_DEG = -13; // Salvador (13° S · ponto médio entre Equador e Trópico de Capricórnio)
export const ZENITH_EPS_DEG = 0.5;

// Dias do ano (base 0: 0 = 1 Jan) para os 4 marcos sazonais
export const DAY_MARCH_EQUINOX = 78; // 20 Mar
export const DAY_JUNE_SOLSTICE = 171; // 21 Jun
export const DAY_SEPT_EQUINOX = 264; // 22 Set
export const DAY_DEC_SOLSTICE = 354; // 21 Dez

export const SEASON_MARKERS = [
  { id: 'mar', day: DAY_MARCH_EQUINOX, short: '20 Mar', name: 'Equinócio de Março', lambdaDeg: 0, color: '#3dd6a3' },
  { id: 'jun', day: DAY_JUNE_SOLSTICE, short: '21 Jun', name: 'Solstício de Junho', lambdaDeg: 90, color: '#5ca9ff' },
  { id: 'set', day: DAY_SEPT_EQUINOX, short: '22 Set', name: 'Equinócio de Setembro', lambdaDeg: 180, color: '#a78bfa' },
  { id: 'dez', day: DAY_DEC_SOLSTICE, short: '21 Dez', name: 'Solstício de Dezembro', lambdaDeg: 270, color: '#f2b94b' },
];

export const MONTH_LABELS_PT = [
  'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
  'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez',
];

const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export function normalizeDayOfYear(day) {
  return ((day % DAYS_PER_YEAR) + DAYS_PER_YEAR) % DAYS_PER_YEAR;
}

/**
 * Converte dia do ano (0..364.99) em data de calendário (1 Jan .. 31 Dez).
 */
export function formatCalendarDate(dayOfYear) {
  const norm = normalizeDayOfYear(dayOfYear);
  let remaining = Math.min(365, Math.floor(norm) + 1);
  let monthIdx = 0;

  while (monthIdx < 11 && remaining > DAYS_IN_MONTH[monthIdx]) {
    remaining -= DAYS_IN_MONTH[monthIdx];
    monthIdx += 1;
  }

  return {
    day: remaining,
    month: MONTH_LABELS_PT[monthIdx],
    label: `${remaining === 1 ? '1º' : remaining} ${MONTH_LABELS_PT[monthIdx]}`,
    dayOfYear: norm,
  };
}

/**
 * Mapeia o dia do ano (0..365) para longitude eclíptica (0..2π),
 * garantindo alinhamento exato nos 4 marcos sazonais.
 */
export function dayOfYearToEclipticRad(dayOfYear) {
  const d = normalizeDayOfYear(dayOfYear);
  let deg = 0;

  if (d >= DAY_MARCH_EQUINOX && d < DAY_JUNE_SOLSTICE) {
    deg = ((d - DAY_MARCH_EQUINOX) / (DAY_JUNE_SOLSTICE - DAY_MARCH_EQUINOX)) * 90;
  } else if (d >= DAY_JUNE_SOLSTICE && d < DAY_SEPT_EQUINOX) {
    deg = 90 + ((d - DAY_JUNE_SOLSTICE) / (DAY_SEPT_EQUINOX - DAY_JUNE_SOLSTICE)) * 90;
  } else if (d >= DAY_SEPT_EQUINOX && d < DAY_DEC_SOLSTICE) {
    deg = 180 + ((d - DAY_SEPT_EQUINOX) / (DAY_DEC_SOLSTICE - DAY_SEPT_EQUINOX)) * 90;
  } else {
    const span = DAYS_PER_YEAR - DAY_DEC_SOLSTICE + DAY_MARCH_EQUINOX; // 89 dias
    const offset = d >= DAY_DEC_SOLSTICE ? d - DAY_DEC_SOLSTICE : d + (DAYS_PER_YEAR - DAY_DEC_SOLSTICE);
    deg = 270 + (offset / span) * 90;
  }

  return ((deg % 360) + 360) % 360 * DEG_TO_RAD;
}

/**
 * Inversa de dayOfYearToEclipticRad: converte longitude eclíptica (rad) em dia do ano (0..365).
 */
export function eclipticRadToDayOfYear(eclipticRad) {
  const deg = (((eclipticRad * RAD_TO_DEG) % 360) + 360) % 360;
  let day = 0;

  if (deg < 90) {
    day = DAY_MARCH_EQUINOX + (deg / 90) * (DAY_JUNE_SOLSTICE - DAY_MARCH_EQUINOX);
  } else if (deg < 180) {
    day = DAY_JUNE_SOLSTICE + ((deg - 90) / 90) * (DAY_SEPT_EQUINOX - DAY_JUNE_SOLSTICE);
  } else if (deg < 270) {
    day = DAY_SEPT_EQUINOX + ((deg - 180) / 90) * (DAY_DEC_SOLSTICE - DAY_SEPT_EQUINOX);
  } else {
    const span = DAYS_PER_YEAR - DAY_DEC_SOLSTICE + DAY_MARCH_EQUINOX; // 89 dias
    day = DAY_DEC_SOLSTICE + ((deg - 270) / 90) * span;
  }

  return normalizeDayOfYear(day);
}

/**
 * Determina o lado do Sol ao meio-dia (Norte, Sul, a pino ou neutro na noite polar)
 * pela comparação entre a latitude do observador e a declinação solar.
 */
export function computeNoonSunDirection({
  latitudeDeg,
  declinationDeg,
  polarState = 'normal',
  noonElevationSignedDeg = 90 - Math.abs(latitudeDeg - declinationDeg),
}) {
  if (polarState === 'polar-night' || noonElevationSignedDeg <= 0.05) {
    return {
      direction: 'none',
      shortLabel: noonElevationSignedDeg < -0.05 ? 'Noite polar' : 'No horizonte',
      ariaPhrase:
        noonElevationSignedDeg < -0.05
          ? 'abaixo do horizonte (noite polar)'
          : 'no horizonte ao meio-dia',
    };
  }

  const diff = declinationDeg - latitudeDeg;
  if (Math.abs(diff) <= ZENITH_EPS_DEG) {
    return {
      direction: 'zenith',
      shortLabel: 'Sol a pino',
      ariaPhrase: 'com o Sol a pino',
    };
  }
  if (diff > 0) {
    return {
      direction: 'north',
      shortLabel: 'Sol ao norte',
      ariaPhrase: 'com o Sol ao norte',
    };
  }
  return {
    direction: 'south',
    shortLabel: 'Sol ao sul',
    ariaPhrase: 'com o Sol ao sul',
  };
}

/**
 * Calcula as datas aproximadas de Sol a pino (90°) para uma latitude e inclinação axial.
 */
export function computeZenithDates({ latitudeDeg, axialTiltDeg }) {
  if (axialTiltDeg < 0.5) {
    if (Math.abs(latitudeDeg) <= ZENITH_EPS_DEG) {
      return { status: 'always', days: [], labels: [], text: 'O ano todo' };
    }
    return { status: 'never', days: [], labels: [], text: 'Não ocorre' };
  }

  const absLat = Math.abs(latitudeDeg);
  if (absLat > axialTiltDeg + 0.05) {
    return { status: 'never', days: [], labels: [], text: 'Não ocorre' };
  }

  if (Math.abs(absLat - axialTiltDeg) <= 0.05) {
    const day = latitudeDeg >= 0 ? DAY_JUNE_SOLSTICE : DAY_DEC_SOLSTICE;
    const label = formatCalendarDate(day).label;
    return { status: 'once', days: [day], labels: [label], text: `~${label}` };
  }

  const ratio = Math.sin(latitudeDeg * DEG_TO_RAD) / Math.sin(axialTiltDeg * DEG_TO_RAD);
  const clamped = Math.max(-1, Math.min(1, ratio));
  const alpha = Math.asin(clamped);
  const lambda1 = alpha >= 0 ? alpha : Math.PI - alpha;
  const lambda2 = alpha >= 0 ? Math.PI - alpha : TWO_PI + alpha;

  const rawDays = [
    normalizeDayOfYear(Math.round(eclipticRadToDayOfYear(lambda1))),
    normalizeDayOfYear(Math.round(eclipticRadToDayOfYear(lambda2))),
  ].sort((a, b) => a - b);

  const days = [];
  const labels = [];
  for (const day of rawDays) {
    const label = formatCalendarDate(day).label;
    if (!labels.includes(label)) {
      days.push(day);
      labels.push(label);
    }
  }

  if (days.length === 1) {
    return { status: 'once', days, labels, text: `~${labels[0]}` };
  }

  return {
    status: 'twice',
    days,
    labels,
    text: `~${labels[0]} e ${labels[1]}`,
  };
}

/**
 * Formata horas decimais como "13h 12min" (ou "24h 00min" / "0h 00min").
 */
export function formatHoursMinutes(hours) {
  const clamped = Math.max(0, Math.min(24, hours));
  const totalMinutes = Math.round(clamped * 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${h}h ${String(m).padStart(2, '0')}min`;
}

export function formatLatitudeLabel(latDeg) {
  const rounded = Math.round(latDeg * 10) / 10;
  if (Math.abs(rounded) < 0.05) return '0° (Equador)';
  const abs = Math.abs(rounded);
  const txt = Number.isInteger(abs) ? String(abs) : abs.toFixed(1).replace('.', ',');
  return rounded > 0 ? `${txt}° N` : `${txt}° S`;
}

/**
 * Calcula o estado astronômico e climático completo para a data, latitude e inclinação axial.
 */
export function computeSeasonsState({ dayOfYear, axialTiltDeg, latitudeDeg }) {
  const date = formatCalendarDate(dayOfYear);
  const eclipticRad = dayOfYearToEclipticRad(dayOfYear);
  const eclipticDeg = (eclipticRad * RAD_TO_DEG + 360) % 360;

  const tiltRad = axialTiltDeg * DEG_TO_RAD;
  const sinDec = Math.max(-1, Math.min(1, Math.sin(tiltRad) * Math.sin(eclipticRad)));
  const declinationRad = Math.asin(sinDec);
  const declinationDeg = declinationRad * RAD_TO_DEG;

  // Duração do dia e da noite na latitude selecionada
  const safeLatDeg = Math.max(-89.9, Math.min(89.9, latitudeDeg));
  const latRad = safeLatDeg * DEG_TO_RAD;
  const cosH = -Math.tan(latRad) * Math.tan(declinationRad);

  let daylightHours = 12;
  let polarState = 'normal';
  const POLAR_EPS = 1e-4;
  if (cosH <= -1 + POLAR_EPS) {
    daylightHours = 24;
    polarState = 'midnight-sun';
  } else if (cosH >= 1 - POLAR_EPS) {
    daylightHours = 0;
    polarState = 'polar-night';
  } else {
    const halfDayDeg = Math.acos(cosH) * RAD_TO_DEG;
    daylightHours = (2 * halfDayDeg) / 15;
  }
  const nightHours = 24 - daylightHours;

  // Ângulo máximo dos raios solares ao meio-dia (altura solar, preservando sinal para noite polar)
  const zenithDistanceDeg = Math.abs(latitudeDeg - declinationDeg);
  const noonElevationSignedDeg = 90 - zenithDistanceDeg;
  const noonElevationDeg = Math.max(0, noonElevationSignedDeg);
  const solarIntensityPct = Math.round(Math.sin(noonElevationDeg * DEG_TO_RAD) * 100);
  const noonSun = computeNoonSunDirection({
    latitudeDeg,
    declinationDeg,
    polarState,
    noonElevationSignedDeg,
  });
  const zenithDates = computeZenithDates({ latitudeDeg, axialTiltDeg });

  // Estação nos Hemisférios Sul e Norte
  let southSeason = 'Sem estações';
  let northSeason = 'Sem estações';
  let activeEvent = null;

  if (axialTiltDeg >= 0.5) {
    if (eclipticDeg < 90) {
      southSeason = 'Outono';
      northSeason = 'Primavera';
    } else if (eclipticDeg < 180) {
      southSeason = 'Inverno';
      northSeason = 'Verão';
    } else if (eclipticDeg < 270) {
      southSeason = 'Primavera';
      northSeason = 'Outono';
    } else {
      southSeason = 'Verão';
      northSeason = 'Inverno';
    }

    // Verifica proximidade estrita dos 4 marcos (±1,2° ≈ ±1 dia)
    const distTo = (target) => {
      const diff = Math.abs(eclipticDeg - target);
      return Math.min(diff, 360 - diff);
    };
    if (distTo(0) <= 1.2) activeEvent = { id: 'mar', label: 'Equinócio de Março', kind: 'equinox' };
    else if (distTo(90) <= 1.2) activeEvent = { id: 'jun', label: 'Solstício de Junho', kind: 'solstice' };
    else if (distTo(180) <= 1.2) activeEvent = { id: 'set', label: 'Equinócio de Setembro', kind: 'equinox' };
    else if (distTo(270) <= 1.2) activeEvent = { id: 'dez', label: 'Solstício de Dezembro', kind: 'solstice' };
  }

  // Onde o Sol está incidindo a 90° (a pino)
  const isEarthTilt = Math.abs(axialTiltDeg - DEFAULT_AXIAL_TILT_DEG) <= 1.0;
  let subsolarText = 'Linha do Equador (0°)';
  if (Math.abs(declinationDeg) >= 0.25) {
    const abs = Math.abs(declinationDeg).toFixed(1).replace('.', ',');
    const hemi = declinationDeg > 0 ? 'N' : 'S';
    if (isEarthTilt && Math.abs(Math.abs(declinationDeg) - axialTiltDeg) < 0.35) {
      subsolarText =
        declinationDeg > 0
          ? `Trópico de Câncer (${abs}° N)`
          : `Trópico de Capricórnio (${abs}° S)`;
    } else if (!isEarthTilt && axialTiltDeg > 1.5 && Math.abs(Math.abs(declinationDeg) - axialTiltDeg) < 0.35) {
      subsolarText = `${abs}° ${hemi} (trópico simulado)`;
    } else {
      subsolarText = `${abs}° ${hemi}`;
    }
  }

  return {
    date,
    eclipticRad,
    eclipticDeg,
    declinationDeg,
    subsolarText,
    daylightHours,
    nightHours,
    daylightFormatted: formatHoursMinutes(daylightHours),
    nightFormatted: formatHoursMinutes(nightHours),
    polarState,
    noonElevationDeg,
    noonElevationSignedDeg,
    noonSunDirection: noonSun.direction,
    noonSunDirectionLabel: noonSun.shortLabel,
    noonSunDirectionAria: noonSun.ariaPhrase,
    zenithDates,
    solarIntensityPct,
    southSeason,
    northSeason,
    activeEvent,
  };
}
