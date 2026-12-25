import { createSafeResizeObserver } from './canvasDpr.js';
import {
  getQualityProfile,
  isLightMode,
  isReducedMotion,
  onPerfChange,
  probeWebGLInfo,
} from './performanceTier.js';

const WEBGL_STYLE_ID = 'prisma-webgl-ui-styles';
const MATERIAL_TEXTURE_KEYS = [
  'map',
  'normalMap',
  'bumpMap',
  'specularMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
  'alphaMap',
  'aoMap',
  'lightMap',
];

function ensureWebGLStyles() {
  if (typeof document === 'undefined' || document.getElementById(WEBGL_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = WEBGL_STYLE_ID;
  style.textContent = `
    .prisma-webgl-overlay {
      position: absolute;
      inset: 0;
      z-index: 20;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 1.25rem;
      background: rgba(5, 8, 17, 0.78);
      pointer-events: none;
    }
    .prisma-webgl-overlay__card {
      pointer-events: auto;
      max-width: 24rem;
      padding: 1.15rem 1.25rem;
      border-radius: var(--radius-lg, 16px);
      background: var(--obs-surface-strong, rgba(16, 21, 34, 0.96));
      color: var(--obs-ink, #f4f1ea);
      border: 1px solid var(--obs-border-strong, rgba(244, 241, 234, 0.22));
      box-shadow: var(--shadow-panel, 0 12px 32px rgba(0, 0, 0, 0.42));
      font-family: var(--font-sans, system-ui, sans-serif);
      text-align: left;
    }
    .prisma-webgl-overlay__title {
      margin: 0 0 0.4rem;
      font-size: 0.96rem;
      font-weight: 600;
      line-height: 1.3;
    }
    .prisma-webgl-overlay__text {
      margin: 0;
      font-size: 0.86rem;
      line-height: 1.45;
      color: var(--obs-ink-secondary, #b6becd);
    }
    .prisma-webgl-fallback {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      height: 100%;
      min-height: 18rem;
      padding: 1.5rem;
      background: var(--space-bg, #050811);
      color: var(--obs-ink, #f4f1ea);
      font-family: var(--font-sans, system-ui, sans-serif);
    }
    .prisma-webgl-fallback__card {
      width: min(30rem, 100%);
      padding: 1.5rem 1.6rem;
      border-radius: var(--radius-lg, 16px);
      background: var(--obs-surface-strong, rgba(16, 21, 34, 0.96));
      border: 1px solid var(--obs-border-strong, rgba(244, 241, 234, 0.22));
      box-shadow: var(--shadow-panel, 0 12px 32px rgba(0, 0, 0, 0.42));
    }
    .prisma-webgl-fallback__title {
      margin: 0 0 0.55rem;
      font-size: 1.1rem;
      font-weight: 600;
      line-height: 1.3;
      color: var(--obs-ink, #f4f1ea);
    }
    .prisma-webgl-fallback__message {
      margin: 0;
      font-size: 0.92rem;
      line-height: 1.5;
      color: var(--obs-ink-secondary, #b6becd);
    }
    .prisma-webgl-fallback__actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.6rem;
      margin-top: 1.15rem;
    }
    .prisma-webgl-fallback__btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 2.35rem;
      padding: 0.45rem 0.95rem;
      border-radius: var(--radius-md, 12px);
      border: 1px solid var(--obs-border-strong, rgba(244, 241, 234, 0.22));
      background: var(--obs-surface-hover, rgba(29, 37, 56, 0.92));
      color: var(--obs-ink, #f4f1ea);
      font: inherit;
      font-size: 0.86rem;
      font-weight: 600;
      text-decoration: none;
      cursor: pointer;
    }
    .prisma-webgl-fallback__btn--primary {
      background: var(--accent-earth, #5ca9ff);
      border-color: transparent;
      color: #050811;
    }
    .prisma-webgl-fallback__btn:hover {
      filter: brightness(1.08);
    }
  `;
  document.head.appendChild(style);
}

/**
 * Indica se WebGL 2 está disponível neste navegador/dispositivo (resultado em cache).
 * @returns {boolean}
 */
export function isWebGL2Available() {
  return probeWebGLInfo().available;
}

function mergeDefined(defaults, overrides) {
  const result = { ...defaults };
  if (!overrides || typeof overrides !== 'object') return result;
  for (const key in overrides) {
    if (Object.prototype.hasOwnProperty.call(overrides, key) && overrides[key] !== undefined) {
      result[key] = overrides[key];
    }
  }
  return result;
}

/**
 * Cria um `THREE.WebGLRenderer` respeitando o perfil de desempenho atual,
 * com nova tentativa em modo seguro mínimo em caso de falha.
 * Nunca lança exceção não tratada; retorna `null` se não for possível criar o renderer.
 *
 * @param {object} THREE
 * @param {object} [options]
 * @returns {{ renderer: object, profile: ReturnType<typeof getQualityProfile>, isSoftware: boolean } | null}
 */
export function createSafeWebGLRenderer(THREE, options = {}) {
  if (!THREE || typeof THREE.WebGLRenderer !== 'function') {
    return null;
  }

  const profile = getQualityProfile();
  const info = probeWebGLInfo();

  const primaryOptions = mergeDefined(
    {
      antialias: profile.antialias,
      powerPreference: profile.powerPreference,
      precision: profile.precision,
    },
    options
  );

  let renderer = null;
  try {
    renderer = new THREE.WebGLRenderer(primaryOptions);
  } catch {
    const fallbackOptions = {
      antialias: false,
      powerPreference: 'default',
      precision: 'mediump',
      alpha: Boolean(options && options.alpha),
      failIfMajorPerformanceCaveat: false,
    };
    if (options && options.canvas) {
      fallbackOptions.canvas = options.canvas;
    }
    try {
      renderer = new THREE.WebGLRenderer(fallbackOptions);
    } catch {
      return null;
    }
  }

  if (!renderer) return null;

  try {
    const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    if (typeof renderer.setPixelRatio === 'function') {
      renderer.setPixelRatio(Math.min(dpr, profile.maxDpr));
    }
  } catch {
    // Mantém o pixelRatio padrão do renderer em caso de restrição do ambiente.
  }

  return {
    renderer,
    profile,
    isSoftware: info.isSoftware,
  };
}

/**
 * Registra listeners de perda e restauração de contexto WebGL em um canvas,
 * exibindo aviso não bloqueante em português quando `container` é fornecido.
 *
 * @param {HTMLCanvasElement | null} canvas
 * @param {{ container?: HTMLElement | null, onLost?: (event: Event) => void, onRestored?: (event: Event) => void }} [opts]
 * @returns {() => void}
 */
export function attachContextLossHandlers(canvas, { container = null, onLost, onRestored } = {}) {
  if (!canvas || typeof canvas.addEventListener !== 'function') {
    return () => {};
  }

  let overlay = null;
  let adjustedPosition = false;

  const removeOverlay = () => {
    if (overlay && overlay.parentNode) {
      overlay.parentNode.removeChild(overlay);
    }
    overlay = null;
    if (adjustedPosition && container) {
      container.style.position = '';
      adjustedPosition = false;
    }
  };

  const showOverlay = () => {
    if (!container || typeof document === 'undefined') return;
    ensureWebGLStyles();
    removeOverlay();

    try {
      if (typeof window !== 'undefined' && window.getComputedStyle(container).position === 'static') {
        container.style.position = 'relative';
        adjustedPosition = true;
      }
    } catch {
      // Ignora caso getComputedStyle não esteja disponível.
    }

    const wrap = document.createElement('div');
    wrap.className = 'prisma-webgl-overlay';
    wrap.setAttribute('role', 'status');
    wrap.setAttribute('aria-live', 'polite');

    const card = document.createElement('div');
    card.className = 'prisma-webgl-overlay__card';

    const heading = document.createElement('p');
    heading.className = 'prisma-webgl-overlay__title';
    heading.textContent = 'Visualização 3D interrompida temporariamente';

    const body = document.createElement('p');
    body.className = 'prisma-webgl-overlay__text';
    body.textContent =
      'O navegador suspendeu o contexto gráfico WebGL. A simulação será restaurada automaticamente assim que a GPU voltar a responder.';

    card.appendChild(heading);
    card.appendChild(body);
    wrap.appendChild(card);
    container.appendChild(wrap);
    overlay = wrap;
  };

  const handleLost = (event) => {
    if (event && typeof event.preventDefault === 'function') {
      event.preventDefault();
    }
    showOverlay();
    if (typeof onLost === 'function') {
      onLost(event);
    }
  };

  const handleRestored = (event) => {
    removeOverlay();
    if (typeof onRestored === 'function') {
      onRestored(event);
    }
  };

  canvas.addEventListener('webglcontextlost', handleLost, false);
  canvas.addEventListener('webglcontextrestored', handleRestored, false);

  return () => {
    canvas.removeEventListener('webglcontextlost', handleLost, false);
    canvas.removeEventListener('webglcontextrestored', handleRestored, false);
    removeOverlay();
  };
}

/**
 * Renderiza um cartão acessível em português explicando que WebGL 2 não está disponível,
 * com botões opcionais de ação (ex.: abrir modo 2D, recarregar ou voltar ao catálogo).
 *
 * @param {HTMLElement | null} container
 * @param {{
 *   title?: string,
 *   message?: string,
 *   actions?: Array<{ label: string, onClick?: (event: Event) => void, href?: string, primary?: boolean }>
 * }} [opts]
 * @returns {HTMLElement | null}
 */
export function renderWebGLFallback(container, { title, message, actions } = {}) {
  if (!container || typeof document === 'undefined') return null;
  ensureWebGLStyles();

  const existing = container.querySelector('.prisma-webgl-fallback');
  if (existing && existing.parentNode) {
    existing.parentNode.removeChild(existing);
  }

  const wrapper = document.createElement('div');
  wrapper.className = 'prisma-webgl-fallback';
  wrapper.setAttribute('role', 'alert');
  wrapper.setAttribute('aria-live', 'polite');

  const card = document.createElement('div');
  card.className = 'prisma-webgl-fallback__card';

  const heading = document.createElement('h2');
  heading.className = 'prisma-webgl-fallback__title';
  heading.textContent = title || 'Visualização 3D indisponível neste dispositivo';

  const body = document.createElement('p');
  body.className = 'prisma-webgl-fallback__message';
  body.textContent =
    message ||
    'Este navegador ou placa gráfica não oferece suporte ao WebGL 2, necessário para exibir a cena em 3D. Tente recarregar a página, ativar a aceleração por hardware ou usar outro navegador.';

  card.appendChild(heading);
  card.appendChild(body);

  const actionList = Array.isArray(actions)
    ? actions
    : [
        {
          label: 'Recarregar página',
          primary: true,
          onClick: () => {
            if (typeof window !== 'undefined' && window.location) {
              window.location.reload();
            }
          },
        },
      ];

  if (actionList.length > 0) {
    const actionsRow = document.createElement('div');
    actionsRow.className = 'prisma-webgl-fallback__actions';

    for (const item of actionList) {
      if (!item || !item.label) continue;
      let control;
      if (item.href && typeof item.onClick !== 'function') {
        control = document.createElement('a');
        control.href = item.href;
      } else {
        control = document.createElement('button');
        control.type = 'button';
        if (typeof item.onClick === 'function') {
          control.addEventListener('click', item.onClick);
        }
      }
      control.className = item.primary
        ? 'prisma-webgl-fallback__btn prisma-webgl-fallback__btn--primary'
        : 'prisma-webgl-fallback__btn';
      control.textContent = item.label;
      actionsRow.appendChild(control);
    }

    if (actionsRow.childNodes.length > 0) {
      card.appendChild(actionsRow);
    }
  }

  wrapper.appendChild(card);
  container.appendChild(wrapper);
  return wrapper;
}

function disposeMaterial(material, disposedMaterials, disposedTextures) {
  if (!material || typeof material !== 'object' || disposedMaterials.has(material)) return;
  disposedMaterials.add(material);

  for (let i = 0; i < MATERIAL_TEXTURE_KEYS.length; i += 1) {
    const key = MATERIAL_TEXTURE_KEYS[i];
    const tex = material[key];
    if (tex && typeof tex === 'object' && !disposedTextures.has(tex)) {
      disposedTextures.add(tex);
      if (typeof tex.dispose === 'function') {
        try {
          tex.dispose();
        } catch {
          // Ignora textura já liberada.
        }
      }
    }
  }

  if (typeof material.dispose === 'function') {
    try {
      material.dispose();
    } catch {
      // Ignora material já liberado.
    }
  }
}

/**
 * Percorre um `THREE.Object3D` com segurança e libera geometrias, materiais e texturas,
 * evitando dupla liberação de recursos compartilhados.
 *
 * @param {object | null} root
 */
export function disposeObject3D(root) {
  if (!root || typeof root !== 'object') return;

  const disposedGeometries = new Set();
  const disposedMaterials = new Set();
  const disposedTextures = new Set();

  const visit = (node) => {
    if (!node || typeof node !== 'object') return;

    const geom = node.geometry;
    if (geom && typeof geom === 'object' && !disposedGeometries.has(geom)) {
      disposedGeometries.add(geom);
      if (typeof geom.dispose === 'function') {
        try {
          geom.dispose();
        } catch {
          // Ignora geometria já liberada.
        }
      }
    }

    const mat = node.material;
    if (Array.isArray(mat)) {
      for (let i = 0; i < mat.length; i += 1) {
        disposeMaterial(mat[i], disposedMaterials, disposedTextures);
      }
    } else if (mat) {
      disposeMaterial(mat, disposedMaterials, disposedTextures);
    }
  };

  if (typeof root.traverse === 'function') {
    root.traverse(visit);
  } else {
    const stack = [root];
    const seen = new Set();
    while (stack.length > 0) {
      const current = stack.pop();
      if (!current || seen.has(current)) continue;
      seen.add(current);
      visit(current);
      if (Array.isArray(current.children)) {
        for (let i = 0; i < current.children.length; i += 1) {
          stack.push(current.children[i]);
        }
      }
    }
  }
}

/**
 * Libera um `THREE.WebGLRenderer` e força a liberação do contexto WebGL com segurança.
 * @param {object | null} renderer
 */
export function disposeRenderer(renderer) {
  if (!renderer || typeof renderer !== 'object') return;
  try {
    if (typeof renderer.dispose === 'function') {
      renderer.dispose();
    }
  } catch {
    // Ignora falhas de descarte em contextos já perdidos.
  }
  try {
    if (typeof renderer.forceContextLoss === 'function') {
      renderer.forceContextLoss();
    }
  } catch {
    // Ignora caso o contexto já tenha sido encerrado.
  }
}

/**
 * Ciclo de vida compartilhado para cenas 3D embutidas nos laboratórios práticos
 * (resize fiel à altura medida, pausa em aba oculta, reduced-motion, context-loss e dispose).
 */
export function attachSceneLifecycle({
  container,
  renderer,
  scene,
  camera,
  controls,
  shouldAnimate = () => !isReducedMotion(),
  onFrame,
  onStaticRender,
  onActivate,
  onPerf,
  onContextLost,
}) {
  let active = true;
  let contextLost = false;
  let disposed = false;
  let rafId = null;

  function canRunLoop() {
    return !disposed && active && !contextLost && !document.hidden && Boolean(shouldAnimate());
  }

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function renderOnce(now = performance.now()) {
    if (disposed || !active || contextLost) return;
    if (typeof onStaticRender === 'function' && !canRunLoop()) {
      onStaticRender(now);
    } else if (typeof onFrame === 'function') {
      onFrame(now);
    }
    controls.update();
    renderer.render(scene, camera);
  }

  function animate(now) {
    rafId = null;
    if (!canRunLoop()) return;
    if (typeof onFrame === 'function') onFrame(now);
    controls.update();
    renderer.render(scene, camera);
    if (canRunLoop()) {
      rafId = requestAnimationFrame(animate);
    }
  }

  function syncLoop() {
    stopLoop();
    if (disposed || !active || contextLost || document.hidden) return;
    const running = canRunLoop();
    controls.enableDamping = running;
    if (running) {
      rafId = requestAnimationFrame(animate);
    } else {
      renderOnce();
    }
  }

  const onControlsChange = () => {
    if (!canRunLoop()) renderOnce();
  };
  controls.addEventListener('change', onControlsChange);

  const onVisibilityChange = () => {
    if (document.hidden) stopLoop();
    else syncLoop();
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  const syncSize = () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, getQualityProfile().maxDpr));
    renderer.setSize(w, h);
    if (!canRunLoop()) renderOnce();
  };

  const ro = createSafeResizeObserver(container, syncSize);

  const detachContext = attachContextLossHandlers(renderer.domElement, {
    container,
    onLost: (ev) => {
      contextLost = true;
      stopLoop();
      if (typeof onContextLost === 'function') onContextLost(ev, { active });
    },
    onRestored: () => {
      contextLost = false;
      syncLoop();
    },
  });

  const stopPerf = onPerfChange((detail) => {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, detail.profile.maxDpr));
    if (typeof onPerf === 'function') onPerf(detail);
    syncLoop();
  });

  return {
    renderOnce,
    syncLoop,
    setActive(nextActive) {
      const flag = Boolean(nextActive);
      if (flag === active) return;
      active = flag;
      if (!active) {
        stopLoop();
      } else {
        syncSize();
        if (typeof onActivate === 'function') onActivate();
        syncLoop();
      }
    },
    dispose() {
      disposed = true;
      active = false;
      stopLoop();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      controls.removeEventListener('change', onControlsChange);
      ro.disconnect();
      detachContext();
      stopPerf();
      controls.dispose();
      disposeObject3D(scene);
      disposeRenderer(renderer);
      container.replaceChildren();
    },
  };
}

