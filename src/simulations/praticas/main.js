import { SIMULATIONS } from '../../shared/data/catalog.js';
import { initPwa } from '../../shared/pwa/registerPwa.js';
import { setMathText } from '../../shared/ui/mathText.js';
import { initLabShell, setLabBackTarget } from '../../shared/ui/theme.js';

const hasOwn = Object.prototype.hasOwnProperty;

const practiceLoaders = {
  'fracoes-equivalentes': () => import('./matematica.js').then((m) => m.mathPractices['fracoes-equivalentes']),
  'area-perimetro': () => import('./matematica.js').then((m) => m.mathPractices['area-perimetro']),
  'probabilidade-dados': () => import('./matematica.js').then((m) => m.mathPractices['probabilidade-dados']),
  'celula-animal-vegetal': () => import('./biologia.js').then((m) => m.bioPractices['celula-animal-vegetal']),
  'ecossistema-cadeia-alimentar': () => import('./biologia.js').then((m) => m.bioPractices['ecossistema-cadeia-alimentar']),
  'sistema-circulatorio': () => import('./biologia.js').then((m) => m.bioPractices['sistema-circulatorio']),
  'selecao-natural-genetica': () => import('./biologia.js').then((m) => m.bioPractices['selecao-natural-genetica']),
  'optica-lentes-corretivas': () => import('./fisica.js').then((m) => m.physicsPractices['optica-lentes-corretivas']),
  'circuitos-energia-eletrica': () => import('./fisica.js').then((m) => m.physicsPractices['circuitos-energia-eletrica']),
  'ondas-luz-cores': () => import('./fisica.js').then((m) => m.physicsPractices['ondas-luz-cores']),
  lancamentos: () => import('./fisica.js').then((m) => m.physicsPractices.lancamentos),
  'misturas-separacao': () => import('./misturas.js').then((m) => ({
    start: m.mixtures,
    challenge: 'Separe a mistura de água, sal e areia em duas etapas. Anote o que fica no filtro e o que ainda precisa ser separado.',
  })),
  'estados-fisicos-particulas': () => import('./particulas.js').then((m) => ({
    start: m.particles,
    challenge: 'Compare água a 99, 100 e 101 °C. O que muda no arranjo das partículas? Depois faça a mesma comparação em torno de 0 °C.',
  })),
  'modelos-atomicos': () => import('./atomos.js').then((m) => ({
    start: m.atoms,
    challenge: 'O exemplo começa com Na⁺. Adicione um elétron e depois um nêutron. Qual mudança afeta a carga? Qual afeta o número de massa?',
  })),
  'conservacao-massas-reacoes': () => import('./reacoes.js').then((m) => ({
    start: m.reactionsLab,
    challenge: 'Equilibre primeiro o ferro e depois o oxigênio na formação do óxido de ferro(III). Observe a balança de Lavoisier e a tabela de átomos.',
  })),
};

const form = document.getElementById('controls');
const visual = document.getElementById('visual');
const result = document.getElementById('result');
const example = document.getElementById('example');
let cleanup;
let openSeq = 0;
let isTornDown = false;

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

function teardownActivePractice() {
  if (typeof cleanup === 'function') {
    try {
      cleanup();
    } catch {
      // Ignora erros de limpeza durante troca de prática ou saída da página.
    }
  }
  cleanup = null;
  form.oninput = null;
  form.onclick = null;
  form.onreset = null;
  visual.onclick = null;
  visual.onkeydown = null;
  example.onclick = null;
}

async function openPractice() {
  const token = ++openSeq;
  isTornDown = false;
  teardownActivePractice();

  const hash = location.hash.slice(1);
  const id = hasOwn.call(practiceLoaders, hash) ? hash : 'fracoes-equivalentes';
  document.querySelector('.lab')?.setAttribute('data-practice', id);
  const simulation = SIMULATIONS.find((item) => item.id === id);

  if (simulation) {
    document.title = `${simulation.title} — Prisma`;
    document.getElementById('lab-subject').textContent = `${simulation.discipline} · ${simulation.grade}`;
    document.getElementById('lab-title').textContent = simulation.title;
    setMathText(document.getElementById('lab-intro'), simulation.subtitle);
  }
  setLabBackTarget(id);

  try {
    const practice = await practiceLoaders[id]();
    if (token !== openSeq || !practice || typeof practice.start !== 'function') return;
    cleanup = practice.start({ form, visual, result, example });
    example.onclick = null;
  } catch {
    if (token !== openSeq) return;
    visual.innerHTML = '<p class="lab-note">Não foi possível carregar esta simulação. Tente recarregar a página.</p>';
    result.textContent = 'Erro ao carregar o módulo do laboratório.';
  }
}

form.addEventListener('submit', (event) => event.preventDefault());
window.addEventListener('hashchange', () => { openPractice(); });
window.addEventListener('pagehide', () => {
  openSeq += 1;
  teardownActivePractice();
  isTornDown = true;
});
window.addEventListener('pageshow', (event) => {
  if (event.persisted && isTornDown) {
    isTornDown = false;
    openPractice();
  }
});
initLabShell();
initPwa();
openPractice();
