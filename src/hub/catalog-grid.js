import { DISCIPLINE_GROUPS, SIMULATIONS } from '../shared/data/catalog.js';
import { initPwa } from '../shared/pwa/registerPwa.js';
import { initLabShell } from '../shared/ui/theme.js';
import { createPreviewEngine } from './previews.js';

const availableList = document.getElementById('available-simulations');
const filtersBar = document.getElementById('discipline-filters');
const siteRoot = new URL('../', window.location.href);

const activeEngines = new Map();
const cardEntries = [];
let activeDiscipline = 'all';

function syncEngine(entry) {
  if (!entry) return;
  const shown = activeDiscipline === 'all' || entry.discipline === activeDiscipline;
  if (shown && entry.visible && !document.hidden) {
    entry.engine.show(entry.id);
  } else {
    entry.engine.stop();
  }
}

const visibilityObserver =
  typeof IntersectionObserver !== 'undefined'
    ? new IntersectionObserver(
        (entries) => {
          for (const ioEntry of entries) {
            const state = activeEngines.get(ioEntry.target);
            if (!state) continue;
            state.visible = ioEntry.isIntersecting;
            syncEngine(state);
          }
        },
        { rootMargin: '120px 0px' },
      )
    : null;

document.addEventListener('visibilitychange', () => {
  for (const entry of activeEngines.values()) {
    syncEngine(entry);
  }
});

initLabShell();
initPwa();

const availableSims = SIMULATIONS.filter((s) => s.status === 'available' && s.href);

for (const simulation of availableSims) {
  const item = document.createElement('li');
  const card = document.createElement('a');
  card.className = 'simulation-card';
  card.href = new URL(simulation.href, siteRoot).href;

  const media = document.createElement('div');
  media.className = 'simulation-card__cover';

  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 360;
  canvas.setAttribute('aria-hidden', 'true');
  media.append(canvas);
  card.append(media);

  const engine = createPreviewEngine(canvas, { minScale: 1 });
  const state = {
    id: simulation.id,
    discipline: simulation.discipline,
    item,
    engine,
    visible: !visibilityObserver,
  };
  activeEngines.set(media, state);
  cardEntries.push(state);

  if (visibilityObserver) {
    visibilityObserver.observe(media);
  } else {
    syncEngine(state);
  }

  const body = document.createElement('div');
  body.className = 'simulation-card__body';

  const meta = document.createElement('p');
  meta.className = 'simulation-card__meta';
  meta.textContent = [simulation.discipline, simulation.grade].join(' · ');

  const title = document.createElement('h3');
  title.textContent = simulation.title;

  const summary = document.createElement('p');
  summary.textContent = simulation.subtitle;

  body.append(meta, title, summary);
  card.append(body);
  item.append(card);
  availableList.append(item);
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
        syncEngine(entry);
      }
    });
    return btn;
  });

  filtersBar.replaceChildren(...buttons);
}
