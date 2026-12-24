export const number = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
export const format = (value) => {
  const clean = Math.abs(value) < 1e-9 ? 0 : value;
  return number.format(Object.is(clean, -0) ? 0 : clean);
};

export const blue = '#0067ce';
export const blueDark = '#5aa9ff';
export const purple = '#7c3aed';
export const purpleDark = '#c084fc';
export const emerald = '#15803d';
export const emeraldDark = '#4ade80';

function signedTerm(value, suffix = '', isFirst = false) {
  const clean = Math.abs(value) < 1e-9 ? 0 : value;
  if (clean === 0) return '';
  const abs = Math.abs(clean);
  const coeff = suffix && Math.abs(abs - 1) < 1e-9 ? '' : format(abs);
  if (isFirst) {
    return `${clean < 0 ? '−' : ''}${coeff}${suffix}`;
  }
  return ` ${clean < 0 ? '−' : '+'} ${coeff}${suffix}`;
}

function formatStandardPolynomial(coeffs) {
  // coeffs: [c_n, c_{n-1}, ..., c_0]
  const degree = coeffs.length - 1;
  const parts = [];
  coeffs.forEach((c, index) => {
    const power = degree - index;
    const suffix = power === 0 ? '' : power === 1 ? 'x' : `x<sup>${power}</sup>`;
    const term = signedTerm(c, suffix, parts.length === 0);
    if (term) parts.push(term);
  });
  return parts.length ? parts.join('') : '0';
}

const coefficient = (id, label, initial) => ({ id, label, initial, min: -4, max: 4, step: 0.25 });
const root = (id, label, initial) => ({ id, label, initial, min: -5, max: 5, step: 0.5 });
const probe = (initial = 1, min = -5, max = 5) =>
  ({ id: 'sample', label: 'Ponto de análise (x)', initial, min, max, step: 0.25 });

function functionsModel({ type, a, b, c, sample }) {
  const quadratic = type === 'quadratic' && a !== 0;
  const degenerateQuadratic = type === 'quadratic' && a === 0;
  const leading = quadratic ? a : 0;
  const evaluate = (x) => leading * x * x + b * x + c;
  const value = evaluate(sample);

  let eqHtml;
  let eqText;
  if (quadratic) {
    const expr = formatStandardPolynomial([a, b, c]);
    eqHtml = `<span class="eq-dot eq-dot--blue"></span> f(x) = ${expr}`;
    eqText = `f(x) = ${expr.replace(/<sup>2<\/sup>/g, '²')}`;
  } else {
    const expr = formatStandardPolynomial([b, c]);
    eqHtml = `<span class="eq-dot eq-dot--blue"></span> f(x) = ${expr}`;
    eqText = `f(x) = ${expr}`;
  }

  const points = [
    { x: 0, y: c, role: 'intercept', label: `(0; ${format(c)})` },
    { x: sample, y: value, role: 'probe', label: `P(${format(sample)}; ${format(value)})` },
  ];

  const model = {
    curves: [{ evaluate, role: 'primary' }],
    reading: `Em x = ${format(sample)}: f(${format(sample)}) = ${format(value)}`,
    guides: [
      [sample, 0, sample, value],
      [0, value, sample, value],
    ],
    points,
    equationHtml: eqHtml,
    equationText: eqText,
  };

  if (quadratic) {
    const vx = -b / (2 * a);
    const delta = b * b - 4 * a * c;
    const vy = -delta / (4 * a);
    model.points.push({ x: vx, y: vy, role: 'vertex', label: `V(${format(vx)}; ${format(vy)})` });

    const roots = delta >= -1e-9
      ? [...new Set([
          Math.abs(delta) < 1e-9 ? vx : (-b - Math.sqrt(Math.max(0, delta))) / (2 * a),
          Math.abs(delta) < 1e-9 ? vx : (-b + Math.sqrt(Math.max(0, delta))) / (2 * a),
        ].map((r) => (Math.abs(r) < 1e-9 ? 0 : r)))].sort((x, y) => x - y)
      : [];

    roots.forEach((rx, idx) => {
      model.points.push({
        x: rx,
        y: 0,
        role: 'root',
        label: roots.length === 1 ? `r(${format(rx)})` : `r${idx + 1}(${format(rx)})`,
      });
    });

    const concavity = a > 0 ? 'Concavidade para cima (ponto de mínimo).' : 'Concavidade para baixo (ponto de máximo).';
    const intersection = roots.length === 2
      ? `Δ = ${format(delta)} > 0 → 2 raízes reais: ${roots.map(format).join(' e ')}.`
      : roots.length === 1
        ? `Δ = 0 → 1 raiz real dupla em x = ${format(roots[0])}.`
        : `Δ = ${format(delta)} < 0 → sem raízes reais.`;

    model.observations = `Vértice em (${format(vx)}; ${format(vy)}). ${concavity} ${intersection}`;
  } else {
    const prefix = degenerateQuadratic ? 'Com a = 0, o termo x² zera e a função vira uma reta. ' : '';
    const slopeNote = b > 0 ? 'crescente' : b < 0 ? 'decrescente' : 'constante';
    let intersection;
    if (b !== 0) {
      const rx = -c / b;
      model.points.push({ x: rx, y: 0, role: 'root', label: `r(${format(rx)})` });
      intersection = `Raiz em x = ${format(rx)}.`;
    } else {
      intersection = c === 0 ? 'Todo x é raiz (coincide com o eixo x).' : 'Sem raízes (paralela ao eixo x).';
    }
    // Na afim, f(x) = ax + b: o controle "b" do modelo é o a da escola, e "c" é o b.
    model.observations = b === 0
      ? `${prefix}Função constante (reta horizontal) que corta o eixo y em y = ${format(c)}. ${intersection}`
      : `${prefix}Reta ${slopeNote} com inclinação ${format(b)} que corta o eixo y em y = ${format(c)}. ${intersection}`;
  }

  return model;
}

