import { DISCIPLINE_GROUPS, SIMULATIONS } from '../shared/data/catalog.js';
import eclipsesCoverUrl from './assets/eclipses-cover.jpg';

const availableList = document.getElementById('available-list');
const plannedBlock = document.getElementById('planned-block');
const plannedList = document.getElementById('planned-list');
const filterButtons = [...document.querySelectorAll('.segmented__btn')];

const COVER_MAP = {
  eclipses: {
    src: eclipsesCoverUrl,
    alt: 'Ilustração da simulação 3D de eclipses mostrando o Sol, a Terra, a órbita inclinada da Lua e sua sombra',
  },
};

function renderSimulationPlate(sim) {
  const cover = COVER_MAP[sim.id];
  if (!cover) return '';
  return `<img src="${cover.src}" alt="${cover.alt}" loading="eager" decoding="async" />`;
}

function renderCatalog(filter = 'all') {
  const matches = SIMULATIONS.filter((sim) => {
    if (filter === 'all') return true;
    if (filter === 'available') return sim.status === 'available';
    return sim.grades.includes(filter);
  });

  const available = matches.filter((s) => s.status === 'available');
  const planned = matches.filter((s) => s.status !== 'available');

  availableList.innerHTML = '';
  if (available.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent =
      planned.length > 0
        ? `Ainda não há simulações prontas para o ${filter} — confira abaixo o que está planejado para esta série.`
        : 'Nenhuma simulação encontrada para esse filtro.';
    availableList.appendChild(empty);
  } else {
    available.forEach((sim) => {
      const article = document.createElement('article');
      article.className = 'sim-tile';
      const topicsHtml = sim.highlights.map((h) => `<li>${h}</li>`).join('');

      article.innerHTML = `
        <a class="sim-tile__plate" href="${sim.href}" aria-label="Abrir ${sim.title}">
          ${renderSimulationPlate(sim)}
        </a>
        <div class="sim-tile__body">
          <div class="sim-tile__meta">
            <span class="status-pill">Disponível</span>
            <span class="meta-pill">${sim.area}</span>
            <span class="meta-pill">${sim.grade}</span>
          </div>
          <h3>${sim.title}</h3>
          <p class="sim-tile__desc">${sim.description}</p>
          <ul class="sim-tile__topics">${topicsHtml}</ul>
          <div class="sim-tile__actions">
            <a class="apple-btn" href="${sim.href}">Abrir simulação</a>
            <span class="sim-tile__duration">${sim.duration}</span>
          </div>
        </div>
      `;
      availableList.appendChild(article);
    });
  }

  plannedList.innerHTML = '';
  if (planned.length === 0) {
    plannedBlock.hidden = true;
  } else {
    plannedBlock.hidden = false;

    DISCIPLINE_GROUPS.forEach((group) => {
      const items = planned.filter((sim) => sim.discipline === group.id);
      if (items.length === 0) return;

      const section = document.createElement('div');
      section.className = 'planned-group';

      const head = document.createElement('div');
      head.className = 'planned-group__head';
      head.innerHTML = `
        <h4 class="planned-group__label">${group.label}</h4>
        <span class="planned-group__note">${group.note}</span>
      `;
      section.appendChild(head);

      const rowsWrap = document.createElement('div');
      rowsWrap.className = 'planned-group__rows';

      items.forEach((sim) => {
        const row = document.createElement('div');
        row.className = 'planned-row';
        row.innerHTML = `
          <div class="planned-row__name">${sim.title}</div>
          <p class="planned-row__question">${sim.subtitle}</p>
          <div class="planned-row__meta">
            <span>${sim.area}</span>
            <span>${sim.grade}</span>
          </div>
        `;
        rowsWrap.appendChild(row);
      });

      section.appendChild(rowsWrap);
      plannedList.appendChild(section);
    });
  }
}

filterButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    filterButtons.forEach((b) => b.classList.remove('is-active'));
    btn.classList.add('is-active');
    renderCatalog(btn.dataset.filter);
  });
});

renderCatalog('all');
