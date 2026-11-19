import { SIMULATIONS } from '../shared/data/catalog.js';

const grid = document.getElementById('catalog-grid');
const filterBtns = [...document.querySelectorAll('.filter-chip')];

function renderCatalog(filter = 'all') {
  const items = SIMULATIONS.filter((sim) => {
    if (filter === 'all') return true;
    if (filter === 'available') return sim.status === 'available';
    return sim.grades.includes(filter);
  });

  grid.innerHTML = '';

  items.forEach((sim) => {
    const isAvailable = sim.status === 'available';
    const card = document.createElement('article');
    card.className = `sim-card ${isAvailable ? 'sim-card--available' : 'sim-card--planned'}`;

    const highlightsHtml = sim.highlights.map((h) => `<li>${h}</li>`).join('');

    card.innerHTML = `
      <div class="sim-card__top">
        <span class="badge ${isAvailable ? 'badge--ready' : 'badge--planned'}">
          ${isAvailable ? 'Pronta para aula' : 'No roteiro'}
        </span>
        <span class="sim-card__grade">${sim.area} · ${sim.grade}</span>
      </div>

      <h3>${sim.title}</h3>
      <p class="sim-card__subtitle">${sim.subtitle}</p>
      <p class="sim-card__desc">${sim.description}</p>

      <ul class="sim-card__list">
        ${highlightsHtml}
      </ul>

      <div class="sim-card__footer">
        <span class="sim-card__meta">${sim.duration}</span>
        ${
          isAvailable
            ? `<a class="sim-card__cta" href="${sim.href}">Abrir simulação →</a>`
            : `<span class="sim-card__meta">Em breve</span>`
        }
      </div>
    `;

    grid.appendChild(card);
  });
}

filterBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    filterBtns.forEach((b) => b.classList.remove('is-active'));
    btn.classList.add('is-active');
    renderCatalog(btn.dataset.filter);
  });
});

renderCatalog('all');