function polynomialsModel({ degree, multiplier, r1, r2, r3, sample }) {
  const roots = degree === 2 ? [r1, r2] : [r1, r2, r3];
  const evaluate = (x) => roots.reduce((val, r) => val * (x - r), multiplier);
  const value = evaluate(sample);

  const counts = new Map();
  for (const r of roots) {
    const clean = Math.abs(r) < 1e-9 ? 0 : r;
    counts.set(clean, (counts.get(clean) ?? 0) + 1);
  }
  const groups = [...counts.keys()].sort((a, b) => a - b);

  const factorHtml = groups.map((r) => {
    const mult = counts.get(r);
    const base = r === 0 ? 'x' : `(x${signedTerm(-r)})`;
    return mult > 1 ? `${base}<sup>${mult}</sup>` : base;
  }).join(' · ');

  const factorText = groups.map((r) => {
    const mult = counts.get(r);
    const base = r === 0 ? 'x' : `(x${signedTerm(-r)})`;
    const exp = mult === 2 ? '²' : mult === 3 ? '³' : '';
    return exp ? `${base}${exp}` : base;
  }).join(' · ');

  const leadPrefix = multiplier === 1 ? '' : multiplier === -1 ? '−' : `${format(multiplier)} · `;

  // Forma expandida
  let expandedCoeffs;
  if (degree === 2) {
    expandedCoeffs = [
      multiplier,
      -multiplier * (r1 + r2),
      multiplier * r1 * r2,
    ];
  } else {
    expandedCoeffs = [
      multiplier,
      -multiplier * (r1 + r2 + r3),
      multiplier * (r1 * r2 + r1 * r3 + r2 * r3),
      -multiplier * r1 * r2 * r3,
    ];
  }
  const expandedHtml = `Forma expandida: p(x) = ${formatStandardPolynomial(expandedCoeffs)}`;

  const points = [
    ...groups.map((rx) => {
      const m = counts.get(rx);
      return {
        x: rx,
        y: 0,
        role: 'root',
        label: m > 1 ? `x=${format(rx)} (m${m})` : `x=${format(rx)}`,
      };
    }),
    { x: sample, y: value, role: 'probe', label: `P(${format(sample)}; ${format(value)})` },
  ];

  return {
    equationHtml: `<span class="eq-dot eq-dot--blue"></span> p(x) = ${leadPrefix}${factorHtml}`,
    equationText: `p(x) = ${leadPrefix}${factorText}`,
    expandedHtml,
    curves: [{ evaluate, role: 'primary' }],
    reading: `Em x = ${format(sample)}: p(${format(sample)}) = ${format(value)}`,
    guides: [
      [sample, 0, sample, value],
      [0, value, sample, value],
    ],
    points,
    observations: groups.map((x) => {
      const multiplicity = counts.get(x);
      const behavior = multiplicity === 2
        ? 'toca o eixo x e retorna (sem trocar de sinal)'
        : multiplicity === 3
          ? 'cruza o eixo x quase na horizontal (trocando de sinal)'
          : 'cruza o eixo x trocando de sinal';
      return `Em x = ${format(x)} (multiplicidade ${multiplicity}): o gráfico ${behavior}.`;
    }).join(' '),
  };
}

