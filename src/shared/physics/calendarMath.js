export const DEG_TO_RAD = Math.PI / 180;
export const RAD_TO_DEG = 180 / Math.PI;
export const TWO_PI = Math.PI * 2;

export const MONTH_LABELS_PT = [
  'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
  'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez',
];

export const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/**
 * Converte um dia inteiro do ano (1..365) em dia, mês abreviado e rótulo em português.
 */
export function dayOfYearToCalendarDate(dayInt) {
  let day = Math.min(365, Math.max(1, dayInt));
  let monthIdx = 0;

  while (monthIdx < 11 && day > DAYS_IN_MONTH[monthIdx]) {
    day -= DAYS_IN_MONTH[monthIdx];
    monthIdx += 1;
  }

  return {
    day,
    month: MONTH_LABELS_PT[monthIdx],
    label: `${day === 1 ? '1º' : day} ${MONTH_LABELS_PT[monthIdx]}`,
  };
}
