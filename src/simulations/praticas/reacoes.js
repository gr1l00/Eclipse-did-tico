import { bind, fmt, range, resetButton, select, setSlider } from './ui.js';

const ATOM_MASS = { H: 1.008, O: 15.999, C: 12.011, Fe: 55.845, N: 14.007 };

const ATOM_STYLE = {
  H: { fill: '#e0f2fe', stroke: '#0284c7', text: '#0c4a6e', r: 7 },
  O: { fill: '#f87171', stroke: '#b91c1c', text: '#ffffff', r: 10 },
  C: { fill: '#475569', stroke: '#1e293b', text: '#ffffff', r: 11 },
  Fe: { fill: '#f59e0b', stroke: '#b45309', text: '#ffffff', r: 12 },
  N: { fill: '#818cf8', stroke: '#4338ca', text: '#ffffff', r: 10 },
};

// Geometria compacta de cada molécula para renderização visual em SVG
const MOLECULE_SHAPES = {
  'H₂': { w: 34, h: 24, bonds: [[11, 12, 23, 12]], atoms: [['H', 11, 12], ['H', 23, 12]] },
  'O₂': { w: 42, h: 26, bonds: [[13, 11, 29, 11], [13, 15, 29, 15]], atoms: [['O', 13, 13], ['O', 29, 13]] },
  'N₂': { w: 42, h: 26, bonds: [[13, 10, 29, 10], [13, 13, 29, 13], [13, 16, 29, 16]], atoms: [['N', 13, 13], ['N', 29, 13]] },
  'H₂O': { w: 42, h: 32, bonds: [[21, 13, 11, 23], [21, 13, 31, 23]], atoms: [['H', 11, 23], ['H', 31, 23], ['O', 21, 13]] },
  'Fe': { w: 30, h: 30, bonds: [], atoms: [['Fe', 15, 15]] },
  'Fe₂O₃': {
    w: 62, h: 38,
    bonds: [[14, 19, 31, 11], [14, 19, 31, 27], [48, 19, 31, 11], [48, 19, 31, 27], [14, 19, 48, 19]],
    atoms: [['O', 31, 10], ['O', 31, 28], ['O', 31, 19], ['Fe', 15, 19], ['Fe', 47, 19]],
  },
  'CH₄': {
    w: 44, h: 42,
    bonds: [[22, 21, 22, 8], [22, 21, 22, 34], [22, 21, 9, 21], [22, 21, 35, 21]],
    atoms: [['H', 22, 8], ['H', 22, 34], ['H', 9, 21], ['H', 35, 21], ['C', 22, 21]],
  },
  'CO₂': {
    w: 58, h: 26,
    bonds: [[13, 11, 29, 11], [13, 15, 29, 15], [29, 11, 45, 11], [29, 15, 45, 15]],
    atoms: [['O', 13, 13], ['O', 45, 13], ['C', 29, 13]],
  },
  'NH₃': {
    w: 42, h: 36,
    bonds: [[21, 14, 10, 26], [21, 14, 21, 29], [21, 14, 32, 26]],
    atoms: [['H', 10, 26], ['H', 21, 29], ['H', 32, 26], ['N', 21, 14]],
  },
  'C₆H₁₂O₆': {
    w: 64, h: 44,
    bonds: [[18, 13, 32, 9], [32, 9, 46, 15], [46, 15, 46, 29], [46, 29, 32, 35], [32, 35, 18, 29], [18, 29, 18, 13]],
    atoms: [['C', 18, 13], ['O', 32, 9], ['C', 46, 15], ['C', 46, 29], ['C', 32, 35], ['C', 18, 29]],
  },
};

const REACTIONS = {
  water: {
    name: 'Formação da água (H₂ + O₂ → H₂O)',
    species: [
      ['H₂', { H: 2 }],
      ['O₂', { O: 2 }],
      ['H₂O', { H: 2, O: 1 }],
    ],
    reactants: 2,
  },
  iron: {
    name: 'Óxido de ferro(III) (Fe + O₂ → Fe₂O₃)',
    species: [
      ['Fe', { Fe: 1 }],
      ['O₂', { O: 2 }],
      ['Fe₂O₃', { Fe: 2, O: 3 }],
    ],
    reactants: 2,
  },
  methane: {
    name: 'Combustão do metano (CH₄ + O₂ → CO₂ + H₂O)',
    species: [
      ['CH₄', { C: 1, H: 4 }],
      ['O₂', { O: 2 }],
      ['CO₂', { C: 1, O: 2 }],
      ['H₂O', { H: 2, O: 1 }],
    ],
    reactants: 2,
  },
  ammonia: {
    name: 'Síntese da amônia (N₂ + H₂ → NH₃)',
    species: [
      ['N₂', { N: 2 }],
      ['H₂', { H: 2 }],
      ['NH₃', { N: 1, H: 3 }],
    ],
    reactants: 2,
  },
  photosynthesis: {
    name: 'Fotossíntese (CO₂ + H₂O → C₆H₁₂O₆ + O₂)',
    species: [
      ['CO₂', { C: 1, O: 2 }],
      ['H₂O', { H: 2, O: 1 }],
      ['C₆H₁₂O₆', { C: 6, H: 12, O: 6 }],
      ['O₂', { O: 2 }],
    ],
    reactants: 2,
  },
};

