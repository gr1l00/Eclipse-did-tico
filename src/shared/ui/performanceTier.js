const STORAGE_KEY = 'prisma:perf-mode';
const VALID_PREFS = { auto: true, light: true, full: true };
const SOFTWARE_RENDERER_RE = /swiftshader|llvmpipe|softpipe|microsoft basic render|vmware|virtualbox/i;
const MIN_FULL_TEXTURE_SIZE = 4096;

let cachedWebGLInfo = null;
let currentPreference = readStoredPreference();
let lastSyncedTier = null;
let lastSyncedReducedMotion = null;
const boundButtons = typeof WeakMap === 'function' ? new WeakMap() : null;

function isValidPref(value) {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(VALID_PREFS, value);
}

function readStoredPreference() {
  if (typeof window === 'undefined') return 'auto';
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return isValidPref(raw) ? raw : 'auto';
  } catch {
    return 'auto';
  }
}

function writeStoredPreference(pref) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, pref);
  } catch {
    // Modo privado ou WebView sem acesso ao localStorage.
  }
}

function getReducedMotionMql() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return null;
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)');
  } catch {
    return null;
  }
}

/**
 * Executa uma sondagem única de WebGL 2 / WebGL em canvas 1x1 descartável,
 * liberando o contexto imediatamente com WEBGL_lose_context.
 * @returns {{ available: boolean, webgl2: boolean, isSoftware: boolean, maxTextureSize: number, renderer: string }}
 */
export function probeWebGLInfo() {
  if (cachedWebGLInfo) {
    return {
      available: cachedWebGLInfo.available,
      webgl2: cachedWebGLInfo.webgl2,
      isSoftware: cachedWebGLInfo.isSoftware,
      maxTextureSize: cachedWebGLInfo.maxTextureSize,
      renderer: cachedWebGLInfo.renderer,
    };
  }

  const fallback = {
    available: false,
    webgl2: false,
    isSoftware: false,
    maxTextureSize: 0,
    renderer: '',
  };

  if (typeof document === 'undefined') {
    return { ...fallback };
  }

  let canvas = null;
  let gl = null;
  try {
    canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;

    let webgl2 = false;
    gl = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false });
    if (gl) {
      webgl2 = true;
    } else {
      gl =
        canvas.getContext('webgl', { failIfMajorPerformanceCaveat: false }) ||
        canvas.getContext('experimental-webgl', { failIfMajorPerformanceCaveat: false });
    }

    if (!gl) {
      cachedWebGLInfo = fallback;
      return { ...fallback };
    }

    let rawRenderer = '';
    try {
      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
      if (debugInfo) {
        rawRenderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '';
      }
      if (!rawRenderer) {
        rawRenderer = gl.getParameter(gl.RENDERER) || '';
      }
    } catch {
      rawRenderer = '';
    }

    let maxTextureSize = 0;
    try {
      const rawMax = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE));
      if (Number.isFinite(rawMax) && rawMax > 0) {
        maxTextureSize = rawMax;
      }
    } catch {
      maxTextureSize = 0;
    }

    const renderer = typeof rawRenderer === 'string' ? rawRenderer : String(rawRenderer || '');
    const isSoftware = SOFTWARE_RENDERER_RE.test(renderer);

    cachedWebGLInfo = {
      available: webgl2,
      webgl2,
      isSoftware,
      maxTextureSize,
      renderer,
    };
  } catch {
    cachedWebGLInfo = fallback;
  } finally {
    if (gl) {
      try {
        const loseCtx = gl.getExtension('WEBGL_lose_context');
        if (loseCtx && typeof loseCtx.loseContext === 'function') {
          loseCtx.loseContext();
        }
      } catch {
        // Ignora falhas ao liberar contexto temporário.
      }
    }
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
  }

  return { ...cachedWebGLInfo };
}

/**
 * Verificação ao vivo de `prefers-reduced-motion: reduce`.
 * @returns {boolean}
 */
