import { takeHubHandoff } from './hubHandoff.js';
const STORAGE_KEY = 'prisma-home-theme';

export function isDarkTheme() {
  return document.documentElement.hasAttribute('data-dark-theme');
}

export function applyTheme(dark) {
  const root = document.documentElement;
  root.toggleAttribute('data-dark-theme', dark);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.content = dark ? '#17171a' : '#ffffff';
  }
  const btn = document.getElementById('btn-theme');
  if (btn) {
    btn.setAttribute('aria-pressed', String(dark));
  }
  window.dispatchEvent(new CustomEvent('prisma-theme-change', { detail: { dark } }));
}

// O botão Voltar leva à página inicial com a matéria da simulação aberta (#sim=<id>).
let backTargetId = '';
let labHashChanged = false;
const hubHandoff = takeHubHandoff();

function syncBackHref() {
  const backBtn = document.getElementById('btn-back');
  if (!backBtn) return;
  backBtn.href = `../../index.html${backTargetId ? `#sim=${encodeURIComponent(backTargetId)}` : ''}`;
}

/** Informa ao botão Voltar qual simulação o laboratório realmente abriu. */
export function setLabBackTarget(simId) {
  backTargetId = simId || '';
  syncBackHref();
}

export function initLabShell() {
  const root = document.documentElement;
  const themeBtn = document.getElementById('btn-theme');
  const projectorBtn = document.getElementById('btn-projector');
  const fullscreenBtn = document.getElementById('btn-fullscreen');
  const backBtn = document.getElementById('btn-back');

  if (backBtn) {
    backBtn.addEventListener('click', (event) => {
      syncBackHref();
      if (hubHandoff && hubHandoff === backTargetId && !labHashChanged && window.history.length > 1) {
        // Entrada anterior confirmada como a página inicial: volta mantendo a rolagem.
        event.preventDefault();
        window.history.back();
      }
    });
    window.addEventListener('hashchange', () => {
      labHashChanged = true;
    });
  }

  if (themeBtn) {
    themeBtn.setAttribute('aria-pressed', String(isDarkTheme()));
    themeBtn.addEventListener('click', () => {
      const dark = !isDarkTheme();
      applyTheme(dark);
      try {
        localStorage.setItem(STORAGE_KEY, dark ? 'dark' : 'light');
      } catch {
        // Funciona mesmo sem acesso ao localStorage.
      }
    });
  }

  function setProjector(enabled) {
    root.toggleAttribute('data-projector', enabled);
    if (projectorBtn) {
      projectorBtn.setAttribute('aria-pressed', String(enabled));
      projectorBtn.classList.toggle('is-active', enabled);
    }
  }

  if (projectorBtn) {
    projectorBtn.addEventListener('click', () => {
      setProjector(!root.hasAttribute('data-projector'));
    });
  }

  function toggleFullscreen() {
    if (!document.fullscreenEnabled) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      root.requestFullscreen().catch(() => {});
    }
  }

  if (fullscreenBtn) {
    if (!document.fullscreenEnabled) {
      fullscreenBtn.hidden = true;
    } else {
      const syncFs = () => {
        const active = Boolean(document.fullscreenElement);
        fullscreenBtn.setAttribute('aria-pressed', String(active));
        fullscreenBtn.classList.toggle('is-active', active);
      };
      fullscreenBtn.addEventListener('click', toggleFullscreen);
      document.addEventListener('fullscreenchange', syncFs);
      syncFs();
    }
  }

  if (projectorBtn || fullscreenBtn) {
    window.addEventListener('keydown', (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const tag = event.target?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (projectorBtn && (event.key === 'p' || event.key === 'P')) {
        event.preventDefault();
        setProjector(!root.hasAttribute('data-projector'));
      } else if (fullscreenBtn && document.fullscreenEnabled && (event.key === 'f' || event.key === 'F')) {
        event.preventDefault();
        toggleFullscreen();
      }
    });
  }
}

export function onThemeChange(callback) {
  const handler = (event) => callback(event.detail?.dark ?? isDarkTheme());
  window.addEventListener('prisma-theme-change', handler);
  return () => window.removeEventListener('prisma-theme-change', handler);
}
