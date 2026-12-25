import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEG_TO_RAD,
  ECLIPSE_LATITUDE_LIMIT_DEG,
  MOON_TO_EARTH_ORBIT_RATIO,
  RAD_TO_DEG,
  REAL_LUNAR_TILT_DEG,
  TWO_PI,
  computeAstronomicalState,
  formatYearDate,
  getFavorableYearBands,
  getFavorableZoneHalfWidthDeg,
  normalizeDegrees,
  normalizeRadians,
} from '../src/simulations/eclipses/physics/orbitalMath.js';

describe('orbitalMath', () => {
  it('normaliza ângulos negativos e maiores que uma volta completa', () => {
    assert.ok(Math.abs(normalizeRadians(-Math.PI / 2) - (3 * Math.PI) / 2) < 1e-12);
    assert.ok(Math.abs(normalizeRadians(3 * Math.PI) - Math.PI) < 1e-12);
    assert.equal(normalizeRadians(TWO_PI), 0);

    assert.equal(normalizeDegrees(-90), 270);
    assert.equal(normalizeDegrees(720), 0);
    assert.equal(normalizeDegrees(450), 90);
  });

  it('mantém razão astronômica entre ano sideral e mês sideral da Lua (~13,37 voltas/ano)', () => {
    assert.ok(Math.abs(MOON_TO_EARTH_ORBIT_RATIO - 13.3693) < 0.001);
    assert.ok(MOON_TO_EARTH_ORBIT_RATIO > 13.3 && MOON_TO_EARTH_ORBIT_RATIO < 13.4);
  });

  it('calcula a meia-largura da janela de eclipses pela geometria esférica', () => {
    // Sem inclinação orbital (0°), toda sizígia ocorre no plano da eclíptica
    assert.equal(getFavorableZoneHalfWidthDeg(0), 90);

    // Na inclinação real (5,14°): arcsin(sin(1,5°) / sin(5,14°)) ≈ 16,99°
    const expectedRealDeg =
      Math.asin(
        Math.sin(ECLIPSE_LATITUDE_LIMIT_DEG * DEG_TO_RAD) /
          Math.sin(REAL_LUNAR_TILT_DEG * DEG_TO_RAD)
      ) * RAD_TO_DEG;
    const realHalfWidth = getFavorableZoneHalfWidthDeg(REAL_LUNAR_TILT_DEG);
    assert.ok(Math.abs(realHalfWidth - expectedRealDeg) < 1e-9);
    assert.ok(realHalfWidth > 16.5 && realHalfWidth < 17.5);

    // Exagero didático (15°) preserva a janela real limitada a 5,14°
    assert.ok(Math.abs(getFavorableZoneHalfWidthDeg(15) - realHalfWidth) < 1e-9);
  });

  it('gera faixas favoráveis de eclipse contínuas em 0° e simétricas a 180° na inclinação real', () => {
    assert.deepEqual(getFavorableYearBands(0, 0), [[0, 360]]);

    const halfWidth = getFavorableZoneHalfWidthDeg(REAL_LUNAR_TILT_DEG);
    const bandsAt90 = getFavorableYearBands(90 * DEG_TO_RAD, REAL_LUNAR_TILT_DEG);
    assert.equal(bandsAt90.length, 2);
    assert.ok(Math.abs(bandsAt90[0][0] - (90 - halfWidth)) < 1e-9);
    assert.ok(Math.abs(bandsAt90[0][1] - (90 + halfWidth)) < 1e-9);
    assert.ok(Math.abs(bandsAt90[1][0] - (270 - halfWidth)) < 1e-9);
    assert.ok(Math.abs(bandsAt90[1][1] - (270 + halfWidth)) < 1e-9);

    // Quando o nó fica em 0°, a faixa cruza 0°/360° e produz três segmentos no intervalo [0, 360]
    const bandsAt0 = getFavorableYearBands(0, REAL_LUNAR_TILT_DEG);
    assert.equal(bandsAt0.length, 3);
    assert.equal(bandsAt0[0][0], 0);
    assert.equal(bandsAt0[2][1], 360);
  });

  it('identifica corretamente Lua Nova com eclipse solar e Lua Cheia com eclipse lunar nos nós', () => {
    const sunPos = { x: 0, y: 0, z: 0 };
    const earthPos = { x: 75, y: 0, z: 0 };

    // Lua exatamente entre a Terra e o Sol, sobre a eclíptica, com linha dos nós alinhada (0 rad)
    const solar = computeAstronomicalState({
      sunPos,
      earthPos,
      moonWorldPos: { x: 55, y: 0, z: 0 },
      nodeLineAngle: 0,
      tiltDegrees: REAL_LUNAR_TILT_DEG,
    });
    assert.equal(solar.phase.id, 'new');
    assert.ok(solar.elongationDeg < 1e-9);
    assert.ok(solar.nodeSunAngleDeg < 1e-9);
    assert.equal(solar.inFavorableZone, true);
    assert.equal(solar.isSolarEclipse, true);
    assert.equal(solar.isLunarEclipse, false);
    assert.ok(Math.abs(solar.solarEclipseIntensity - 1) < 1e-9);
    assert.equal(solar.lunarEclipseIntensity, 0);

    // Lua oposta ao Sol, na sombra da Terra
    const lunar = computeAstronomicalState({
      sunPos,
      earthPos,
      moonWorldPos: { x: 95, y: 0, z: 0 },
      nodeLineAngle: 0,
      tiltDegrees: REAL_LUNAR_TILT_DEG,
    });
    assert.equal(lunar.phase.id, 'full');
    assert.ok(Math.abs(lunar.elongationDeg - 180) < 1e-9);
    assert.equal(lunar.inFavorableZone, true);
    assert.equal(lunar.isLunarEclipse, true);
    assert.equal(lunar.isSolarEclipse, false);
    assert.ok(Math.abs(lunar.lunarEclipseIntensity - 1) < 1e-9);
    assert.equal(lunar.solarEclipseIntensity, 0);
  });

  it('evita falso eclipse quando a linha dos nós está perpendicular ao Sol e a Lua fora da eclíptica', () => {
    const sunPos = { x: 0, y: 0, z: 0 };
    const earthPos = { x: 75, y: 0, z: 0 };
    const yOffset = 20 * Math.sin(REAL_LUNAR_TILT_DEG * DEG_TO_RAD);

    const state = computeAstronomicalState({
      sunPos,
      earthPos,
      moonWorldPos: { x: 95, y: yOffset, z: 0 },
      nodeLineAngle: Math.PI / 2,
      tiltDegrees: REAL_LUNAR_TILT_DEG,
    });
    assert.equal(state.phase.id, 'full');
    assert.ok(Math.abs(state.nodeSunAngleDeg - 90) < 1e-9);
    assert.equal(state.inFavorableZone, false);
    assert.equal(state.isLunarEclipse, false);
    assert.equal(state.isSolarEclipse, false);
    assert.equal(state.lunarEclipseIntensity, 0);
    assert.equal(state.solarEclipseIntensity, 0);

    // Mesmo em Lua Nova fora da janela favorável (inclinação padrão de 5°), intensidade solar é 0
    const offSeasonSolar = computeAstronomicalState({
      sunPos,
      earthPos,
      moonWorldPos: { x: 55, y: 20 * Math.sin(5 * DEG_TO_RAD), z: 0 },
      nodeLineAngle: Math.PI / 2,
      tiltDegrees: 5.0,
    });
    assert.equal(offSeasonSolar.inFavorableZone, false);
    assert.equal(offSeasonSolar.isSolarEclipse, false);
    assert.equal(offSeasonSolar.solarEclipseIntensity, 0);
  });

  it('distingue Quarto Crescente e Quarto Minguante em elongação de 90°', () => {
    const sunPos = { x: 0, y: 0, z: 0 };
    const earthPos = { x: 75, y: 0, z: 0 };

    const firstQuarter = computeAstronomicalState({
      sunPos,
      earthPos,
      moonWorldPos: { x: 75, y: 0, z: 20 },
      nodeLineAngle: 0,
      tiltDegrees: REAL_LUNAR_TILT_DEG,
    });
    assert.equal(firstQuarter.phase.id, 'first-quarter');
    assert.ok(Math.abs(firstQuarter.elongationDeg - 90) < 1e-9);
    assert.equal(firstQuarter.isSolarEclipse, false);
    assert.equal(firstQuarter.isLunarEclipse, false);

    const lastQuarter = computeAstronomicalState({
      sunPos,
      earthPos,
      moonWorldPos: { x: 75, y: 0, z: -20 },
      nodeLineAngle: 0,
      tiltDegrees: REAL_LUNAR_TILT_DEG,
    });
    assert.equal(lastQuarter.phase.id, 'last-quarter');
    assert.ok(Math.abs(lastQuarter.elongationDeg - 90) < 1e-9);
  });

  it('converte ângulo orbital em datas do calendário de 1º Jan a 31 Dez', () => {
    assert.deepEqual(formatYearDate(0), {
      day: 1,
      month: 'Jan',
      label: '1º Jan',
      degrees: 0,
    });

    // Meia volta (180°): floor(0.5 * 365) + 1 = dia 183 do ano = 2 de julho (31+28+31+30+31+30 = 181)
    const midYear = formatYearDate(Math.PI);
    assert.equal(midYear.day, 2);
    assert.equal(midYear.month, 'Jul');
    assert.equal(midYear.degrees, 180);

    // Final do ano
    const endYear = formatYearDate(TWO_PI - 1e-4);
    assert.equal(endYear.day, 31);
    assert.equal(endYear.month, 'Dez');
  });
});