export function isReducedMotion() {
  const mql = getReducedMotionMql();
  return Boolean(mql && mql.matches);
}

function detectAutoTier() {
  if (isReducedMotion()) return 'light';

  if (typeof navigator !== 'undefined') {
    if (typeof navigator.deviceMemory === 'number' && navigator.deviceMemory > 0 && navigator.deviceMemory <= 4) {
      return 'light';
    }
    if (
      typeof navigator.hardwareConcurrency === 'number' &&
      navigator.hardwareConcurrency > 0 &&
      navigator.hardwareConcurrency <= 4
    ) {
      return 'light';
    }
  }

  const gpu = probeWebGLInfo();
  if (!gpu.webgl2 || gpu.isSoftware || gpu.maxTextureSize < MIN_FULL_TEXTURE_SIZE) {
    return 'light';
  }

  return 'full';
}

/**
 * Retorna a preferência persistida do usuário: `'auto' | 'light' | 'full'`.
 * @returns {'auto' | 'light' | 'full'}
 */
export function getPerfPreference() {
  return currentPreference;
}

/**
 * Resolve o perfil efetivo atual: `'light' | 'full'`.
 * @returns {'light' | 'full'}
 */
export function getEffectivePerfTier() {
  if (currentPreference === 'light' || currentPreference === 'full') {
    return currentPreference;
  }
  return detectAutoTier();
}

/**
 * Indica se o modo leve está ativo.
 * @returns {boolean}
 */
export function isLightMode() {
  return getEffectivePerfTier() === 'light';
}

/**
 * Retorna os parâmetros de qualidade derivados do modo de desempenho atual.
 */
export function getQualityProfile() {
  const tier = getEffectivePerfTier();
  const isLight = tier === 'light';
  const reducedMotion = isReducedMotion();

  return {
    tier,
    isLight,
    reducedMotion,
    maxDpr: isLight ? 1 : 2,
    canvasMaxScale: isLight ? 1 : 1.75,
    antialias: !isLight,
    powerPreference: isLight ? 'default' : 'high-performance',
    precision: isLight ? 'mediump' : 'highp',
    shadows: !isLight,
    shadowMapSize: isLight ? 512 : 1024,
    prefer2D: isLight,
    targetFps: isLight ? 30 : 60,
  };
}

function buildChangeDetail() {
  const profile = getQualityProfile();
  return {
    preference: currentPreference,
    tier: profile.tier,
    isLight: profile.isLight,
    reducedMotion: profile.reducedMotion,
    profile,
  };
}

function syncDocumentPerf() {
  const tier = getEffectivePerfTier();
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.dataset.perf = tier;
  }
  return tier;
}

function emitPerfChange(force = false) {
  const detail = buildChangeDetail();
  syncDocumentPerf();

  const changed =
    force || detail.tier !== lastSyncedTier || detail.reducedMotion !== lastSyncedReducedMotion;
  lastSyncedTier = detail.tier;
  lastSyncedReducedMotion = detail.reducedMotion;

  if (changed && typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent('prisma:perf-change', { detail }));
  }

  return detail;
}

/**
 * Define e persiste a preferência de desempenho (`'auto' | 'light' | 'full'`),
 * sincroniza `document.documentElement.dataset.perf` e dispara `prisma:perf-change`.
 * @param {'auto' | 'light' | 'full'} pref
 */
export function setPerfPreference(pref) {
  if (!isValidPref(pref)) {
    return buildChangeDetail();
  }
  currentPreference = pref;
  writeStoredPreference(pref);
  return emitPerfChange(true);
}

/**
 * Alterna o modo efetivo entre `'light'` e `'full'`, salvando a escolha explícita.
 * @returns {'light' | 'full'}
 */
export function togglePerfPreference() {
  const next = getEffectivePerfTier() === 'light' ? 'full' : 'light';
  setPerfPreference(next);
  return next;
}

