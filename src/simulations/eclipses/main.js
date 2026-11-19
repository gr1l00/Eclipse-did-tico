import * as THREE from 'three';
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
import { initPwa } from '../../shared/pwa/registerPwa.js';

initPwa();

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

const sceneController = new EclipseScene({
  container: document.getElementById('canvas-container'),
  labelsContainer: document.getElementById('labels-container'),
  earthOrbitRadius: 75,
  moonOrbitRadius: 20,
  onBodySelect: (target) => {
    if (target === 'earth' || target === 'moon' || target === 'sun') {
      ui.setActiveFocusBtn(target);
      ui.setActiveCameraBtn(null);
    }
  },
});

const ui = new UIController({
  steps: LESSON_STEPS,
  state,
  callbacks: {
    onSelectStep: (stepId) => applyLessonStep(stepId),
    onTiltChange: (deg) => {
      state.tiltDegrees = deg;
      ui.syncTilt(deg);
    },
    onCameraPreset: (preset) => {
      sceneController.applyCameraPreset(preset);
      ui.setActiveFocusBtn('sun');
    },
    onFocusBody: (body) => sceneController.focusOnTarget(body),
    onLayerToggle: (key, checked) => {
      state.layers[key] = checked;
      sceneController.updateVisibility(state.layers, state.showAlignmentLine);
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
    onSetEarthAngle: (rad) => {
      setEarthAngleCoherently(rad);
    },
  },
});

function applyLessonStep(stepId) {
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
  sceneController.applyCameraPreset(step.config.cameraMode);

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
}

// Inicializa no Passo 1
applyLessonStep('slide1');

// Loop principal de simulação
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (state.isPlaying) {
    state.earthOrbitAngle = normalizeRadians(state.earthOrbitAngle + EARTH_ORBIT_RATE * state.speed * dt);
    state.moonOrbitAngle = normalizeRadians(state.moonOrbitAngle + MOON_ORBIT_RATE * state.speed * dt);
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
}

animate();
