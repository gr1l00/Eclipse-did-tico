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
  computeNoonSunDirection,
  computeSeasonsState,
  computeZenithDates,
  dayOfYearToEclipticRad,
  eclipticRadToDayOfYear,
  formatCalendarDate,
  formatHoursMinutes,
  formatLatitudeLabel,
  normalizeDayOfYear,
} from '../src/simulations/solsticios/physics/seasonsMath.js';
import { renderSunAngleSVG } from '../src/simulations/solsticios/ui/sunAngleSvg.js';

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
    assert.equal(state.noonSunDirection, 'north');
    assert.equal(state.zenithDates.status, 'never');

    const equatorZeroTilt = computeSeasonsState({
      dayOfYear: DAY_DEC_SOLSTICE,
      axialTiltDeg: 0,
      latitudeDeg: 0,
    });
    assert.equal(equatorZeroTilt.noonSunDirection, 'zenith');
    assert.equal(equatorZeroTilt.zenithDates.status, 'always');
  });

  it('inverte longitude eclíptica para dia do ano em todos os quadrantes', () => {
    for (const day of [0, 44, DAY_MARCH_EQUINOX, 120, DAY_JUNE_SOLSTICE, 220, DAY_SEPT_EQUINOX, 310, DAY_DEC_SOLSTICE, 364]) {
      const roundTrip = eclipticRadToDayOfYear(dayOfYearToEclipticRad(day));
      assert.ok(Math.abs(roundTrip - day) < 1e-9, `esperava ${day}, obteve ${roundTrip}`);
    }
  });

  it('calcula o lado N/S do Sol ao meio-dia com casos neutros a pino e na noite polar', () => {
    // Bariloche (41° S): Sol sempre ao norte o ano todo com inclinação de 23,5°
    for (let day = 0; day < DAYS_PER_YEAR; day += 15) {
      const bariloche = computeSeasonsState({
        dayOfYear: day,
        axialTiltDeg: DEFAULT_AXIAL_TILT_DEG,
        latitudeDeg: -41,
      });
      assert.equal(bariloche.noonSunDirection, 'north');
      assert.equal(bariloche.noonSunDirectionLabel, 'Sol ao norte');
    }

    // Nova York (41° N): Sol sempre ao sul o ano todo com inclinação de 23,5°
    for (let day = 0; day < DAYS_PER_YEAR; day += 15) {
      const ny = computeSeasonsState({
        dayOfYear: day,
        axialTiltDeg: DEFAULT_AXIAL_TILT_DEG,
        latitudeDeg: 41,
      });
      assert.equal(ny.noonSunDirection, 'south');
      assert.equal(ny.noonSunDirectionLabel, 'Sol ao sul');
    }

    // Salvador (13° S): muda de lado (sul no solstício de dezembro, norte nos equinócios e em junho)
    assert.equal(
      computeSeasonsState({ dayOfYear: DAY_DEC_SOLSTICE, axialTiltDeg: DEFAULT_AXIAL_TILT_DEG, latitudeDeg: -13 }).noonSunDirection,
      'south'
    );
    assert.equal(
      computeSeasonsState({ dayOfYear: DAY_MARCH_EQUINOX, axialTiltDeg: DEFAULT_AXIAL_TILT_DEG, latitudeDeg: -13 }).noonSunDirection,
      'north'
    );
    assert.equal(
      computeSeasonsState({ dayOfYear: DAY_JUNE_SOLSTICE, axialTiltDeg: DEFAULT_AXIAL_TILT_DEG, latitudeDeg: -13 }).noonSunDirection,
      'north'
    );
    assert.equal(
      computeSeasonsState({ dayOfYear: DAY_SEPT_EQUINOX, axialTiltDeg: DEFAULT_AXIAL_TILT_DEG, latitudeDeg: -13 }).noonSunDirection,
      'north'
    );

    // Bangkok (13,5° N): muda de lado (norte em junho, sul em dezembro e equinócios)
    assert.equal(
      computeSeasonsState({ dayOfYear: DAY_JUNE_SOLSTICE, axialTiltDeg: DEFAULT_AXIAL_TILT_DEG, latitudeDeg: 13.5 }).noonSunDirection,
      'north'
    );
    assert.equal(
      computeSeasonsState({ dayOfYear: DAY_DEC_SOLSTICE, axialTiltDeg: DEFAULT_AXIAL_TILT_DEG, latitudeDeg: 13.5 }).noonSunDirection,
      'south'
    );
    assert.equal(
      computeSeasonsState({ dayOfYear: DAY_MARCH_EQUINOX, axialTiltDeg: DEFAULT_AXIAL_TILT_DEG, latitudeDeg: 13.5 }).noonSunDirection,
      'south'
    );

    // Caso neutro a pino: Equador no equinócio e Trópicos nos solstícios
    assert.equal(
      computeSeasonsState({ dayOfYear: DAY_MARCH_EQUINOX, axialTiltDeg: DEFAULT_AXIAL_TILT_DEG, latitudeDeg: 0 }).noonSunDirection,
      'zenith'
    );
    assert.equal(
      computeSeasonsState({ dayOfYear: DAY_DEC_SOLSTICE, axialTiltDeg: DEFAULT_AXIAL_TILT_DEG, latitudeDeg: -23.5 }).noonSunDirection,
      'zenith'
    );
    assert.equal(
      computeSeasonsState({ dayOfYear: DAY_JUNE_SOLSTICE, axialTiltDeg: DEFAULT_AXIAL_TILT_DEG, latitudeDeg: 23.5 }).noonSunDirection,
      'zenith'
    );

    // Caso neutro na noite polar e no horizonte (0°)
    const arcticNight = computeSeasonsState({
      dayOfYear: DAY_DEC_SOLSTICE,
      axialTiltDeg: DEFAULT_AXIAL_TILT_DEG,
      latitudeDeg: 70,
    });
    assert.equal(arcticNight.noonSunDirection, 'none');

    const arcticTangent = computeSeasonsState({
      dayOfYear: DAY_DEC_SOLSTICE,
      axialTiltDeg: DEFAULT_AXIAL_TILT_DEG,
      latitudeDeg: 66.5,
    });
    assert.equal(arcticTangent.noonSunDirection, 'none');

    // Sol da meia-noite ainda culmina ao norte (Antártida em dez) ou ao sul (Ártico em jun) ao meio-dia
    assert.equal(
      computeSeasonsState({ dayOfYear: DAY_DEC_SOLSTICE, axialTiltDeg: DEFAULT_AXIAL_TILT_DEG, latitudeDeg: -70 }).noonSunDirection,
      'north'
    );
    assert.equal(
      computeSeasonsState({ dayOfYear: DAY_JUNE_SOLSTICE, axialTiltDeg: DEFAULT_AXIAL_TILT_DEG, latitudeDeg: 70 }).noonSunDirection,
      'south'
    );

    // Verifica limite de tolerância de zênite direto em computeNoonSunDirection
    assert.equal(computeNoonSunDirection({ latitudeDeg: -13, declinationDeg: -13.3 }).direction, 'zenith');
    assert.equal(computeNoonSunDirection({ latitudeDeg: -13, declinationDeg: -14 }).direction, 'south');
    assert.equal(computeNoonSunDirection({ latitudeDeg: -13, declinationDeg: -12 }).direction, 'north');
  });

  it('calcula datas aproximadas de Sol a pino apenas entre os trópicos', () => {
    const equator = computeZenithDates({ latitudeDeg: 0, axialTiltDeg: DEFAULT_AXIAL_TILT_DEG });
    assert.equal(equator.status, 'twice');
    assert.deepEqual(equator.labels, ['20 Mar', '22 Set']);

    const salvador = computeZenithDates({ latitudeDeg: -13, axialTiltDeg: DEFAULT_AXIAL_TILT_DEG });
    assert.equal(salvador.status, 'twice');
    assert.equal(salvador.days.length, 2);
    assert.match(salvador.labels[0], /Fev/);
    assert.match(salvador.labels[1], /Out/);
    for (const day of salvador.days) {
      const st = computeSeasonsState({ dayOfYear: day, axialTiltDeg: DEFAULT_AXIAL_TILT_DEG, latitudeDeg: -13 });
      assert.equal(st.noonSunDirection, 'zenith');
      assert.ok(st.noonElevationDeg >= 89.5);
    }

    const bangkok = computeZenithDates({ latitudeDeg: 13.5, axialTiltDeg: DEFAULT_AXIAL_TILT_DEG });
    assert.equal(bangkok.status, 'twice');
    assert.equal(bangkok.days.length, 2);
    assert.match(bangkok.labels[0], /Abr/);
    assert.match(bangkok.labels[1], /Ago/);
    for (const day of bangkok.days) {
      const st = computeSeasonsState({ dayOfYear: day, axialTiltDeg: DEFAULT_AXIAL_TILT_DEG, latitudeDeg: 13.5 });
      assert.equal(st.noonSunDirection, 'zenith');
      assert.ok(st.noonElevationDeg >= 89.5);
    }

    const capricorn = computeZenithDates({ latitudeDeg: -23.5, axialTiltDeg: DEFAULT_AXIAL_TILT_DEG });
    assert.equal(capricorn.status, 'once');
    assert.deepEqual(capricorn.labels, ['21 Dez']);

    const cancer = computeZenithDates({ latitudeDeg: 23.5, axialTiltDeg: DEFAULT_AXIAL_TILT_DEG });
    assert.equal(cancer.status, 'once');
    assert.deepEqual(cancer.labels, ['21 Jun']);

    // Fora dos trópicos: Bariloche e Nova York não têm Sol a pino com eixo em 23,5°
    assert.equal(computeZenithDates({ latitudeDeg: -41, axialTiltDeg: DEFAULT_AXIAL_TILT_DEG }).status, 'never');
    assert.equal(computeZenithDates({ latitudeDeg: 41, axialTiltDeg: DEFAULT_AXIAL_TILT_DEG }).status, 'never');

    // Com eixo extremo de 45°, Bariloche passa a ficar entre os trópicos simulados
    const bariloche45 = computeZenithDates({ latitudeDeg: -41, axialTiltDeg: 45 });
    assert.equal(bariloche45.status, 'twice');
    for (const day of bariloche45.days) {
      const st = computeSeasonsState({ dayOfYear: day, axialTiltDeg: 45, latitudeDeg: -41 });
      assert.equal(st.noonSunDirection, 'zenith');
    }
  });

  it('renderiza direção N/S, a pino e noite polar no texto e no aria-label do SVG', () => {
    const slot = { innerHTML: '' };

    renderSunAngleSVG(
      slot,
      computeSeasonsState({ dayOfYear: DAY_DEC_SOLSTICE, axialTiltDeg: DEFAULT_AXIAL_TILT_DEG, latitudeDeg: -41 })
    );
    assert.match(slot.innerHTML, /Sol ao norte/);
    assert.match(slot.innerHTML, /aria-label="Raios solares ao meio-dia a 73°, com o Sol ao norte"/);

    renderSunAngleSVG(
      slot,
      computeSeasonsState({ dayOfYear: DAY_DEC_SOLSTICE, axialTiltDeg: DEFAULT_AXIAL_TILT_DEG, latitudeDeg: -13 })
    );
    assert.match(slot.innerHTML, /Sol ao sul/);
    assert.match(slot.innerHTML, /aria-label="Raios solares ao meio-dia a 80°, com o Sol ao sul"/);

    renderSunAngleSVG(
      slot,
      computeSeasonsState({ dayOfYear: DAY_MARCH_EQUINOX, axialTiltDeg: DEFAULT_AXIAL_TILT_DEG, latitudeDeg: 0 })
    );
    assert.match(slot.innerHTML, /Sol a pino/);
    assert.match(slot.innerHTML, /aria-label="Raios solares ao meio-dia a 90°, com o Sol a pino"/);

    renderSunAngleSVG(
      slot,
      computeSeasonsState({ dayOfYear: DAY_DEC_SOLSTICE, axialTiltDeg: DEFAULT_AXIAL_TILT_DEG, latitudeDeg: 70 })
    );
    assert.match(slot.innerHTML, /Noite polar/);
    assert.doesNotMatch(slot.innerHTML, /Sol ao norte|Sol ao sul|Sol a pino/);
  });
});
