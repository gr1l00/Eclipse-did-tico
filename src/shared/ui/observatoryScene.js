import { createSafeResizeObserver } from './canvasDpr.js';
import { onPerfChange } from './performanceTier.js';
import { attachContextLossHandlers, disposeObject3D, disposeRenderer } from './webgl.js';

/**
 * Conecta handlers compartilhados de contexto WebGL e eventos do OrbitControls
 * para cenas 3D de observatório (Eclipses e Solstícios).
 */
export function bindObservatoryControlsAndContext(
  host,
  { onControlsStart, onContextRestored } = {}
) {
  host._detachContextLoss = attachContextLossHandlers(host.renderer.domElement, {
    container: host.container,
    onLost: () => {
      host._contextLost = true;
      host.onContextLost?.();
    },
    onRestored: () => {
      host._contextLost = false;
      onContextRestored?.();
      host.resize();
      host.onContextRestored?.();
    },
  });

  host.controls.addEventListener('start', () => {
    host._pointerInteracting = true;
    onControlsStart?.();
    host.onNeedRender?.();
  });

  host.controls.addEventListener('end', () => {
    host._pointerInteracting = false;
    host.onNeedRender?.();
  });

  host.controls.addEventListener('change', () => {
    host._controlsMoved = true;
    if (!host._inRender) {
      host.onNeedRender?.();
    }
  });
}

/**
 * Conecta observadores de resize e perfil de desempenho à cena de observatório.
 */
export function bindObservatoryResizeAndPerf(host) {
  host._onWindowResize = () => host.resize();
  window.addEventListener('resize', host._onWindowResize);
  host._resizeObserver = createSafeResizeObserver(host.container, () => host.resize());
  host._unsubscribePerf = onPerfChange(({ profile }) => {
    host._applyPerformanceProfile(profile);
  });
}

/**
 * Redimensiona câmera e renderer de uma cena de observatório e invalida cache de rótulos.
 */
export function resizeObservatoryScene(host) {
  if (host._disposed || !host.renderer || !host.camera) return;
  const width = host.container.clientWidth || window.innerWidth || 1;
  const height = host.container.clientHeight || window.innerHeight || 1;
  host.width = width;
  host.height = height;
  host.camera.aspect = width / Math.max(1, height);
  host.camera.updateProjectionMatrix();
  host.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, host.profile.maxDpr));
  host.renderer.setSize(width, height);
  host._invalidateLabelCache();
  host.onNeedRender?.();
}

/**
 * Libera listeners, controles, objetos Three.js e contexto WebGL de uma cena de observatório.
 */
export function disposeObservatoryScene(host) {
  if (host._disposed) return;
  host._disposed = true;

  host._unsubscribePerf?.();
  host._unsubscribePerf = null;

  host._detachContextLoss?.();
  host._detachContextLoss = null;

  host._resizeObserver?.disconnect();
  host._resizeObserver = null;

  if (host._onWindowResize) {
    window.removeEventListener('resize', host._onWindowResize);
    host._onWindowResize = null;
  }

  if (host.renderer?.domElement) {
    if (host._onPointerDown) {
      host.renderer.domElement.removeEventListener('pointerdown', host._onPointerDown);
    }
    if (host._onPointerUp) {
      host.renderer.domElement.removeEventListener('pointerup', host._onPointerUp);
    }
  }

  host.controls?.dispose();
  host.sunController?.disposeExtra?.();
  host.earthController?.disposeExtra?.();
  disposeObject3D(host.scene);

  if (host.renderer?.domElement && host.renderer.domElement.parentNode) {
    host.renderer.domElement.parentNode.removeChild(host.renderer.domElement);
  }
  disposeRenderer(host.renderer);
  host.renderer = null;
}
