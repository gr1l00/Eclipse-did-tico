import { SIMULATIONS } from '../../shared/data/catalog.js';
import { initPwa } from '../../shared/pwa/registerPwa.js';
import { createSafeResizeObserver } from '../../shared/ui/canvasDpr.js';
import { setMathText } from '../../shared/ui/mathText.js';
import { onPerfChange } from '../../shared/ui/performanceTier.js';
import { initLabShell, setLabBackTarget, onThemeChange } from '../../shared/ui/theme.js';
import { clientToMathX, drawGraph } from './graph.js';
import { format, labs, number } from './models.js';

const hasOwn = Object.prototype.hasOwnProperty;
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
  const id = hasOwn.call(labs, hash) ? hash : defaultLab;
  const lab = labs[id];
  const simulation = SIMULATIONS.find((item) => item.id === id);
  let reference;
  let referenceSeq = 0;
  let lastEquationHtml = null;
  let lastExpandedHtml = null;
  let lastObservationsText = null;
  compareButton.hidden = !lab.compare;

  document.title = `${simulation.title} — Prisma`;
  document.getElementById('lab-subject').textContent = `${simulation.discipline} · ${simulation.grade}`;
  document.getElementById('lab-title').textContent = simulation.title;
  setMathText(document.getElementById('lab-description'), simulation.subtitle);
  setLabBackTarget(id);

  function update(eventOrOpts) {
    const onlySample =
      eventOrOpts === 'sample-only' ||
      (eventOrOpts && eventOrOpts.target && eventOrOpts.target.id === 'sample');

    const raw = Object.fromEntries(fields.map(({ control }) => [control.id, control.value]));
    const values = Object.fromEntries(fields.map(({ control, definition }) => [
      control.id,
      typeof definition.initial === 'number' ? Number(control.value) : control.value,
    ]));

    for (const { field, control, output, definition, setLabel } of fields) {
      if (!onlySample) {
        if (definition.visibleWhen) {
          const [parameter, value] = definition.visibleWhen;
          field.hidden = raw[parameter] !== value;
        }
        if (definition.labelBy) {
          // Rótulo que muda com outro controle (ex.: f(x) = ax + b na afim, ax² + bx + c na quadrática).
          const [parameter, labels] = definition.labelBy;
          setLabel(labels[raw[parameter]] ?? definition.label);
        }
      }
      if (output && (!onlySample || control.id === 'sample')) {
        output.value = number.format(Number(control.value));
      }
    }

    currentModel = lab.model(values);

    const staticParts = [id, String(reference ? referenceSeq : 0)];
    for (const { control } of fields) {
      if (control.id !== 'sample') staticParts.push(`${control.id}=${control.value}`);
    }
    currentModel.staticKey = staticParts.join('|');

    if (!onlySample || currentModel.equationHtml !== lastEquationHtml) {
      if (currentModel.equationHtml !== lastEquationHtml) {
        lastEquationHtml = currentModel.equationHtml;
        equation.innerHTML = currentModel.equationHtml;
      }
    }

    const nextExpanded = currentModel.expandedHtml || '';
    if (!onlySample || nextExpanded !== lastExpandedHtml) {
      if (nextExpanded !== lastExpandedHtml) {
        lastExpandedHtml = nextExpanded;
        if (nextExpanded) {
          expandedEquation.hidden = false;
          expandedEquation.innerHTML = nextExpanded;
        } else {
          expandedEquation.hidden = true;
          expandedEquation.textContent = '';
        }
      }
    }

    if (currentModel.observations !== lastObservationsText) {
      lastObservationsText = currentModel.observations;
      observations.textContent = currentModel.observations;
    }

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
        update(fieldId === 'sample' ? 'sample-only' : undefined);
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
    referenceSeq += 1;
    for (const { control, definition } of fields) {
      control.value = preset[definition.id] ?? definition.initial;
    }
    update();
  }

  compareButton.onclick = () => {
    referenceSeq += 1;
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

// Interação direta no plano cartesiano (arrastar para mover x) com coalescência via rAF
let dragging = false;
let pendingClientX = null;
let scrubRafId = null;

function applyScrubClientX(clientX) {
  if (!activeSampleControl || !activeUpdate) return;
  const mathX = clientToMathX(graph, clientX);
  if (mathX === null) return;
  const min = Number(activeSampleControl.min);
  const max = Number(activeSampleControl.max);
  const step = Number(activeSampleControl.step) || 0.25;
  const snapped = Math.round(mathX / step) * step;
  const clamped = Math.min(max, Math.max(min, snapped));
  if (Number(activeSampleControl.value) !== clamped) {
    activeSampleControl.value = String(clamped);
    activeUpdate('sample-only');
  }
}

function scheduleScrub(clientX) {
  pendingClientX = clientX;
  if (scrubRafId !== null) return;
  scrubRafId = requestAnimationFrame(() => {
    scrubRafId = null;
    if (pendingClientX !== null) {
      const cx = pendingClientX;
      pendingClientX = null;
      applyScrubClientX(cx);
    }
  });
}

function stopDrag() {
  dragging = false;
  if (scrubRafId !== null) {
    cancelAnimationFrame(scrubRafId);
    scrubRafId = null;
  }
  if (pendingClientX !== null) {
    const cx = pendingClientX;
    pendingClientX = null;
    applyScrubClientX(cx);
  }
}

graph.addEventListener('pointerdown', (event) => {
  dragging = true;
  graph.setPointerCapture(event.pointerId);
  applyScrubClientX(event.clientX);
});
graph.addEventListener('pointermove', (event) => {
  if (dragging) scheduleScrub(event.clientX);
});
graph.addEventListener('pointerup', stopDrag);
graph.addEventListener('pointercancel', stopDrag);

initLabShell();
initPwa();
openLab();
window.addEventListener('hashchange', openLab);
window.addEventListener('pagehide', stopDrag);
window.addEventListener('pageshow', (event) => {
  if (event.persisted && currentModel) {
    drawGraph(graph, currentModel, { forceStatic: true });
  }
});
onThemeChange(() => drawGraph(graph, currentModel, { forceStatic: true }));
onPerfChange(() => drawGraph(graph, currentModel, { forceStatic: true }));
createSafeResizeObserver(graph, () => drawGraph(graph, currentModel, { forceStatic: true }));
