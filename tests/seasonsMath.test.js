import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DAYS_PER_YEAR,
  DAY_DEC_SOLSTICE,
  DAY_JUNE_SOLSTICE,
  DAY_MARCH_EQUINOX,
  DAY_SEPT_EQUINOX,
  DEFAULT_AXIAL_TILT_DEG,
  DEG_TO_RAD,
  RAD_TO_DEG,
  computeSeasonsState,
  dayOfYearToEclipticRad,
  formatCalendarDate,
  formatHoursMinutes,
  formatLatitudeLabel,
  normalizeDayOfYear,
} from '../src/simulations/solsticios/physics/seasonsMath.js';

describe('seasonsMath', () => {
  it('normaliza dias do ano negativos e acima de 365', () => {
    assert.equal(normalizeDayOfYear(0), 0);
    assert.equal(normalizeDayOfYear(-1), DAYS_PER_YEAR - 1);
    assert.equal(normalizeDayOfYear(DAYS_PER_YEAR), 0);
    assert.equal(normalizeDayOfYear(DAYS_PER_YEAR * 2 + 15), 15);
  });

  it('mapeia datas de calendário para os 4 marcos sazonais em ano de 365 dias', () => {
    assert.equal(formatCalendarDate(0).label, '1º Jan');
    assert.equal(formatCalendarDate(31).label, '1º Fev');
    assert.equal(formatCalendarDate(59).label, '1º Mar');
    assert.equal(formatCalendarDate(DAY_MARCH_EQUINOX).label, '20 Mar');
    assert.equal(formatCalendarDate(DAY_JUNE_SOLSTICE).label, '21 Jun');
    assert.equal(formatCalendarDate(DAY_SEPT_EQUINOX).label, '22 Set');
    assert.equal(formatCalendarDate(DAY_DEC_SOLSTICE).label, '21 Dez');
    assert.equal(formatCalendarDate(364).label, '31 Dez');
  });

  it('alinha longitude eclíptica em 0°, 90°, 180° e 270° nos quatro marcos', () => {
    assert.ok(Math.abs(dayOfYearToEclipticRad(DAY_MARCH_EQUINOX) * RAD_TO_DEG - 0) < 1e-9);
    assert.ok(Math.abs(dayOfYearToEclipticRad(DAY_JUNE_SOLSTICE) * RAD_TO_DEG - 90) < 1e-9);
    assert.ok(Math.abs(dayOfYearToEclipticRad(DAY_SEPT_EQUINOX) * RAD_TO_DEG - 180) < 1e-9);
    assert.ok(Math.abs(dayOfYearToEclipticRad(DAY_DEC_SOLSTICE) * RAD_TO_DEG - 270) < 1e-9);
  });

  it('formata duração em horas/minutos e rótulos de latitude', () => {
    assert.equal(formatHoursMinutes(0), '0h 00min');
    assert.equal(formatHoursMinutes(12), '12h 00min');
    assert.equal(formatHoursMinutes(13.5), '13h 30min');
    assert.equal(formatHoursMinutes(24), '24h 00min');
    assert.equal(formatHoursMinutes(30), '24h 00min');
    assert.equal(formatHoursMinutes(-2), '0h 00min');

    assert.equal(formatLatitudeLabel(0), '0° (Equador)');
    assert.equal(formatLatitudeLabel(-23.5), '23,5° S');
    assert.equal(formatLatitudeLabel(66.5), '66,5° N');
    assert.equal(formatLatitudeLabel(-13), '13° S');
  });

  it('produz 12h de dia/noite e declinação 0° nos equinócios', () => {
    for (const [day, expectedId, south, north] of [
      [DAY_MARCH_EQUINOX, 'mar', 'Outono', 'Primavera'],
      [DAY_SEPT_EQUINOX, 'set', 'Primavera', 'Outono'],
    ]) {
      const atEquator = computeSeasonsState({
        dayOfYear: day,
        axialTiltDeg: DEFAULT_AXIAL_TILT_DEG,
        latitudeDeg: 0,
      });
      assert.ok(Math.abs(atEquator.declinationDeg) < 1e-9);
      assert.ok(Math.abs(atEquator.daylightHours - 12) < 1e-9);
      assert.ok(Math.abs(atEquator.nightHours - 12) < 1e-9);
      assert.ok(Math.abs(atEquator.noonElevationDeg - 90) < 1e-9);
      assert.equal(atEquator.solarIntensityPct, 100);
      assert.equal(atEquator.southSeason, south);
      assert.equal(atEquator.northSeason, north);
      assert.equal(atEquator.activeEvent?.id, expectedId);

      // Em latitude 30° S no equinócio, altura solar ao meio-dia = 90° - 30° = 60°
      const at30S = computeSeasonsState({
        dayOfYear: day,
        axialTiltDeg: DEFAULT_AXIAL_TILT_DEG,
        latitudeDeg: -30,
      });
      assert.ok(Math.abs(at30S.daylightHours - 12) < 1e-9);
      assert.ok(Math.abs(at30S.noonElevationDeg - 60) < 1e-9);
      assert.equal(at30S.solarIntensityPct, Math.round(Math.sin(60 * DEG_TO_RAD) * 100));
    }
  });

  it('calcula solstício de dezembro: Sol a pino em Capricórnio, sol da meia-noite no Sul e noite polar no Norte', () => {
    const capricorn = computeSeasonsState({
      dayOfYear: DAY_DEC_SOLSTICE,
      axialTiltDeg: DEFAULT_AXIAL_TILT_DEG,
      latitudeDeg: -23.5,
    });
    assert.ok(Math.abs(capricorn.declinationDeg - -23.5) < 1e-9);
    assert.ok(Math.abs(capricorn.noonElevationDeg - 90) < 1e-9);
    assert.equal(capricorn.solarIntensityPct, 100);
    assert.equal(capricorn.southSeason, 'Verão');
    assert.equal(capricorn.northSeason, 'Inverno');
    assert.equal(capricorn.activeEvent?.id, 'dez');
    assert.match(capricorn.subsolarText, /Capricórnio/);

    // Duração teórica do dia em φ = δ = -23,5°: 2 * arccos(-tan²(23,5°)) / 15°
    const cosH = -(Math.tan(23.5 * DEG_TO_RAD) ** 2);
    const expectedDaylight = (2 * Math.acos(cosH) * RAD_TO_DEG) / 15;
    assert.ok(Math.abs(capricorn.daylightHours - expectedDaylight) < 1e-9);

    // Acima do círculo polar (70° N): noite polar (0h de luz)
    const arctic = computeSeasonsState({
      dayOfYear: DAY_DEC_SOLSTICE,
      axialTiltDeg: DEFAULT_AXIAL_TILT_DEG,
      latitudeDeg: 70,
    });
    assert.equal(arctic.daylightHours, 0);
    assert.equal(arctic.nightHours, 24);
    assert.equal(arctic.polarState, 'polar-night');
    assert.ok(arctic.noonElevationSignedDeg < 0);

    // Abaixo do círculo polar antártico (70° S): sol da meia-noite (24h de luz)
    const antarctic = computeSeasonsState({
      dayOfYear: DAY_DEC_SOLSTICE,
      axialTiltDeg: DEFAULT_AXIAL_TILT_DEG,
      latitudeDeg: -70,
    });
    assert.equal(antarctic.daylightHours, 24);
    assert.equal(antarctic.nightHours, 0);
    assert.equal(antarctic.polarState, 'midnight-sun');
  });

  it('mantém simetria entre hemisférios nos solstícios de junho e dezembro', () => {
    const northInJune = computeSeasonsState({
      dayOfYear: DAY_JUNE_SOLSTICE,
      axialTiltDeg: DEFAULT_AXIAL_TILT_DEG,
      latitudeDeg: 35,
    });
    const southInDec = computeSeasonsState({
      dayOfYear: DAY_DEC_SOLSTICE,
      axialTiltDeg: DEFAULT_AXIAL_TILT_DEG,
      latitudeDeg: -35,
    });

    assert.ok(Math.abs(northInJune.declinationDeg - 23.5) < 1e-9);
    assert.equal(northInJune.northSeason, 'Verão');
    assert.equal(northInJune.southSeason, 'Inverno');
    assert.equal(northInJune.activeEvent?.id, 'jun');
    assert.match(northInJune.subsolarText, /Câncer/);
    assert.ok(Math.abs(northInJune.daylightHours - southInDec.daylightHours) < 1e-9);
    assert.ok(Math.abs(northInJune.noonElevationDeg - southInDec.noonElevationDeg) < 1e-9);
  });

  it('elimina estações e variação de fotoperíodo quando o eixo tem inclinação 0°', () => {
    const state = computeSeasonsState({
      dayOfYear: DAY_DEC_SOLSTICE,
      axialTiltDeg: 0,
      latitudeDeg: -45,
    });
    assert.ok(Math.abs(state.declinationDeg) < 1e-12);
    assert.ok(Math.abs(state.daylightHours - 12) < 1e-9);
    assert.equal(state.southSeason, 'Sem estações');
    assert.equal(state.northSeason, 'Sem estações');
    assert.equal(state.activeEvent, null);
  });
});
