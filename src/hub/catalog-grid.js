import { DISCIPLINE_GROUPS, SIMULATIONS } from '../shared/data/catalog.js';
import { initPwa } from '../shared/pwa/registerPwa.js';
import { setMathText } from '../shared/ui/mathText.js';
import { isLightMode, isReducedMotion, onPerfChange } from '../shared/ui/performanceTier.js';
import { initLabShell } from '../shared/ui/theme.js';
import { createPreviewEngine } from './previews.js';

const availableList = document.getElementById('available-simulations');
const filtersBar = document.getElementById('discipline-filters');
const siteRoot = new URL('../', window.location.href);

const cardStateByMedia = new Map();
const cardEntries = [];
let activeDiscipline = 'all';
let activeCardState = null;

function ensureEngine(entry) {
  if (!entry.engine) {
    entry.engine = createPreviewEngine(entry.canvas, { minScale: 1, targetFps: 30 });
  }
  return entry.engine;
}

function syncCard(entry) {
  if (!entry) return;
  const shown = activeDiscipline === 'all' || entry.discipline === activeDiscipline;
  if (!shown || !entry.visible || document.hidden) {
    if (entry.engine) entry.engine.pause();
    return;
  }

  const engine = ensureEngine(entry);
  const shouldRun = activeCardState === entry && !isLightMode() && !isReducedMotion();
  if (shouldRun) {
    engine.show(entry.id);
    entry.hasRendered = true;
  } else if (!entry.hasRendered) {
    engine.renderStatic(entry.id);
    entry.hasRendered = true;
  } else {
    engine.pause();
  }
}

function setActiveCard(nextEntry) {
  if (activeCardState === nextEntry) return;
  const prev = activeCardState;
  activeCardState = nextEntry;
  if (prev) syncCard(prev);
  if (nextEntry) syncCard(nextEntry);
}

const visibilityObserver =
  typeof IntersectionObserver !== 'undefined'
    ? new IntersectionObserver(
        (entries) => {
          for (const ioEntry of entries) {
            const state = cardStateByMedia.get(ioEntry.target);
            if (!state) continue;
            state.visible = ioEntry.isIntersecting;
            if (!state.visible && activeCardState === state) {
              activeCardState = null;
            }
            syncCard(state);
          }
        },
        { rootMargin: '0px' },
      )
    : null;

document.addEventListener('visibilitychange', () => {
  for (const entry of cardEntries) {
    syncCard(entry);
  }
});

onPerfChange(() => {
  if (activeCardState) {
    syncCard(activeCardState);
  }
});

initLabShell();
initPwa();

const availableSims = SIMULATIONS.filter((s) => s.status === 'available' && s.href);
const fragment = document.createDocumentFragment();

for (const simulation of availableSims) {
  const item = document.createElement('li');
  const card = document.createElement('a');
  card.className = 'simulation-card';
  card.href = new URL(simulation.href, siteRoot).href;

  const media = document.createElement('div');
  media.className = 'simulation-card__cover';

  const canvas = document.createElement('canvas');
  canvas.width = 0;
  canvas.height = 0;
  canvas.setAttribute('aria-hidden', 'true');
  media.append(canvas);
  card.append(media);

  const body = document.createElement('div');
  body.className = 'simulation-card__body';

  const meta = document.createElement('p');
  meta.className = 'simulation-card__meta';
  meta.textContent = [simulation.discipline, simulation.grade].join(' · ');

  const title = document.createElement('h2');
  title.textContent = simulation.title;

  const summary = document.createElement('p');
  setMathText(summary, simulation.subtitle);

  body.append(meta, title, summary);
  card.append(body);
  item.append(card);
  fragment.append(item);

  const state = {
    id: simulation.id,
    discipline: simulation.discipline,
    item,
    media,
    canvas,
    engine: null,
    visible: !visibilityObserver,
    hasRendered: false,
  };
  cardStateByMedia.set(media, state);
  cardEntries.push(state);

  card.addEventListener('pointerenter', (event) => {
    if (event.pointerType === 'touch') return;
    setActiveCard(state);
  });
  card.addEventListener('pointerleave', () => {
    if (activeCardState === state) setActiveCard(null);
  });
  card.addEventListener('focus', () => setActiveCard(state));
  card.addEventListener('blur', () => {
    if (activeCardState === state) setActiveCard(null);
  });
}

availableList.append(fragment);

for (const state of cardEntries) {
  if (visibilityObserver) {
    visibilityObserver.observe(state.media);
  } else {
    syncCard(state);
  }
}

// Filtro discreto por matéria (gerado dinamicamente a partir das disciplinas disponíveis)
if (filtersBar) {
  const presentDisciplines = DISCIPLINE_GROUPS.filter((g) =>
    availableSims.some((s) => s.discipline === g.id),
  );
  const options = [{ id: 'all', label: 'Todas' }, ...presentDisciplines];

  const buttons = options.map((opt) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'catalog-filter-btn';
    btn.textContent = opt.label;
    btn.dataset.discipline = opt.id;
    btn.setAttribute('aria-pressed', String(opt.id === activeDiscipline));
    if (opt.id === activeDiscipline) btn.classList.add('is-active');

    btn.addEventListener('click', () => {
      activeDiscipline = opt.id;
      for (const b of buttons) {
        const isAct = b.dataset.discipline === activeDiscipline;
        b.classList.toggle('is-active', isAct);
        b.setAttribute('aria-pressed', String(isAct));
      }
      for (const entry of cardEntries) {
        const shown = activeDiscipline === 'all' || entry.discipline === activeDiscipline;
        entry.item.hidden = !shown;
        if (!shown && activeCardState === entry) {
          activeCardState = null;
        }
        syncCard(entry);
      }
    });
    return btn;
  });

  filtersBar.replaceChildren(...buttons);
}
