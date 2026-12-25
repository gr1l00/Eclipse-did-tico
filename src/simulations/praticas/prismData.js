export const PRISM_SPECTRUM = [
  { name: 'Vermelho', color: '#ef4444', hex: 0xef4444, offset: -1.0 },
  { name: 'Laranja', color: '#f97316', hex: 0xf97316, offset: -0.66 },
  { name: 'Amarelo', color: '#facc15', hex: 0xfacc15, offset: -0.33 },
  { name: 'Verde', color: '#22c55e', hex: 0x22c55e, offset: 0.0 },
  { name: 'Ciano', color: '#06b6d4', hex: 0x06b6d4, offset: 0.34 },
  { name: 'Azul', color: '#3b82f6', hex: 0x3b82f6, offset: 0.68 },
  { name: 'Violeta', color: '#9333ea', hex: 0x9333ea, offset: 1.0 },
];

export const PRISM_MATERIALS = {
  crown: {
    label: 'Vidro comum (n ≈ 1,52)',
    n: 1.52,
    baseDev: 0.42,
    spread: 0.14,
    fill: 'rgba(219, 234, 254, 0.18)',
    edge: '#93c5fd',
    glassHex: 0xdbeafe,
    edgeHex: 0x93c5fd,
  },
  flint: {
    label: 'Cristal flint (n ≈ 1,66)',
    n: 1.66,
    baseDev: 0.52,
    spread: 0.23,
    fill: 'rgba(224, 231, 255, 0.2)',
    edge: '#a5b4fc',
    glassHex: 0xe0e7ff,
    edgeHex: 0xa5b4fc,
  },
  diamond: {
    label: 'Diamante (n ≈ 2,42)',
    n: 2.42,
    baseDev: 0.68,
    spread: 0.36,
    fill: 'rgba(240, 249, 255, 0.24)',
    edge: '#e0f2fe',
    glassHex: 0xf0f9ff,
    edgeHex: 0xe0f2fe,
  },
};
