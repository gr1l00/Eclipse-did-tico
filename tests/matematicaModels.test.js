import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { format, labs } from '../src/simulations/matematica/models.js';

describe('matematica/models', () => {
  it('formata números em pt-BR evitando -0 e ruído numérico próximo de zero', () => {
    assert.equal(format(-0), '0');
    assert.equal(format(1e-12), '0');
    assert.equal(format(-1e-12), '0');
    assert.equal(format(1.5), '1,5');
    assert.equal(format(-2.25), '-2,25');
  });

  describe('funcoes-e-graficos', () => {
    const build = labs['funcoes-e-graficos'].model;

    it('avalia função afim f(x) = 2x - 6 com raiz exata em x = 3 e intercepto (0, -6)', () => {
      const m = build({ type: 'linear', a: 1, b: 2, c: -6, sample: 4 });
      const fn = m.curves[0].evaluate;
      assert.equal(fn(0), -6);
      assert.equal(fn(3), 0);
      assert.equal(fn(4), 2);

      const rootPt = m.points.find((p) => p.role === 'root');
      const interceptPt = m.points.find((p) => p.role === 'intercept');
      assert.equal(rootPt?.x, 3);
      assert.equal(rootPt?.y, 0);
      assert.equal(interceptPt?.x, 0);
      assert.equal(interceptPt?.y, -6);
      assert.match(m.observations, /crescente/);
    });

    it('trata função constante (inclinação 0) sem raiz quando c ≠ 0', () => {
      const m = build({ type: 'linear', a: 0, b: 0, c: 5, sample: -2 });
      assert.equal(m.curves[0].evaluate(-2), 5);
      assert.equal(m.points.filter((p) => p.role === 'root').length, 0);
      assert.match(m.observations, /Sem raízes/);
    });

    it('calcula vértice e raízes reais de quadrática com Δ > 0, Δ = 0 e Δ < 0', () => {
      // f(x) = x² - 5x + 6 = (x - 2)(x - 3): vértice (2,5; -0,25), raízes 2 e 3
      const twoRoots = build({ type: 'quadratic', a: 1, b: -5, c: 6, sample: 0 });
      assert.equal(twoRoots.curves[0].evaluate(2), 0);
      assert.equal(twoRoots.curves[0].evaluate(3), 0);
      const v1 = twoRoots.points.find((p) => p.role === 'vertex');
      assert.equal(v1?.x, 2.5);
      assert.equal(v1?.y, -0.25);
      assert.deepEqual(
        twoRoots.points.filter((p) => p.role === 'root').map((p) => p.x),
        [2, 3]
      );

      // f(x) = x² - 2x + 1 = (x - 1)²: raiz dupla x = 1, vértice (1, 0)
      const doubleRoot = build({ type: 'quadratic', a: 1, b: -2, c: 1, sample: 1 });
      const v2 = doubleRoot.points.find((p) => p.role === 'vertex');
      assert.equal(v2?.x, 1);
      assert.ok(v2 && Math.abs(v2.y) < 1e-12);
      assert.deepEqual(
        doubleRoot.points.filter((p) => p.role === 'root').map((p) => p.x),
        [1]
      );
      assert.match(doubleRoot.observations, /Δ = 0/);

      // f(x) = x² + 1: vértice (0, 1), sem raízes reais (Δ = -4)
      const noRoots = build({ type: 'quadratic', a: 1, b: 0, c: 1, sample: 2 });
      const v3 = noRoots.points.find((p) => p.role === 'vertex');
      assert.ok(v3 && Math.abs(v3.x) < 1e-12);
      assert.equal(v3?.y, 1);
      assert.equal(noRoots.points.filter((p) => p.role === 'root').length, 0);
      assert.match(noRoots.observations, /sem raízes reais/);
    });

    it('degrada quadrática com a = 0 para reta sem produzir NaN/Infinity', () => {
      const m = build({ type: 'quadratic', a: 0, b: 2, c: -4, sample: 1 });
      assert.equal(m.curves[0].evaluate(1), -2);
      assert.equal(m.points.find((p) => p.role === 'root')?.x, 2);
      assert.equal(m.points.find((p) => p.role === 'vertex'), undefined);
      assert.match(m.observations, /vira uma reta/);
    });
  });

  describe('polinomios-raizes', () => {
    const build = labs['polinomios-raizes'].model;

    it('avalia polinômio quadrático fatorado e expandido p(x) = 2(x - 1)(x + 3) = 2x² + 4x - 6', () => {
      const m = build({ degree: 2, multiplier: 2, r1: 1, r2: -3, r3: 0, sample: 2 });
      const p = m.curves[0].evaluate;
      assert.ok(Math.abs(p(1)) < 1e-12);
      assert.ok(Math.abs(p(-3)) < 1e-12);
      assert.equal(p(0), -6);
      assert.equal(p(2), 10);
      assert.equal(m.expandedHtml, 'Forma expandida: p(x) = 2x<sup>2</sup> + 4x − 6');
    });

    it('agrupa multiplicidades em grau 3 (dupla e tripla) com observações corretas', () => {
      // p(x) = (x - 1)²(x + 2) => p(0) = 2, p(1) = 0, p(-2) = 0
      const dbl = build({ degree: 3, multiplier: 1, r1: 1, r2: 1, r3: -2, sample: 0 });
      assert.equal(dbl.curves[0].evaluate(0), 2);
      assert.equal(dbl.curves[0].evaluate(1), 0);
      assert.equal(dbl.curves[0].evaluate(-2), 0);
      const roots = dbl.points.filter((pt) => pt.role === 'root');
      assert.deepEqual(
        roots.map((pt) => pt.x),
        [-2, 1]
      );
      assert.match(dbl.observations, /multiplicidade 2.*toca o eixo x e retorna/);
      assert.equal(dbl.equationText, 'p(x) = (x + 2) · (x − 1)²');

      // p(x) = (x - 2)³ => p(0) = -8
      const triple = build({ degree: 3, multiplier: 1, r1: 2, r2: 2, r3: 2, sample: 0 });
      assert.equal(triple.curves[0].evaluate(0), -8);
      assert.equal(triple.points.filter((pt) => pt.role === 'root').length, 1);
      assert.match(triple.observations, /multiplicidade 3.*quase na horizontal/);
      assert.equal(triple.equationText, 'p(x) = (x − 2)³');
    });
  });

  describe('exponenciais-logaritmos', () => {
    const build = labs['exponenciais-logaritmos'].model;

    it('mantém relação inversa exata entre a^x e log_a(x) para base > 1 e 0 < base < 1', () => {
      const m2 = build({ base: 2, sample: 3 });
      const [exp2, log2] = m2.curves;
      assert.equal(exp2.evaluate(3), 8);
      assert.ok(Math.abs(log2.evaluate(8) - 3) < 1e-12);
      assert.equal(m2.points.find((p) => p.role === 'probe')?.x, 3);
      assert.equal(m2.points.find((p) => p.role === 'probe')?.y, 8);
      assert.equal(m2.points.find((p) => p.role === 'mirror')?.x, 8);
      assert.equal(m2.points.find((p) => p.role === 'mirror')?.y, 3);
      assert.match(m2.observations, /crescentes/);
      assert.equal(m2.equationText, 'f(x) = 2ˣ e g(x) = log na base 2 de x');

      const mHalf = build({ base: 0.5, sample: -2 });
      const [expHalf, logHalf] = mHalf.curves;
      assert.equal(expHalf.evaluate(-2), 4);
      assert.ok(Math.abs(logHalf.evaluate(4) - -2) < 1e-12);
      assert.match(mHalf.observations, /decrescentes/);
    });
  });
});