function exponentialsModel({ base, sample }) {
  const value = base ** sample;
  const baseStr = format(base);
  const baseWrap = base < 1 ? `(${baseStr})` : baseStr;
  return {
    equationHtml: `<span class="eq-dot eq-dot--blue"></span> f(x) = ${baseWrap}<sup>x</sup> &nbsp;·&nbsp; <span class="eq-dot eq-dot--purple"></span> g(x) = log<sub>${baseStr}</sub>(x)`,
    equationText: `f(x) = ${baseWrap}ˣ e g(x) = log na base ${baseStr} de x`,
    curves: [
      { evaluate: (x) => base ** x, role: 'primary' },
      { evaluate: (x) => Math.log(x) / Math.log(base), role: 'secondary', positiveX: true, dashed: true },
    ],
    reflect: true,
    guides: [[sample, value, value, sample]],
    points: [
      { x: 0, y: 1, role: 'intercept', label: '(0; 1)' },
      { x: 1, y: 0, role: 'root', label: '(1; 0)' },
      { x: sample, y: value, role: 'probe', label: `P(${format(sample)}; ${format(value)})` },
      { x: value, y: sample, role: 'mirror', label: `P'(${format(value)}; ${format(sample)})` },
    ],
    reading: `Exponencial: P(${format(sample)}; ${format(value)}) ↔ Logaritmo: P'(${format(value)}; ${format(sample)})`,
    observations: `Com base ${baseStr} (${base > 1 ? 'a > 1, crescentes' : '0 < a < 1, decrescentes'}), as curvas são simétricas em relação à reta y = x. A exponencial aproxima-se de y = 0 sem tocá-lo; o logaritmo só existe para x > 0.`,
  };
}

export const labs = {
  'funcoes-e-graficos': {
    controls: [
      { id: 'type', label: 'Tipo de função', options: [['linear', 'Afim (1º grau)'], ['quadratic', 'Quadrática (2º grau)']], initial: 'linear' },
      { ...coefficient('a', 'Coeficiente a (x²)', 1), visibleWhen: ['type', 'quadratic'] },
      {
        ...coefficient('b', 'Coeficiente b (x)', 1),
        labelBy: ['type', { linear: 'Coeficiente a (inclinação)', quadratic: 'Coeficiente b (x)' }],
      },
      {
        ...coefficient('c', 'Termo independente c', 0),
        labelBy: ['type', { linear: 'Coeficiente b (corta o eixo y)', quadratic: 'Termo independente c' }],
      },
      probe(),
    ],
    challenge: 'Guarde a parábola que toca o eixo x. Mude só o termo independente c e compare a posição do vértice e o número de raízes.',
    example: { type: 'quadratic', a: 1, b: -2, c: 1, sample: 1 },
    compare: true,
    model: functionsModel,
  },
  'polinomios-raizes': {
    controls: [
      { id: 'degree', label: 'Grau', options: [[2, 'Grau 2 (quadrático)'], [3, 'Grau 3 (cúbico)']], initial: 3 },
      { id: 'multiplier', label: 'Coeficiente principal', options: [-2, -1, -0.5, 0.5, 1, 2].map((v) => [v, format(v)]), initial: 1 },
      root('r1', 'Raiz r₁', -2),
      root('r2', 'Raiz r₂', 0),
      { ...root('r3', 'Raiz r₃', 2), visibleWhen: ['degree', '3'] },
      probe(),
    ],
    challenge: 'No exemplo, duas raízes já coincidem em x = 1. Leve a terceira ao mesmo ponto e compare o comportamento ao trocar do grau 3 para o grau 2.',
    example: { degree: 3, multiplier: 1, r1: 1, r2: 1, r3: -2, sample: 1 },
    compare: true,
    model: polynomialsModel,
  },
  'exponenciais-logaritmos': {
    controls: [
      { id: 'base', label: 'Base (a)', options: [0.25, 0.5, 2, 3, 4].map((v) => [v, format(v)]), initial: 2 },
      probe(1, -2.5, 3),
    ],
    challenge: 'Compare as coordenadas dos pontos P e P\' no exemplo. Depois, troque a base por 0,5 ou arraste o ponto x no gráfico. As coordenadas continuam invertidas?',
    example: { base: 2, sample: 2 },
    model: exponentialsModel,
  },
};