function renderMoleculeSvg(formula) {
  const shape = MOLECULE_SHAPES[formula];
  if (!shape) return `<span class="mol-fallback">${formula}</span>`;
  const bonds = shape.bonds.map(([x1, y1, x2, y2]) =>
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="currentColor" stroke-opacity="0.4" stroke-width="2" stroke-linecap="round"/>`).join('');
  const atoms = shape.atoms.map(([el, cx, cy]) => {
    const st = ATOM_STYLE[el];
    return `<circle cx="${cx}" cy="${cy}" r="${st.r}" fill="${st.fill}" stroke="${st.stroke}" stroke-width="1.3"/>
      <text x="${cx}" y="${cy + 3}" text-anchor="middle" font-size="${st.r > 9 ? 8 : 7}" font-weight="700" fill="${st.text}">${el}</text>`;
  }).join('');
  return `<svg class="mol-svg" viewBox="0 0 ${shape.w} ${shape.h}" width="${shape.w}" height="${shape.h}" aria-hidden="true">${bonds}${atoms}</svg>`;
}

function renderMoleculeGroup(formula, count) {
  const visible = Math.min(count, 6);
  const items = Array.from({ length: visible }, () => renderMoleculeSvg(formula)).join('');
  const extra = count > 6 ? `<span class="mol-overflow">+${count - 6}</span>` : '';
  return `<div class="mol-group" title="${count} × ${formula}">${items}${extra}</div>`;
}

function renderLavoisierScale(leftMass, rightMass, balanced) {
  const maxMass = Math.max(leftMass, rightMass, 1);
  const diffRatio = (rightMass - leftMass) / maxMass;
  // Ângulo suave entre -14° (reagentes mais pesados) e +14° (produtos mais pesados)
  const tiltDeg = Math.max(-14, Math.min(14, diffRatio * 24));
  const statusColor = balanced ? '#16a34a' : '#d97706';

  return `<div class="lavoisier-scale" aria-label="Balança de Lavoisier comparando massa de reagentes e produtos">
    <svg viewBox="0 0 360 118" class="scale-svg" aria-hidden="true">
      <!-- Base e coluna -->
      <path d="M 142 108 L 218 108 L 204 98 L 156 98 Z" fill="currentColor" fill-opacity="0.22" />
      <rect x="176" y="34" width="8" height="64" rx="4" fill="currentColor" fill-opacity="0.26" />
      <!-- Travessão giratório -->
      <g transform="translate(180 38) rotate(${tiltDeg.toFixed(1)})">
        <line x1="-108" y1="0" x2="108" y2="0" stroke="${statusColor}" stroke-width="4" stroke-linecap="round" />
        <!-- Prato esquerdo (Reagentes) -->
        <g transform="translate(-102 0) rotate(${(-tiltDeg).toFixed(1)})">
          <line x1="0" y1="0" x2="-22" y2="34" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.4" />
          <line x1="0" y1="0" x2="22" y2="34" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.4" />
          <path d="M -30 34 Q 0 46 30 34 Z" fill="${statusColor}" fill-opacity="0.24" stroke="${statusColor}" stroke-width="1.6" />
          <text x="0" y="29" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">${fmt(leftMass)} u</text>
          <text x="0" y="56" text-anchor="middle" font-size="9.5" fill="currentColor" fill-opacity="0.7">Reagentes</text>
        </g>
        <!-- Prato direito (Produtos) -->
        <g transform="translate(102 0) rotate(${(-tiltDeg).toFixed(1)})">
          <line x1="0" y1="0" x2="-22" y2="34" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.4" />
          <line x1="0" y1="0" x2="22" y2="34" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.4" />
          <path d="M -30 34 Q 0 46 30 34 Z" fill="${statusColor}" fill-opacity="0.24" stroke="${statusColor}" stroke-width="1.6" />
          <text x="0" y="29" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">${fmt(rightMass)} u</text>
          <text x="0" y="56" text-anchor="middle" font-size="9.5" fill="currentColor" fill-opacity="0.7">Produtos</text>
        </g>
      </g>
      <circle cx="180" cy="38" r="6" fill="${statusColor}" />
    </svg>
    <span class="lab-badge ${balanced ? 'lab-badge--accent' : 'lab-badge--warn'}">
      ${balanced ? 'Massa conservada · Balança nivelada' : 'Balança desequilibrada'}
    </span>
  </div>`;
}

function countAtoms(species, coefficients) {
  const counts = {};
  species.forEach(([, atoms], index) => {
    for (const [element, count] of Object.entries(atoms)) {
      counts[element] = (counts[element] ?? 0) + count * coefficients[index];
    }
  });
  return counts;
}

function approximateMass(counts) {
  return Object.entries(counts).reduce((mass, [element, count]) => mass + ATOM_MASS[element] * count, 0);
}

function gcd(a, b) {
  return b === 0 ? a : gcd(b, a % b);
}

export function reactionsLab({ form, visual, result, example }) {
  form.innerHTML = `${select('reaction', 'Reação química', Object.entries(REACTIONS).map(([id, reaction]) => [id, reaction.name]))}
    <div id="coefficients"></div>${resetButton}`;
  const picker = form.elements.reaction;
  const coefficientBox = form.querySelector('#coefficients');
  let coefficientInputs = [];

  function selectReaction() {
    const reaction = REACTIONS[picker.value];
    coefficientBox.innerHTML = reaction.species.map(([formula], index) =>
      range(`coefficient-${index}`, `Coeficiente de ${formula} (${index < reaction.reactants ? 'reagente' : 'produto'})`, 1, 12, 1)).join('');
    coefficientInputs = [...coefficientBox.querySelectorAll('input')];
  }

  function update(event) {
    if (event?.target === picker || coefficientInputs.length === 0) selectReaction();
    const reaction = REACTIONS[picker.value];
    const coefficients = coefficientInputs.map((input) => {
      setSlider(input);
      return Number(input.value);
    });

    const boundary = reaction.reactants;
    const left = countAtoms(reaction.species.slice(0, boundary), coefficients.slice(0, boundary));
    const right = countAtoms(reaction.species.slice(boundary), coefficients.slice(boundary));
    const elements = [...new Set([...Object.keys(left), ...Object.keys(right)])];
    const unbalanced = elements.filter((element) => (left[element] ?? 0) !== (right[element] ?? 0));
    const isBalanced = unbalanced.length === 0;
    const leftMass = approximateMass(left);
    const rightMass = approximateMass(right);

    const parts = reaction.species.map(([formula], index) =>
      `<span><b>${coefficients[index]}</b> ${formula}</span>`);

    const leftMols = reaction.species.slice(0, boundary)
      .map(([formula], idx) => renderMoleculeGroup(formula, coefficients[idx]))
      .join('<span class="mol-op">+</span>');
    const rightMols = reaction.species.slice(boundary)
      .map(([formula], idx) => renderMoleculeGroup(formula, coefficients[boundary + idx]))
      .join('<span class="mol-op">+</span>');

    visual.innerHTML = `
      <p class="reaction-equation${isBalanced ? ' is-balanced' : ''}">
        ${parts.slice(0, boundary).join(' + ')} <span class="reaction-arrow">→</span> ${parts.slice(boundary).join(' + ')}
      </p>

      <div class="molecule-stage" aria-label="Representação visual das moléculas">
        <div class="mol-side">${leftMols}</div>
        <span class="mol-arrow" aria-hidden="true">→</span>
        <div class="mol-side">${rightMols}</div>
      </div>

      ${renderLavoisierScale(leftMass, rightMass, isBalanced)}

      <table class="lab-table">
        <caption>Contagem de átomos por elemento</caption>
        <thead><tr><th scope="col">Elemento</th><th scope="col">Reagentes</th><th scope="col">Produtos</th><th scope="col">Situação</th></tr></thead>
        <tbody>${elements.map((element) => {
          const equal = !unbalanced.includes(element);
          const st = ATOM_STYLE[element];
          return `<tr>
            <th scope="row"><span class="el-chip" style="background:${st.fill};color:${st.text};border-color:${st.stroke}">${element}</span></th>
            <td>${left[element] ?? 0}</td>
            <td>${right[element] ?? 0}</td>
            <td class="${equal ? 'balanced' : 'unbalanced'}">${equal ? 'Balanceado' : 'Diferente'}</td>
          </tr>`;
        }).join('')}</tbody>
      </table>`;

    if (unbalanced.length) {
      result.textContent = `Ainda não balanceada: iguale a contagem de ${unbalanced.join(', ')}. Ajuste apenas os coeficientes (os índices das fórmulas nunca mudam).`;
    } else {
      const divisor = coefficients.reduce(gcd);
      result.textContent = divisor === 1
        ? `Equação balanceada na menor proporção inteira! A massa total se conserva (${fmt(leftMass)} u → ${fmt(rightMass)} u — Lei de Lavoisier).`
        : `Equação balanceada (${fmt(leftMass)} u → ${fmt(rightMass)} u). Para a menor proporção inteira, divida todos os coeficientes por ${divisor}.`;
    }
  }

  bind(form, update);
  form.onreset = (event) => {
    event.preventDefault();
    selectReaction();
    update();
  };
  example.onclick = () => {
    picker.value = 'iron';
    selectReaction();
    coefficientInputs[0].value = 2;
    update();
  };
  update();
}
