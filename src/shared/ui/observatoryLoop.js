import { getQualityProfile, onPerfChange } from './performanceTier.js';

const FALLBACK_HIDDEN_IDS = ['lesson-rail', 'right-cards', 'btn-open-rail', 'orbit-hint'];

/**
 * Orquestra o ciclo de vida compartilhado das simulações 3D em tela cheia
 * (Eclipses e Solstícios): loop rAF com limite de FPS no Modo Leve, fallback WebGL,
 * pausa em aba oculta e suporte a bfcache (pagehide/pageshow).
 */
export function mountObservatoryApp({ createScene, initUI, onFrame, cleanupPerfToggles }) {
  let rafId = null;
  let lastFrameTime = 0;
  let isContextLost = false;
  let isDisposed = false;
  let renderDirty = true;
  let currentProfile = getQualityProfile();

  let ui = null;
  let sceneController = null;
  let shouldContinue = () => false;

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    lastFrameTime = 0;
  }

  function animate(now) {
    rafId = null;
    if (isDisposed || isContextLost || document.hidden) return;

    // Limita taxa de quadros no Modo Leve (30 FPS) preservando velocidade física real
    const targetFps = currentProfile?.targetFps || 60;
    const minIntervalMs = targetFps < 55 ? 1000 / targetFps : 0;
    if (
      !renderDirty &&
      minIntervalMs > 0 &&
      lastFrameTime > 0 &&
      now - lastFrameTime < minIntervalMs - 1
    ) {
      rafId = requestAnimationFrame(animate);
      return;
    }

    const dt = lastFrameTime > 0 ? Math.min((now - lastFrameTime) / 1000, 0.1) : 0;
    lastFrameTime = now;
    renderDirty = false;

    onFrame(dt, { ui, sceneController });

    if (renderDirty || shouldContinue()) {
      rafId = requestAnimationFrame(animate);
    } else {
      lastFrameTime = 0;
    }
  }

  function requestRender() {
    if (isDisposed || isContextLost || document.hidden) return;
    renderDirty = true;
    if (rafId === null) {
      rafId = requestAnimationFrame(animate);
    }
  }

  sceneController = createScene({
    requestRender,
    onContextLost: () => {
      isContextLost = true;
      stopLoop();
    },
    onContextRestored: () => {
      isContextLost = false;
      requestRender();
    },
  });

  if (!sceneController.isAvailable) {
    // Oculta painéis flutuantes para não obstruir o cartão de fallback WebGL
    FALLBACK_HIDDEN_IDS.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.hidden = true;
    });
    const dock = document.querySelector('.timeline-dock');
    if (dock) dock.hidden = true;

    const onFallbackPageHide = (event) => {
      if (event.persisted) return;
      window.removeEventListener('pagehide', onFallbackPageHide);
      cleanupPerfToggles();
    };
    window.addEventListener('pagehide', onFallbackPageHide);
    return;
  }

  const mounted = initUI({ sceneController, requestRender });
  ui = mounted.ui;
  shouldContinue = mounted.needsNextFrame;

  const unsubscribePerf = onPerfChange(({ profile }) => {
    currentProfile = profile;
    requestRender();
  });

  const onVisibilityChange = () => {
    if (document.hidden) {
      stopLoop();
    } else {
      lastFrameTime = 0;
      requestRender();
    }
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  const disposeAll = () => {
    if (isDisposed) return;
    isDisposed = true;
    stopLoop();
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('pagehide', onPageHide);
    window.removeEventListener('pageshow', onPageShow);
    unsubscribePerf();
    ui.dispose();
    sceneController.dispose();
    cleanupPerfToggles();
  };

  const onPageHide = (event) => {
    if (event.persisted) {
      stopLoop();
      return;
    }
    disposeAll();
  };

  const onPageShow = (event) => {
    if (!event.persisted || isDisposed) return;
    lastFrameTime = 0;
    sceneController.resize();
    requestRender();
  };

  window.addEventListener('pagehide', onPageHide);
  window.addEventListener('pageshow', onPageShow);
}
