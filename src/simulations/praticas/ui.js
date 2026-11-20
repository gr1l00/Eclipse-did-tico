const formatter = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });

export const fmt = (value) => formatter.format(value);
export const percent = (value) => `${fmt(value * 100)}%`;
export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function range(name, title, min, max, value, step = 1) {
  return `<div class="lab-field" data-field="${name}">
    <label for="${name}">${title}</label>
    <div class="lab-stepper">
      <button type="button" class="stepper-btn" data-step-target="${name}" data-step-dir="-1" aria-label="Diminuir ${title}">−</button>
      <output for="${name}">${fmt(value)}</output>
      <button type="button" class="stepper-btn" data-step-target="${name}" data-step-dir="1" aria-label="Aumentar ${title}">+</button>
    </div>
    <input type="range" id="${name}" name="${name}" min="${min}" max="${max}" value="${value}" step="${step}">
  </div>`;
}

export function select(name, title, options) {
  return `<div class="lab-field" data-field="${name}"><label for="${name}">${title}</label>
    <select id="${name}" name="${name}">${options.map(([value, text]) =>
      `<option value="${value}">${text}</option>`).join('')}</select></div>`;
}

export function fieldWrap(input) {
  return input.closest('.lab-field');
}

export function setSlider(input, value = Number(input.value)) {
  input.value = value;
  const output = fieldWrap(input)?.querySelector('output');
  if (output) output.value = fmt(Number(input.value));
}

export function bind(form, update) {
  form.oninput = update;
  form.onreset = (event) => {
    event.preventDefault();
    for (const input of form.elements) {
      if (input.type === 'range') input.value = input.defaultValue;
      if (input.tagName === 'SELECT') input.selectedIndex = 0;
    }
    update();
  };
}

export const resetButton = '<button type="reset">Restaurar valores</button>';

const pips = [
  [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8],
];

export function die(face, rolling = false) {
  return `<div class="lab-die${rolling ? ' is-rolling' : ''}" role="img" aria-label="Face ${face} do dado">${Array.from({ length: 9 },
    (_, position) => `<span ${pips[face - 1].includes(position) ? 'class="pip"' : ''}></span>`).join('')}</div>`;
}
