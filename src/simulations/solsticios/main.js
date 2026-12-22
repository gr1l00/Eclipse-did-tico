import { initPwa } from '../../shared/pwa/registerPwa.js';
import { getQualityProfile, onPerfChange } from '../../shared/ui/performanceTier.js';
import { initPerfToggles } from '../../shared/ui/theme.js';
import { LESSON_STEPS } from './data/lessonSteps.js';
import {
  DAYS_PER_YEAR,
  DAY_DEC_SOLSTICE,
  DEFAULT_AXIAL_TILT_DEG,
  DEFAULT_LATITUDE_DEG,
  computeSeasonsState,
  normalizeDayOfYear,
} from './physics/seasonsMath.js';
import { SeasonsScene } from './scene/SeasonsScene.js';
import { UIController } from './ui/UIController.js';

initPwa();
const cleanupPerfToggles = initPerfToggles();

// ~28 segundos por ano completo a 1.0x (~56 segundos no padrão 0.5x)
const DAYS_PER_SECOND_AT_1X = DAYS_PER_YEAR / 28;

const state = {
  isPlaying: false,
  speed: 0.5,
  axialTiltDeg: DEFAULT_AXIAL_TILT_DEG,
  latitudeDeg: DEFAULT_LATITUDE_DEG,
  dayOfYear: DAY_DEC_SOLSTICE,
  currentStepId: 'linhas',
  latLabelText: '13° S · meio-dia',
  layers: {
    latLines: true,
    axis: true,
    sunRays: true,
    selectedLat: true,
    orbit: true,
    labels: true,
  },
};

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

const sceneController = new SeasonsScene({
  container: document.getElementById('canvas-container'),
  labelsContainer: document.getElementById('labels-container'),
  orbitRadius: 68,
  earthRadius: 5.4,
  onBodySelect: (camPreset) => {
    ui?.setActiveCameraBtn(camPreset);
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
        state.axialTiltDeg = deg;
        ui.syncTilt(deg);
        requestRender();
      },
      onLatitudeChange: (latDeg) => {
        state.latitudeDeg = latDeg;
        state.latLabelText = ui.syncLatitude(latDeg);
        requestRender();
      },
      onCameraPreset: (preset) => {
        sceneController.applyCameraPreset(preset);
        requestRender();
      },
      onLayerToggle: (key, checked) => {
        state.layers[key] = checked;
        sceneController.updateVisibility(state.layers);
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
      onSetDayOfYear: (day) => {
        state.dayOfYear = normalizeDayOfYear(day);
        requestRender();
      },
    },
  });

  function applyLessonStep(stepId, immediate = false) {
    const step = LESSON_STEPS.find((s) => s.id === stepId) || LESSON_STEPS[0];
    state.currentStepId = step.id;
    state.isPlaying = step.config.isPlaying;
    state.speed = step.config.speed;
    // Preserva state.axialTiltDeg e state.latitudeDeg escolhidos pelo usuário

    if (step.config.dayOfYear !== null) {
      state.dayOfYear = step.config.dayOfYear;
    }

    sceneController.updateBodies(state, 0);
    sceneController.updateVisibility(state.layers);
    sceneController.applyCameraPreset(step.config.cameraMode, immediate);
    ui.setActiveCameraBtn(step.config.cameraMode);

    ui.renderActiveStep(step);
    ui.syncTilt(state.axialTiltDeg);
    state.latLabelText = ui.syncLatitude(state.latitudeDeg);
    ui.syncPlayback(state.isPlaying, state.speed);
    requestRender();
  }

  // Inicializa no Passo 1 com câmera posicionada imediatamente
  applyLessonStep('linhas', true);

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
    state.dayOfYear = normalizeDayOfYear(state.dayOfYear + DAYS_PER_SECOND_AT_1X * state.speed * dt);
  }

  sceneController.updateBodies(state, dt);

  const astro = computeSeasonsState({
    dayOfYear: state.dayOfYear,
    axialTiltDeg: state.axialTiltDeg,
    latitudeDeg: state.latitudeDeg,
  });

  ui.updateHUD(astro);
  ui.updateTimeline(state.dayOfYear, astro);

  sceneController.render(state.layers, state, state.latLabelText);

  if (renderDirty || sceneController.needsNextFrame(state)) {
    rafId = requestAnimationFrame(animate);
  } else {
    lastFrameTime = 0;
  }
}
