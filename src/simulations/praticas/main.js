import { SIMULATIONS } from '../../shared/data/catalog.js';
import { initPwa } from '../../shared/pwa/registerPwa.js';
import { initLabShell, setLabBackTarget } from '../../shared/ui/theme.js';
import { atoms } from './atomos.js';
import { bioPractices } from './biologia.js';
import { physicsPractices } from './fisica.js';
import { mathPractices } from './matematica.js';
import { mixtures } from './misturas.js';
import { particles } from './particulas.js';
import { reactionsLab } from './reacoes.js';

const practices = {
  ...mathPractices,
  ...bioPractices,
  ...physicsPractices,
  'misturas-separacao': {
    start: mixtures,
    challenge: 'Separe a mistura de água, sal e areia em duas etapas. Anote o que fica no filtro e o que ainda precisa ser separado.',
  },
  'estados-fisicos-particulas': {
    start: particles,
    challenge: 'Compare água a 99, 100 e 101 °C. O que muda no arranjo das partículas? Depois faça a mesma comparação em torno de 0 °C.',
  },
  'modelos-atomicos': {
    start: atoms,
    challenge: 'O exemplo começa com Na⁺. Adicione um elétron e depois um nêutron. Qual mudança afeta a carga? Qual afeta o número de massa?',
  },
  'conservacao-massas-reacoes': {
    start: reactionsLab,
    challenge: 'Equilibre primeiro o ferro e depois o oxigênio na formação do óxido de ferro(III). Observe a balança de Lavoisier e a tabela de átomos.',
  },
};

const form = document.getElementById('controls');
const visual = document.getElementById('visual');
const result = document.getElementById('result');
const example = document.getElementById('example');
let cleanup;

// Suporte global aos botões − / + dos sliders sem interferir com form.onclick de cada laboratório
form.addEventListener('click', (event) => {
  const btn = event.target.closest('[data-step-target]');
  if (!btn) return;
  const input = document.getElementById(btn.dataset.stepTarget);
  if (!input || input.disabled) return;
  const dir = Number(btn.dataset.stepDir);
  const step = Number(input.step) || 1;
  const min = Number(input.min);
  const max = Number(input.max);
  const next = Math.min(max, Math.max(min, Number(input.value) + dir * step));
  const rounded = Math.round(next * 1000) / 1000;
  if (Number(input.value) !== rounded) {
    input.value = String(rounded);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }
});

function openPractice() {
  cleanup?.();
  form.oninput = null;
  form.onclick = null;
  form.onreset = null;
  visual.onclick = null;
  example.onclick = null;

  const hash = location.hash.slice(1);
  const id = Object.hasOwn(practices, hash) ? hash : 'fracoes-equivalentes';
  const simulation = SIMULATIONS.find((item) => item.id === id);
  const practice = practices[id];

  document.title = `${simulation.title} | Prisma`;
  document.getElementById('lab-subject').textContent = `${simulation.discipline} · ${simulation.grade}`;
  document.getElementById('lab-title').textContent = simulation.title;
  document.getElementById('lab-intro').textContent = simulation.subtitle;
  cleanup = practice.start({ form, visual, result, example });
  setLabBackTarget(id);
  example.onclick = null;
}

form.addEventListener('submit', (event) => event.preventDefault());
window.addEventListener('hashchange', openPractice);
initLabShell();
initPwa();
openPractice();
