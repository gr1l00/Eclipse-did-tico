import { initPwa } from '../../shared/pwa/registerPwa.js';
import { getQualityProfile, onPerfChange } from '../../shared/ui/performanceTier.js';
import { initPerfToggles } from '../../shared/ui/theme.js';
import { LESSON_STEPS } from './data/lessonSteps.js';
import {
  DEFAULT_NODE_LINE_ANGLE,
  EARTH_ORBIT_RATE,
  MOON_ORBIT_RATE,
  MOON_TO_EARTH_ORBIT_RATIO,
  computeAstronomicalState,
  normalizeRadians,
} from './physics/orbitalMath.js';
import { EclipseScene } from './scene/EclipseScene.js';
import { UIController } from './ui/UIController.js';

initPwa();
const cleanupPerfToggles = initPerfToggles();

const state = {
  isPlaying: false,
  speed: 0.5,
  tiltDegrees: 5.0,
  earthOrbitAngle: 0,
  moonOrbitAngle: Math.PI / 4,
  nodeLineAngle: DEFAULT_NODE_LINE_ANGLE,
  currentStepId: 'slide1',
  showAlignmentLine: false,
  layers: {
    earthPlane: true,
    lunarPlane: true,
    nodesLine: true,
    shadows: true,
    labels: true,
    moonMark: true,
  },
};

function setEarthAngleCoherently(newEarthRad) {
  const delta = newEarthRad - state.earthOrbitAngle;
  state.moonOrbitAngle = normalizeRadians(state.moonOrbitAngle + delta * MOON_TO_EARTH_ORBIT_RATIO);
  state.earthOrbitAngle = normalizeRadians(newEarthRad);
}

let rafId = null;
let lastFrameTime = 0;
let isContextLost = false;
let isDisposed = false;
let renderDirty = true;
let currentProfile = getQualityProfile();

function stopLoop() {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
  lastFrameTime = 0;
}

function requestRender() {
  if (isDisposed || isContextLost || document.hidden) return;
  renderDirty = true;
  if (rafId === null) {
    rafId = requestAnimationFrame(animate);
  }
}

let ui = null;

const sceneController = new EclipseScene({
  container: document.getElementById('canvas-container'),
  labelsContainer: document.getElementById('labels-container'),
  earthOrbitRadius: 75,
  moonOrbitRadius: 20,
  onBodySelect: (target) => {
    if (ui && (target === 'earth' || target === 'moon' || target === 'sun')) {
      ui.setActiveFocusBtn(target);
      ui.setActiveCameraBtn(null);
    }
    requestRender();
  },
  onNeedRender: () => requestRender(),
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
  ['lesson-rail', 'right-cards', 'btn-open-rail', 'orbit-hint'].forEach((id) => {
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
} else {
  ui = new UIController({
    steps: LESSON_STEPS,
    state,
    callbacks: {
      onSelectStep: (stepId) => applyLessonStep(stepId),
      onTiltChange: (deg) => {
        state.tiltDegrees = deg;
        ui.syncTilt(deg);
        requestRender();
      },
      onCameraPreset: (preset) => {
        sceneController.applyCameraPreset(preset);
        ui.setActiveFocusBtn('sun');
        requestRender();
      },
      onFocusBody: (body) => {
        sceneController.focusOnTarget(body);
        requestRender();
      },
      onLayerToggle: (key, checked) => {
        state.layers[key] = checked;
        sceneController.updateVisibility(state.layers, state.showAlignmentLine);
        requestRender();
      },
      onTogglePlay: () => {
        state.isPlaying = !state.isPlaying;
        ui.syncPlayback(state.isPlaying, state.speed);
        requestRender();
      },
      onSetPlaying: (playing) => {
        state.isPlaying = playing;
        ui.syncPlayback(state.isPlaying, state.speed);
        requestRender();
      },
      onSpeedChange: (speed) => {
        state.speed = speed;
        ui.syncPlayback(state.isPlaying, state.speed);
        requestRender();
      },
      onSetEarthAngle: (rad) => {
        setEarthAngleCoherently(rad);
        requestRender();
      },
    },
  });

  function applyLessonStep(stepId, immediate = false) {
    const step = LESSON_STEPS.find((s) => s.id === stepId) || LESSON_STEPS[0];
    state.currentStepId = step.id;
    state.isPlaying = step.config.isPlaying;
    state.speed = step.config.speed;
    state.showAlignmentLine = step.config.showAlignmentLine;
    // Preserva state.tiltDegrees escolhido pelo usuário (padrão inicial = 5°)

    if (step.config.earthOrbitAngle !== null) {
      state.earthOrbitAngle = step.config.earthOrbitAngle;
    }
    if (step.config.moonOrbitAngle !== null) {
      state.moonOrbitAngle = step.config.moonOrbitAngle;
    }

    // Atualiza posições imediatamente antes de posicionar a câmera para o alvo exato
    sceneController.updateBodies(state, 0);
    sceneController.updateVisibility(state.layers, state.showAlignmentLine);
    sceneController.applyCameraPreset(step.config.cameraMode, immediate);

    if (
      step.config.cameraMode === 'focus-earth' ||
      step.config.cameraMode === 'solar-closeup' ||
      step.config.cameraMode === 'lunar-closeup'
    ) {
      ui.setActiveFocusBtn('earth');
      ui.setActiveCameraBtn(null);
    } else {
      ui.setActiveFocusBtn('sun');
      ui.setActiveCameraBtn('free');
    }

    ui.renderActiveStep(step);
    ui.syncTilt(state.tiltDegrees);
    ui.syncPlayback(state.isPlaying, state.speed);
    requestRender();
  }

  // Inicializa no Passo 1
  applyLessonStep('slide1', true);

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
  window.addEventListener('pagehide', onPageHide);
  window.addEventListener('pageshow', onPageShow);
}

function animate(now) {
  rafId = null;
  if (isDisposed || isContextLost || document.hidden) return;

  // Limita taxa de quadros no Modo Leve (30 FPS) preservando velocidade física real
  const targetFps = currentProfile?.targetFps || 60;
  const minIntervalMs = targetFps < 55 ? 1000 / targetFps : 0;
  if (!renderDirty && minIntervalMs > 0 && lastFrameTime > 0 && now - lastFrameTime < minIntervalMs - 1) {
    rafId = requestAnimationFrame(animate);
    return;
  }

  const dt = lastFrameTime > 0 ? Math.min((now - lastFrameTime) / 1000, 0.1) : 0;
  lastFrameTime = now;
  renderDirty = false;

  if (state.isPlaying && dt > 0) {
    state.earthOrbitAngle = normalizeRadians(
      state.earthOrbitAngle + EARTH_ORBIT_RATE * state.speed * dt
    );
    state.moonOrbitAngle = normalizeRadians(
      state.moonOrbitAngle + MOON_ORBIT_RATE * state.speed * dt
    );
  }

  const positions = sceneController.updateBodies(state, dt);

  const astro = computeAstronomicalState({
    ...positions,
    nodeLineAngle: state.nodeLineAngle,
    tiltDegrees: state.tiltDegrees,
  });

  // Aplica efeito visual de "Lua de Sangue" quando a Lua mergulha na umbra terrestre
  sceneController.setLunarEclipseIntensity(astro.lunarEclipseIntensity);

  ui.updateHUD(astro);
  ui.updateTimeline(state.earthOrbitAngle, state.nodeLineAngle, state.tiltDegrees);

  sceneController.render(state.layers);

  if (renderDirty || sceneController.needsNextFrame(state)) {
    rafId = requestAnimationFrame(animate);
  } else {
    lastFrameTime = 0;
  }
}
