import { SIMULATIONS } from '../shared/data/catalog.js';

const availableList = document.getElementById('available-list');
const plannedBlock = document.getElementById('planned-block');
const plannedList = document.getElementById('planned-list');
const filterButtons = [...document.querySelectorAll('.filter-btn')];

/**
 * Miniatura vetorial limpa da simulação de Eclipses (exibida exclusivamente no catálogo).
 */
function renderSimulationPlate(id) {
  if (id === 'eclipses') {
    return `
      <svg viewBox="0 0 360 270" aria-hidden="true">
        <rect width="360" height="270" fill="#091120" />
        <g fill="#e7eef9" opacity="0.45">
          <circle cx="42" cy="38" r="1.3" />
          <circle cx="118" cy="28" r="1" />
          <circle cx="286" cy="44" r="1.4" />
          <circle cx="322" cy="96" r="1.1" />
          <circle cx="64" cy="222" r="1.2" />
          <circle cx="298" cy="224" r="1.3" />
        </g>
        <!-- Plano da eclíptica -->
        <ellipse cx="184" cy="138" rx="140" ry="44" fill="rgba(92,169,255,0.08)" stroke="#5ca9ff" stroke-opacity="0.5" stroke-width="1.3" />
        <!-- Sol -->
        <circle cx="84" cy="138" r="38" fill="#f2b94b" opacity="0.16" />
        <circle cx="84" cy="138" r="24" fill="#f2b94b" />
        <!-- Sombra da Terra -->
        <polygon points="236,125 336,134 336,142 236,151" fill="rgba(4,7,14,0.78)" />
        <!-- Plano lunar inclinado -->
        <ellipse cx="236" cy="138" rx="58" ry="22" transform="rotate(-17 236 138)" fill="rgba(242,185,75,0.1)" stroke="#f8e6ba" stroke-width="1.4" />
        <!-- Linha dos nós -->
        <line x1="176" y1="138" x2="296" y2="138" stroke="#3dd6a3" stroke-width="1.4" stroke-dasharray="4 4" />
        <circle cx="182" cy="138" r="4" fill="#f26d6b" />
        <circle cx="290" cy="138" r="4" fill="#3dd6a3" />
        <!-- Terra -->
        <circle cx="236" cy="138" r="14" fill="#2d74d6" />
        <path d="M229,131 C234,129 240,133 238,140 C236,144 231,146 227,141 Z" fill="#2e8b57" />
        <!-- Lua -->
        <circle cx="277" cy="119" r="5.5" fill="#e5e9f0" />
      </svg>
    `;
  }
  return '';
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
    empty.textContent = 'Nenhuma simulação pronta para esse filtro ainda.';
    availableList.appendChild(empty);
  } else {
    available.forEach((sim) => {
      const article = document.createElement('article');
      article.className = 'sim-feature';
      const topicsHtml = sim.highlights.map((h) => `<li>${h}</li>`).join('');

      article.innerHTML = `
        <a class="sim-feature__plate" href="${sim.href}" aria-label="Abrir ${sim.title}">
          ${renderSimulationPlate(sim.id)}
        </a>
        <div class="sim-feature__body">
          <div class="sim-feature__tags">
            <span class="tag tag--ready">Disponível</span>
            <span class="tag tag--meta">${sim.area}</span>
            <span class="tag tag--meta">${sim.grades.join(' e ')}</span>
          </div>
          <h3>${sim.title}</h3>
          <p class="sim-feature__desc">${sim.description}</p>
          <ul class="sim-feature__topics">${topicsHtml}</ul>
          <div class="sim-feature__actions">
            <a class="btn-open" href="${sim.href}">Abrir simulação</a>
            <span class="sim-feature__duration">${sim.duration}</span>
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
    planned.forEach((sim) => {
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
      plannedList.appendChild(row);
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
