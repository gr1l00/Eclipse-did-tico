import { DISCIPLINE_GROUPS, SIMULATIONS } from '../shared/data/catalog.js';
import { initPwa } from '../shared/pwa/registerPwa.js';
import { setMathText } from '../shared/ui/mathText.js';
import { initPerfToggles } from '../shared/ui/theme.js';

initPwa({
  installButton: document.getElementById('btn-install-pwa'),
  installHelp: document.getElementById('install-help'),
});
initPerfToggles();

if (typeof window !== 'undefined' && window.__TAURI__) {
  import('../shared/desktop/updates.js')
    .then(({ initDesktopUpdates }) => initDesktopUpdates())
    .catch(() => {});
}

const workspaceEl = document.getElementById('workspace');
const subjectsEl = document.getElementById('subjects');
const previewCardEl = document.getElementById('preview-card');
const previewStageEl = document.getElementById('preview-stage');
const previewCanvasEl = document.getElementById('preview-canvas');
const previewMetaEl = document.getElementById('preview-meta');
const previewTitleEl = document.getElementById('preview-title');
const previewDescEl = document.getElementById('preview-desc');
const previewFooterEl = document.getElementById('preview-footer');

let previewEngine = null;
let previewEnginePromise = null;

function ensurePreviewEngine() {
  if (previewEngine) return Promise.resolve(previewEngine);
  if (!previewEnginePromise) {
    previewEnginePromise = import('./previews.js')
      .then(({ createPreviewEngine }) => {
        previewEngine = createPreviewEngine(previewCanvasEl, { minScale: 1 });
        return previewEngine;
      })
      .catch((err) => {
        previewEnginePromise = null;
        throw err;
      });
  }
  return previewEnginePromise;
}

function showPreviewForActive() {
  if (!openSubjectId || !activeSim || document.hidden) return;
  if (previewEngine) {
    previewEngine.show(activeSim.id);
    return;
  }
  ensurePreviewEngine()
    .then((engine) => {
      if (openSubjectId && activeSim && !document.hidden) {
        engine.show(activeSim.id);
      }
    })
    .catch(() => {});
}

function setPanelInert(body, isInert) {
  if ('inert' in body) {
    body.inert = isInert;
  }
  body.toggleAttribute('inert', isInert);
}

function getMinGrade(sim) {
  const fromLabel = String(sim.grade || '').match(/\d+/);
  if (fromLabel) return Number(fromLabel[0]);
  const fromArray = (sim.grades || [])
    .map((g) => Number((String(g).match(/\d+/) || [99])[0]))
    .sort((a, b) => a - b);
  return fromArray[0] ?? 99;
}

function sortByGradeAsc(items) {
  return [...items].sort((a, b) => {
    const diff = getMinGrade(a) - getMinGrade(b);
    if (diff !== 0) return diff;
    return a.title.localeCompare(b.title, 'pt-BR');
  });
}

function getGroupSimulations(disciplineId) {
  const all = SIMULATIONS.filter((sim) => sim.discipline === disciplineId);
  const available = sortByGradeAsc(all.filter((sim) => sim.status === 'available'));
  const planned = sortByGradeAsc(all.filter((sim) => sim.status !== 'available'));
  return { available, planned, ordered: [...available, ...planned] };
}

function createChevronSvg() {
  return `
    <svg class="chevron" viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true">
      <path d="M4 6.25 8 10.25 12 6.25" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  `;
}

let openSubjectId = null;
let activeSim = null;

const subjectNodes = new Map();
const rowNodesById = new Map();

function setActiveSimulation(sim) {
  if (!sim) return;
  activeSim = sim;

  rowNodesById.forEach((el, id) => {
    el.classList.toggle('is-active', id === sim.id);
  });

  previewMetaEl.textContent = `${sim.discipline} · ${sim.grade}`;
  previewTitleEl.textContent = sim.title;
  setMathText(previewDescEl, sim.description || sim.subtitle || '');

  const isAvailable = sim.status === 'available' && Boolean(sim.href);
  previewStageEl.classList.toggle('is-clickable', isAvailable);
  previewStageEl.dataset.href = isAvailable ? sim.href : '';

  previewFooterEl.innerHTML = '';
  if (isAvailable) {
    const link = document.createElement('a');
    link.className = 'preview-link';
    link.href = sim.href;
    link.textContent = 'Abrir simulação';
    link.addEventListener('click', () => leaveToSimulation(sim));
    previewFooterEl.appendChild(link);
  } else {
    const status = document.createElement('span');
    status.className = 'preview-status';
    status.textContent = 'Em breve';
    previewFooterEl.appendChild(status);
  }

  showPreviewForActive();
}

// Guarda a matéria aberta (e a simulação escolhida) na URL, para que o botão Voltar
// das simulações reabra a página inicial no mesmo ponto, com ou sem cache do navegador.
function saveHubState() {
  let hash = '';
  if (openSubjectId) {
    hash = activeSim && activeSim.discipline === openSubjectId
      ? `#sim=${encodeURIComponent(activeSim.id)}`
      : `#materia=${encodeURIComponent(openSubjectId)}`;
  }
  try {
    history.replaceState(history.state, '', `${location.pathname}${location.search}${hash}`);
  } catch {
    // Alguns navegadores limitam replaceState; o estado só não fica salvo.
  }
}

