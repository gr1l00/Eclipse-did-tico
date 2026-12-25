import { initPwa } from '../../shared/pwa/registerPwa.js';
import { mountObservatoryApp } from '../../shared/ui/observatoryLoop.js';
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

let uiRef = null;

mountObservatoryApp({
  cleanupPerfToggles,
  createScene: ({ requestRender, onContextLost, onContextRestored }) =>
    new SeasonsScene({
      container: document.getElementById('canvas-container'),
      labelsContainer: document.getElementById('labels-container'),
      orbitRadius: 68,
      earthRadius: 5.4,
      onBodySelect: (camPreset) => {
        uiRef?.setActiveCameraBtn(camPreset);
        requestRender();
      },
      onNeedRender: requestRender,
      onContextLost,
      onContextRestored,
    }),
  initUI: ({ sceneController, requestRender }) => {
    const ui = new UIController({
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
    uiRef = ui;

    function applyLessonStep(stepId, immediate = false) {
      const step = LESSON_STEPS.find((s) => s.id === stepId) || LESSON_STEPS[0];
      state.currentStepId = step.id;
      state.isPlaying = step.config.isPlaying;
      state.speed = step.config.speed;
      // Preserva state.axialTiltDeg e state.latitudeDeg escolhidos pelo usuário
      state.dayOfYear = step.config.dayOfYear;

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

    return {
      ui,
      needsNextFrame: () => sceneController.needsNextFrame(state),
    };
  },
  onFrame: (dt, { ui, sceneController }) => {
    if (state.isPlaying && dt > 0) {
      state.dayOfYear = normalizeDayOfYear(
        state.dayOfYear + DAYS_PER_SECOND_AT_1X * state.speed * dt
      );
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
  },
});
