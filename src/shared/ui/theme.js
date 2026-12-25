import { bindPerfToggle } from './performanceTier.js';

const STORAGE_KEY = 'prisma-home-theme';

export function isFullscreenEnabled() {
  if (typeof document === 'undefined') return false;
  return Boolean(document.fullscreenEnabled || document.webkitFullscreenEnabled);
}

export function getFullscreenElement() {
  if (typeof document === 'undefined') return null;
  return document.fullscreenElement || document.webkitFullscreenElement || null;
}

function requestFullscreen(el) {
  if (!el) return Promise.resolve();
  const fn = el.requestFullscreen || el.webkitRequestFullscreen;
  if (typeof fn !== 'function') return Promise.resolve();
  try {
    return Promise.resolve(fn.call(el)).catch(() => {});
  } catch {
    return Promise.resolve();
  }
}

function exitFullscreen() {
  if (typeof document === 'undefined') return Promise.resolve();
  const fn = document.exitFullscreen || document.webkitExitFullscreen;
  if (typeof fn !== 'function') return Promise.resolve();
  try {
    return Promise.resolve(fn.call(document)).catch(() => {});
  } catch {
    return Promise.resolve();
  }
}

export function toggleDocumentFullscreen() {
  if (!isFullscreenEnabled()) return;
  if (getFullscreenElement()) {
    exitFullscreen();
  } else {
    requestFullscreen(document.documentElement);
  }
}

export function isDarkTheme() {
  return document.documentElement.hasAttribute('data-dark-theme');
}

export function applyTheme(dark) {
  const root = document.documentElement;
  root.toggleAttribute('data-dark-theme', dark);

  const color = dark ? '#17171a' : '#ffffff';
  const oldMeta = document.querySelector('meta[name="theme-color"]');
  const nextMeta = document.createElement('meta');
  nextMeta.name = 'theme-color';
  nextMeta.content = color;
  if (oldMeta) oldMeta.replaceWith(nextMeta);
  else document.head.appendChild(nextMeta);

  const statusMeta = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
  if (statusMeta) {
    statusMeta.content = dark ? 'black-translucent' : 'default';
  }

  const btn = document.getElementById('btn-theme');
  if (btn) {
    btn.setAttribute('aria-pressed', String(dark));
  }
  window.dispatchEvent(new CustomEvent('prisma-theme-change', { detail: { dark } }));
}

// O botão Voltar sempre leva à página inicial com a matéria da simulação aberta
// (index.html#sim=<id>). Não usa history.back(): a entrada anterior do histórico
// pode ser outra página, e o hub restaura o estado de forma determinística pela URL.
let backTargetId = '';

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

/**
 * Conecta automaticamente todos os botões `[data-perf-toggle]` encontrados em `root`.
 * Retorna uma função de limpeza que desconecta os botões vinculados.
 *
 * @param {ParentNode} [root=document]
 * @returns {() => void}
 */
export function initPerfToggles(root) {
  const scope = root || (typeof document !== 'undefined' ? document : null);
  if (!scope || typeof scope.querySelectorAll !== 'function') {
    return () => {};
  }
  const cleanups = [];
  const buttons = scope.querySelectorAll('[data-perf-toggle]');
  for (let i = 0; i < buttons.length; i += 1) {
    cleanups.push(bindPerfToggle(buttons[i]));
  }
  return () => {
    for (let i = 0; i < cleanups.length; i += 1) {
      cleanups[i]();
    }
  };
}

export function initLabShell() {
  const root = document.documentElement;
  const themeBtn = document.getElementById('btn-theme');
  const projectorBtn = document.getElementById('btn-projector');
  const fullscreenBtn = document.getElementById('btn-fullscreen');

  initPerfToggles(document);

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

  if (fullscreenBtn) {
    if (!isFullscreenEnabled()) {
      fullscreenBtn.hidden = true;
    } else {
      const syncFs = () => {
        const active = Boolean(getFullscreenElement());
        fullscreenBtn.setAttribute('aria-pressed', String(active));
        fullscreenBtn.classList.toggle('is-active', active);
      };
      fullscreenBtn.addEventListener('click', toggleDocumentFullscreen);
      document.addEventListener('fullscreenchange', syncFs);
      document.addEventListener('webkitfullscreenchange', syncFs);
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
      } else if (fullscreenBtn && isFullscreenEnabled() && (event.key === 'f' || event.key === 'F')) {
        event.preventDefault();
        toggleDocumentFullscreen();
      }
    });
  }
}

export function onThemeChange(callback) {
  const handler = (event) => callback(event.detail?.dark ?? isDarkTheme());
  window.addEventListener('prisma-theme-change', handler);
  return () => window.removeEventListener('prisma-theme-change', handler);
}

// Vincula automaticamente quaisquer botões [data-perf-toggle] presentes na página.
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => initPerfToggles(document), { once: true });
  } else {
    initPerfToggles(document);
  }
}