/**
 * Gerencia montagem preguiçosa de um visualizador 3D com fallback para 2D e
 * descarte silencioso quando o contexto WebGL é perdido em segundo plano (oculto).
 */
export function createLazy3DController({
  host,
  fallbackNote,
  load,
  isActive,
  onSync,
  onFallbackTo2D,
  messages = {},
}) {
  let instance = null;
  let loading = false;
  let disposed = false;

  function setFallbackMessage(text) {
    if (!fallbackNote) return;
    if (text) {
      fallbackNote.textContent = text;
      fallbackNote.hidden = false;
    } else {
      fallbackNote.textContent = '';
      fallbackNote.hidden = true;
    }
  }

  function releaseInstance() {
    if (instance) {
      instance.dispose();
      instance = null;
    }
  }

  function triggerFallback(message) {
    if (disposed) return;
    releaseInstance();
    setFallbackMessage(message);
    onFallbackTo2D();
  }

  if (messages.initialNoWebGL && !isWebGL2Available()) {
    setFallbackMessage(messages.initialNoWebGL);
  } else if (messages.initialLightMode && isLightMode()) {
    setFallbackMessage(messages.initialLightMode);
  }

  async function ensure() {
    if (!isWebGL2Available()) {
      triggerFallback(
        messages.noWebGL || 'WebGL 2 indisponível neste navegador — exibindo em modo 2D.'
      );
      return;
    }
    if (instance) {
      instance.setActive(true);
      onSync(instance);
      return;
    }
    if (loading || disposed) return;
    loading = true;
    try {
      const mountFn = await load();
      if (disposed) return;
      instance = mountFn(host, {
        onContextLost: (_ev, { active } = {}) => {
          if (disposed) return;
          if (!active || !isActive()) {
            // Contexto perdido enquanto oculto: descarta em silêncio sem alterar o modo 2D atual
            releaseInstance();
            return;
          }
          triggerFallback(
            messages.contextLost ||
              'O contexto gráfico 3D foi perdido — alternado automaticamente para 2D.'
          );
        },
      });
      if (!isActive()) {
        instance.setActive(false);
        return;
      }
      setFallbackMessage('');
      onSync(instance);
    } catch {
      if (!isActive()) {
        releaseInstance();
        return;
      }
      triggerFallback(
        messages.loadError ||
          'Não foi possível iniciar o modo 3D neste dispositivo — exibindo em 2D.'
      );
    } finally {
      loading = false;
    }
  }

  return {
    ensure,
    deactivate() {
      instance?.setActive(false);
    },
    setFallbackMessage,
    getInstance: () => instance,
    dispose() {
      disposed = true;
      releaseInstance();
    },
  };
}
