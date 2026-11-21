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

export function initLabShell() {
  const root = document.documentElement;
  const themeBtn = document.getElementById('btn-theme');
  const projectorBtn = document.getElementById('btn-projector');
  const fullscreenBtn = document.getElementById('btn-fullscreen');
  const backBtn = document.getElementById('btn-back');

  if (backBtn) {
    // A página inicial reabre a matéria da simulação atual a partir de #sim=<id>.
    const syncBackHref = () => {
      const simId = backBtn.dataset.simId || window.location.hash.slice(1);
      backBtn.href = `../../index.html${simId ? `#sim=${encodeURIComponent(simId)}` : ''}`;
    };
    syncBackHref();
    window.addEventListener('hashchange', syncBackHref);

    backBtn.addEventListener('click', (event) => {
      syncBackHref();
      if (document.referrer && new URL(document.referrer).origin === window.location.origin && window.history.length > 1) {
        // Volta no histórico para manter a rolagem; a URL da origem já guarda a matéria aberta.
        event.preventDefault();
        window.history.back();
      }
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
