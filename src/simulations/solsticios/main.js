import * as THREE from 'three';
import { initPwa } from '../../shared/pwa/registerPwa.js';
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

// ~28 segundos por ano completo a 1.0x (~56 segundos no padrão 0.5x)
const DAYS_PER_SECOND_AT_1X = DAYS_PER_YEAR / 28;

const state = {
  isPlaying: false,
  speed: 0.5,
  axialTiltDeg: DEFAULT_AXIAL_TILT_DEG,
  latitudeDeg: DEFAULT_LATITUDE_DEG,
  dayOfYear: DAY_DEC_SOLSTICE,
  currentStepId: 'linhas',
  latLabelText: 'Campo Grande (20° S)',
  layers: {
    latLines: true,
    axis: true,
    sunRays: true,
    selectedLat: true,
    orbit: true,
    labels: true,
  },
};

const sceneController = new SeasonsScene({
  container: document.getElementById('canvas-container'),
  labelsContainer: document.getElementById('labels-container'),
  orbitRadius: 68,
  earthRadius: 5.4,
  onBodySelect: (camPreset) => {
    ui.setActiveCameraBtn(camPreset);
  },
});

const ui = new UIController({
  steps: LESSON_STEPS,
  state,
  callbacks: {
    onSelectStep: (stepId) => applyLessonStep(stepId),
    onTiltChange: (deg) => {
      state.axialTiltDeg = deg;
      ui.syncTilt(deg);
    },
    onLatitudeChange: (latDeg) => {
      state.latitudeDeg = latDeg;
      state.latLabelText = ui.syncLatitude(latDeg);
    },
    onCameraPreset: (preset) => {
      sceneController.applyCameraPreset(preset);
    },
    onLayerToggle: (key, checked) => {
      state.layers[key] = checked;
      sceneController.updateVisibility(state.layers);
    },
    onTogglePlay: () => {
      state.isPlaying = !state.isPlaying;
      ui.syncPlayback(state.isPlaying, state.speed);
    },
    onSetPlaying: (playing) => {
      state.isPlaying = playing;
      ui.syncPlayback(state.isPlaying, state.speed);
    },
    onSpeedChange: (speed) => {
      state.speed = speed;
      ui.syncPlayback(state.isPlaying, state.speed);
    },
    onSetDayOfYear: (day) => {
      state.dayOfYear = normalizeDayOfYear(day);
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
}

// Inicializa no Passo 1 com câmera posicionada imediatamente
applyLessonStep('linhas', true);

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (state.isPlaying) {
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
}

animate();