// Chamado ao clicar para abrir uma simulação: grava o estado para o botão Voltar dela.
function leaveToSimulation(sim) {
  setActiveSimulation(sim);
  saveHubState();
}

function restoreHubState() {
  const params = new URLSearchParams(location.hash.slice(1));
  const sim = SIMULATIONS.find((item) => item.id === params.get('sim'));
  const subjectId = sim ? sim.discipline : params.get('materia');
  if (!subjectId || !subjectNodes.has(subjectId)) {
    if (openSubjectId) toggleSubject(openSubjectId, { persist: false });
    return;
  }

  if (openSubjectId !== subjectId) toggleSubject(subjectId, { persist: false });
  if (sim) setActiveSimulation(sim);
}

function toggleSubject(disciplineId, { persist = true } = {}) {
  const isClosing = openSubjectId === disciplineId;
  openSubjectId = isClosing ? null : disciplineId;

  subjectNodes.forEach(({ root, button, body }, id) => {
    const isOpen = id === openSubjectId;
    root.classList.toggle('is-open', isOpen);
    button.setAttribute('aria-expanded', String(isOpen));
    setPanelInert(body, !isOpen);
  });

  if (!openSubjectId) {
    activeSim = null;
    workspaceEl.classList.remove('is-expanded');
    previewCardEl.hidden = true;
    if (previewEngine) previewEngine.stop();
    rowNodesById.forEach((el) => el.classList.remove('is-active'));
    if (persist) saveHubState();
    return;
  }

  const entry = subjectNodes.get(openSubjectId);
  workspaceEl.classList.add('is-expanded');
  previewCardEl.hidden = false;
  ensurePreviewEngine().catch(() => {});

  if (entry && entry.firstSim) {
    setActiveSimulation(entry.firstSim);
  }
  if (persist) saveHubState();
}

function createSimRow(sim) {
  const isAvailable = sim.status === 'available' && Boolean(sim.href);
  const el = document.createElement(isAvailable ? 'a' : 'button');
  el.className = isAvailable ? 'sim-row' : 'sim-row sim-row--planned';
  el.dataset.simId = sim.id;

  if (isAvailable) {
    el.href = sim.href;
  } else {
    el.type = 'button';
  }

  el.innerHTML = `
    <span class="sim-row__title">${sim.title}</span>
    <span class="sim-row__grade">${sim.grade}</span>
  `;

  el.addEventListener('pointerenter', () => setActiveSimulation(sim));
  el.addEventListener('focus', () => setActiveSimulation(sim));
  el.addEventListener('click', () => {
    if (isAvailable) {
      leaveToSimulation(sim);
    } else {
      setActiveSimulation(sim);
      saveHubState();
    }
  });

  rowNodesById.set(sim.id, el);
  return el;
}

function buildSubjects() {
  subjectsEl.innerHTML = '';

  DISCIPLINE_GROUPS.forEach((group) => {
    const { available, planned, ordered } = getGroupSimulations(group.id);
    if (ordered.length === 0) return;

    const panelId = `panel-${group.id.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')}`;

    const section = document.createElement('section');
    section.className = 'subject';

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'subject-toggle';
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', panelId);
    button.innerHTML = `
      <span class="subject-name">${group.label}</span>
      ${createChevronSvg()}
    `;

    const body = document.createElement('div');
    body.id = panelId;
    body.className = 'subject-body';
    setPanelInert(body, true);

    const content = document.createElement('div');
    content.className = 'subject-body__content';

    const list = document.createElement('ul');
    list.className = 'sim-list';

    available.forEach((sim) => {
      const li = document.createElement('li');
      li.appendChild(createSimRow(sim));
      list.appendChild(li);
    });

    if (available.length > 0 && planned.length > 0) {
      const dividerLi = document.createElement('li');
      dividerLi.className = 'sim-divider';
      dividerLi.setAttribute('aria-hidden', 'true');
      dividerLi.textContent = 'Em breve';
      list.appendChild(dividerLi);
    }

    planned.forEach((sim) => {
      const li = document.createElement('li');
      li.appendChild(createSimRow(sim));
      list.appendChild(li);
    });

    content.appendChild(list);
    body.appendChild(content);
    section.appendChild(button);
    section.appendChild(body);
    subjectsEl.appendChild(section);

    button.addEventListener('click', () => toggleSubject(group.id));

    subjectNodes.set(group.id, {
      root: section,
      button,
      body,
      firstSim: ordered[0],
    });
  });
}

previewStageEl.addEventListener('click', () => {
  const href = previewStageEl.dataset.href;
  if (href && activeSim) {
    leaveToSimulation(activeSim);
    window.location.href = href;
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (previewEngine) previewEngine.stop();
  } else if (openSubjectId && activeSim) {
    showPreviewForActive();
  }
});

buildSubjects();
restoreHubState();
window.addEventListener('hashchange', restoreHubState);
