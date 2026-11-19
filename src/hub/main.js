import { DISCIPLINE_GROUPS, SIMULATIONS } from '../shared/data/catalog.js';
import { initPwa } from '../shared/pwa/registerPwa.js';
import eclipsesCoverUrl from './assets/eclipses-cover.jpg';
import solsticiosCoverUrl from './assets/solsticios-cover.jpg';

initPwa({ installButton: document.getElementById('btn-install-pwa') });

const availableList = document.getElementById('available-list');
const plannedBlock = document.getElementById('planned-block');
const plannedList = document.getElementById('planned-list');
const filterButtons = [...document.querySelectorAll('.segmented__btn')];

const COVER_MAP = {
  eclipses: {
    src: eclipsesCoverUrl,
    alt: 'Ilustração da simulação 3D de eclipses mostrando o Sol, a Terra, a órbita inclinada da Lua e sua sombra',
  },
  'solsticios-equinocios': {
    src: solsticiosCoverUrl,
    alt: 'Ilustração da simulação 3D de solstícios e equinócios mostrando a Terra inclinada a 23,5°, linhas de latitude e raios solares',
  },
};

function renderSimulationPlate(sim) {
  const cover = COVER_MAP[sim.id];
  if (!cover) return '';
  return `<img src="${cover.src}" alt="${cover.alt}" loading="eager" decoding="async" />`;
}

function selectFilter(filter) {
  filterButtons.forEach((b) => b.classList.toggle('is-active', b.dataset.filter === filter));
  renderCatalog(filter);
}

function renderPlannedList(items) {
  plannedList.innerHTML = '';
  DISCIPLINE_GROUPS.forEach((group) => {
    const groupItems = items.filter((sim) => sim.discipline === group.id);
    if (groupItems.length === 0) return;

    const section = document.createElement('div');
    section.className = 'planned-group';

    const head = document.createElement('div');
    head.className = 'planned-group__head';
    head.innerHTML = `
      <h3 class="planned-group__label">${group.label}</h3>
      <span class="planned-group__note">${group.note}</span>
    `;
    section.appendChild(head);

    const rowsWrap = document.createElement('div');
    rowsWrap.className = 'planned-group__rows';

    groupItems.forEach((sim) => {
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

function renderCatalog(filter = 'all') {
  // Aba "Em breve": mostra exclusivamente os próximos experimentos agrupados por disciplina
  if (filter === 'planned') {
    availableList.hidden = true;
    availableList.innerHTML = '';
    const planned = SIMULATIONS.filter((s) => s.status !== 'available');
    plannedBlock.hidden = false;
    renderPlannedList(planned);
    return;
  }

  // Demais abas ("Todas", "6º ano" .. "9º ano"): mantém a página limpa exibindo só simulações prontas
  plannedBlock.hidden = true;
  plannedList.innerHTML = '';
  availableList.hidden = false;
  availableList.innerHTML = '';

  const available = SIMULATIONS.filter((sim) => {
    if (sim.status !== 'available') return false;
    if (filter === 'all') return true;
    return sim.grades.includes(filter);
  });

  if (available.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.innerHTML = `
      <span>Ainda não há simulações disponíveis para o ${filter}.</span>
      <button type="button" class="empty-state__link">Ver próximos experimentos em breve</button>
    `;
    empty.querySelector('.empty-state__link').addEventListener('click', () => selectFilter('planned'));
    availableList.appendChild(empty);
    return;
  }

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

filterButtons.forEach((btn) => {
  btn.addEventListener('click', () => selectFilter(btn.dataset.filter));
});

selectFilter('all');