/**
 * Inscreve um callback para mudanças de perfil de desempenho ou `prefers-reduced-motion`.
 * @param {(detail: ReturnType<typeof buildChangeDetail>) => void} cb
 * @returns {() => void}
 */
export function onPerfChange(cb) {
  if (typeof cb !== 'function' || typeof window === 'undefined') {
    return () => {};
  }
  const handler = (event) => {
    cb(event.detail || buildChangeDetail());
  };
  window.addEventListener('prisma:perf-change', handler);
  return () => window.removeEventListener('prisma:perf-change', handler);
}

/**
 * Conecta um botão de alternância do Modo Leve, sincronizando ARIA, classes e rótulo.
 * Evita ligações duplicadas no mesmo elemento.
 * @param {HTMLElement | null} buttonEl
 * @returns {() => void}
 */
export function bindPerfToggle(buttonEl) {
  if (!buttonEl || typeof buttonEl.addEventListener !== 'function') {
    return () => {};
  }

  if (boundButtons && boundButtons.has(buttonEl)) {
    return boundButtons.get(buttonEl);
  }

  const syncButton = () => {
    const isLight = isLightMode();
    buttonEl.setAttribute('aria-pressed', String(isLight));
    buttonEl.classList.toggle('is-light-mode', isLight);
    buttonEl.classList.toggle('is-active', isLight);
    buttonEl.dataset.active = String(isLight);

    const lightTitle =
      buttonEl.dataset.titleLight ||
      'Modo leve ativado (clique para restaurar gráficos completos)';
    const fullTitle =
      buttonEl.dataset.titleFull ||
      'Ativar modo leve (melhora desempenho em computadores simples)';
    buttonEl.title = isLight ? lightTitle : fullTitle;

    const lightAria = buttonEl.dataset.ariaLight || 'Desativar modo leve';
    const fullAria = buttonEl.dataset.ariaFull || 'Ativar modo leve';
    buttonEl.setAttribute('aria-label', isLight ? lightAria : fullAria);

    const labelEl = buttonEl.querySelector('[data-perf-label]');
    const lightLabel = buttonEl.dataset.labelLight || 'Modo leve';
    const fullLabel = buttonEl.dataset.labelFull || 'Modo leve';
    if (labelEl) {
      labelEl.textContent = isLight ? lightLabel : fullLabel;
    } else if (
      buttonEl.children.length === 0 &&
      (buttonEl.dataset.labelLight || buttonEl.dataset.labelFull || !buttonEl.textContent.trim())
    ) {
      buttonEl.textContent = isLight ? lightLabel : fullLabel;
    }
  };

  const onClick = () => {
    togglePerfPreference();
  };

  buttonEl.addEventListener('click', onClick);
  const unsubscribe = onPerfChange(syncButton);
  syncButton();

  const cleanup = () => {
    buttonEl.removeEventListener('click', onClick);
    unsubscribe();
    if (boundButtons) boundButtons.delete(buttonEl);
  };

  if (boundButtons) boundButtons.set(buttonEl, cleanup);
  return cleanup;
}

// Sincronização inicial imediata ao carregar o módulo.
lastSyncedTier = syncDocumentPerf();
lastSyncedReducedMotion = isReducedMotion();

if (typeof window !== 'undefined') {
  window.addEventListener('prisma:toggle-perf', () => {
    togglePerfPreference();
  });

  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    currentPreference = readStoredPreference();
    emitPerfChange(false);
  });

  const reducedMotionMql = getReducedMotionMql();
  if (reducedMotionMql) {
    const onMotionChange = () => emitPerfChange(false);
    if (typeof reducedMotionMql.addEventListener === 'function') {
      reducedMotionMql.addEventListener('change', onMotionChange);
    } else if (typeof reducedMotionMql.addListener === 'function') {
      reducedMotionMql.addListener(onMotionChange);
    }
  }
}
