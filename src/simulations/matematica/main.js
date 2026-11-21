import { SIMULATIONS } from '../../shared/data/catalog.js';
import { initPwa } from '../../shared/pwa/registerPwa.js';
import { initLabShell, setLabBackTarget, onThemeChange } from '../../shared/ui/theme.js';
import { clientToMathX, drawGraph } from './graph.js';
import { format, labs, number } from './models.js';

const defaultLab = 'funcoes-e-graficos';
const graph = document.getElementById('graph');
const parameters = document.getElementById('parameters');
const equation = document.getElementById('equation');
const expandedEquation = document.getElementById('expanded-equation');
const observations = document.getElementById('observations');
const referenceEquation = document.getElementById('reference-equation');
const probeReading = document.getElementById('probe-reading');
const compareButton = document.getElementById('compare-curve');

let currentModel;
let activeSampleControl = null;
let activeUpdate = null;

function openLab() {
  const hash = window.location.hash.slice(1);
  const id = Object.hasOwn(labs, hash) ? hash : defaultLab;
  const lab = labs[id];
  const simulation = SIMULATIONS.find((item) => item.id === id);
  let reference;
  compareButton.hidden = !lab.compare;

  document.title = `${simulation.title} — Prisma`;
  document.getElementById('lab-subject').textContent = `${simulation.discipline} · ${simulation.grade}`;
  document.getElementById('lab-title').textContent = simulation.title;
  document.getElementById('lab-description').textContent = simulation.subtitle;
  setLabBackTarget(id);

  function update() {
    const raw = Object.fromEntries(fields.map(({ control }) => [control.id, control.value]));
    const values = Object.fromEntries(fields.map(({ control, definition }) => [
      control.id,
      typeof definition.initial === 'number' ? Number(control.value) : control.value,
    ]));

    for (const { field, control, output, definition, setLabel } of fields) {
      if (definition.visibleWhen) {
        const [parameter, value] = definition.visibleWhen;
        field.hidden = raw[parameter] !== value;
      }
      if (definition.labelBy) {
        // Rótulo que muda com outro controle (ex.: f(x) = ax + b na afim, ax² + bx + c na quadrática).
        const [parameter, labels] = definition.labelBy;
        setLabel(labels[raw[parameter]] ?? definition.label);
      }
      if (output) {
        output.value = number.format(Number(control.value));
      }
    }

    currentModel = lab.model(values);
    equation.innerHTML = currentModel.equationHtml;
    if (currentModel.expandedHtml) {
      expandedEquation.hidden = false;
      expandedEquation.innerHTML = currentModel.expandedHtml;
    } else {
      expandedEquation.hidden = true;
      expandedEquation.textContent = '';
    }

    observations.textContent = currentModel.observations;
    probeReading.textContent = currentModel.reading;
    referenceEquation.hidden = !reference;
    compareButton.textContent = reference ? 'Remover curva guardada' : 'Guardar curva';

    if (reference) {
      const refValue = reference.evaluate(values.sample);
      referenceEquation.textContent = `Referência (roxa tracejada): ${reference.equationText} · Em x = ${format(values.sample)}: ${format(refValue)}.`;
      currentModel.curves.unshift(reference);
      currentModel.points.push({
        x: values.sample,
        y: refValue,
        role: 'reference',
        label: `Ref(${format(values.sample)}; ${format(refValue)})`,
      });
    }
    drawGraph(graph, currentModel);
  }

  const fields = lab.controls.map((definition) => {
    const { id: fieldId, label, initial, options, min, max, step } = definition;
    const field = document.createElement('div');
    field.className = 'math-field';

    const caption = document.createElement('label');
    caption.htmlFor = fieldId;
    caption.textContent = label;
    field.append(caption);
    const labelled = [];

    const control = document.createElement(options ? 'select' : 'input');
    control.id = fieldId;

    let output;
    if (options) {
      for (const [value, text] of options) control.add(new Option(text, value));
      control.value = initial;
      control.addEventListener('input', update);
      field.append(control);
    } else {
      control.type = 'range';
      control.min = min;
      control.max = max;
      control.step = step;
      control.value = initial;

      const valueBox = document.createElement('div');
      valueBox.className = 'math-stepper';

      const decBtn = document.createElement('button');
      decBtn.type = 'button';
      decBtn.className = 'stepper-btn';
      decBtn.textContent = '−';
      decBtn.setAttribute('aria-label', `Diminuir ${label}`);
      labelled.push([decBtn, 'Diminuir']);

      output = document.createElement('output');
      output.htmlFor.add(fieldId);

      const incBtn = document.createElement('button');
      incBtn.type = 'button';
      incBtn.className = 'stepper-btn';
      incBtn.textContent = '+';
      incBtn.setAttribute('aria-label', `Aumentar ${label}`);
      labelled.push([incBtn, 'Aumentar']);

      const stepBy = (dir) => {
        const next = Math.min(max, Math.max(min, Number(control.value) + dir * step));
        control.value = String(Math.round(next * 1000) / 1000);
        update();
      };
      decBtn.addEventListener('click', () => stepBy(-1));
      incBtn.addEventListener('click', () => stepBy(1));

      valueBox.append(decBtn, output, incBtn);
      field.append(valueBox);
      control.addEventListener('input', update);
      field.append(control);
    }

    const setLabel = (text) => {
      caption.textContent = text;
      for (const [button, verb] of labelled) button.setAttribute('aria-label', `${verb} ${text}`);
    };

    return { field, control, output, definition, setLabel };
  });

  activeSampleControl = fields.find((f) => f.definition.id === 'sample')?.control ?? null;
  activeUpdate = update;

  parameters.replaceChildren(...fields.map(({ field }) => field));

  function setParameters(preset = {}) {
    reference = undefined;
    for (const { control, definition } of fields) {
      control.value = preset[definition.id] ?? definition.initial;
    }
    update();
  }

  compareButton.onclick = () => {
    reference = reference
      ? undefined
      : {
          evaluate: currentModel.curves[0].evaluate,
          equationText: currentModel.equationText,
          role: 'secondary',
          dashed: true,
        };
    update();
  };
  document.getElementById('reset-parameters').onclick = () => setParameters();
  update();
}

// Interação direta no plano cartesiano (arrastar para mover x)
let dragging = false;

function scrubSampleFromPointer(event) {
  if (!activeSampleControl || !activeUpdate) return;
  const mathX = clientToMathX(graph, event.clientX);
  if (mathX === null) return;
  const min = Number(activeSampleControl.min);
  const max = Number(activeSampleControl.max);
  const step = Number(activeSampleControl.step) || 0.25;
  const snapped = Math.round(mathX / step) * step;
  const clamped = Math.min(max, Math.max(min, snapped));
  if (Number(activeSampleControl.value) !== clamped) {
    activeSampleControl.value = String(clamped);
    activeUpdate();
  }
}

graph.addEventListener('pointerdown', (event) => {
  dragging = true;
  graph.setPointerCapture(event.pointerId);
  scrubSampleFromPointer(event);
});
graph.addEventListener('pointermove', (event) => {
  if (dragging) scrubSampleFromPointer(event);
});
graph.addEventListener('pointerup', () => {
  dragging = false;
});
graph.addEventListener('pointercancel', () => {
  dragging = false;
});

initLabShell();
initPwa();
openLab();
window.addEventListener('hashchange', openLab);
onThemeChange(() => drawGraph(graph, currentModel));
new ResizeObserver(() => drawGraph(graph, currentModel)).observe(graph);
