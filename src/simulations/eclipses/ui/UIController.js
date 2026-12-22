import {
  DEG_TO_RAD,
  RAD_TO_DEG,
  formatYearDate,
  getFavorableYearBands,
} from '../physics/orbitalMath.js';
import { renderMoonPhaseSVG } from './moonPhaseSvg.js';

const SPEED_OPTIONS = [0.25, 0.5, 1.0, 2.0];

const ACCENT_MAP = {
  earth: { color: 'var(--accent-earth)', soft: 'var(--accent-earth-soft)' },
  sun: { color: 'var(--accent-sun)', soft: 'var(--accent-sun-soft)' },
  'node-a': { color: 'var(--accent-node-a)', soft: 'var(--accent-node-a-soft)' },
  lunar: { color: 'var(--accent-lunar)', soft: 'var(--accent-lunar-soft)' },
  'node-b': { color: 'var(--accent-node-b)', soft: 'var(--accent-node-b-soft)' },
};

function isFullscreenEnabled() {
  return Boolean(document.fullscreenEnabled || document.webkitFullscreenEnabled);
}

function getFullscreenElement() {
  return document.fullscreenElement || document.webkitFullscreenElement || null;
}

function toggleDocumentFullscreen() {
  if (!isFullscreenEnabled()) return;
  if (getFullscreenElement()) {
    const exitFn = document.exitFullscreen || document.webkitExitFullscreen;
    if (typeof exitFn === 'function') {
      try {
        Promise.resolve(exitFn.call(document)).catch(() => {});
      } catch {
        // Ignora rejeição em navegadores restritivos.
      }
    }
  } else {
    const root = document.documentElement;
    const reqFn = root.requestFullscreen || root.webkitRequestFullscreen;
    if (typeof reqFn === 'function') {
      try {
        Promise.resolve(reqFn.call(root)).catch(() => {});
      } catch {
        // Ignora rejeição em navegadores restritivos.
      }
    }
  }
}

export class UIController {
  constructor({ steps, state, callbacks }) {
    this.steps = steps;
    this.state = state;
    this.cb = callbacks;

    this._lastTrackKey = '';
    this._lastMoonKey = '';
    this._lastHudKey = '';
    this._lastTimelineKey = '';
    this._draggingTimeline = false;
    this._wasPlayingBeforeDrag = false;
    this._cleanups = [];
    this._hintTimer = null;

    this._cacheElements();
    this._renderStepsList();
    this._bindEvents();
    this._applyInitialResponsiveState();
    this._syncTopbarOffset();
    this._setupAutoHideHint();
  }

  _syncTopbarOffset() {
    const topbar = document.querySelector('.topbar');
    if (!topbar) return;
    const isCompact = window.innerWidth <= 980 || document.documentElement.classList.contains('projector-mode');
    if (!isCompact) {
      document.documentElement.style.removeProperty('--side-panel-top');
      return;
    }
    const rect = topbar.getBoundingClientRect();
    if (rect.height > 0) {
      document.documentElement.style.setProperty('--side-panel-top', `${Math.ceil(rect.bottom + 10)}px`);
    }
  }

  _addCleanup(fn) {
    this._cleanups.push(fn);
  }

  _on(target, type, handler, options) {
    if (!target) return;
    target.addEventListener(type, handler, options);
    this._addCleanup(() => target.removeEventListener(type, handler, options));
  }

  _isCompactViewport() {
    const w = window.innerWidth;
    if (w <= 860) return true;
    return w <= 1040 && document.documentElement.classList.contains('projector-mode');
  }

  _setRailCollapsed(collapsed) {
    this.el.rail.classList.toggle('is-collapsed', collapsed);
    this.el.rail.inert = collapsed;
    this.el.btnOpenRail.hidden = !collapsed;
  }

  _setHudHidden(hidden) {
    this.el.rightCards.hidden = hidden;
    this.el.btnToggleHud.setAttribute('aria-expanded', String(!hidden));
    this.el.btnToggleHud.classList.toggle('is-active', !hidden);
  }

  _applyInitialResponsiveState() {
    if (this._isCompactViewport()) {
      this._setRailCollapsed(true);
      this._setHudHidden(true);
    }
  }

  _cacheElements() {
    const byId = (id) => document.getElementById(id);
    this.el = {
      stepsList: byId('steps-list'),
      rail: byId('lesson-rail'),
      btnCloseRail: byId('btn-close-rail'),
      btnOpenRail: byId('btn-open-rail'),

      sliderTilt: byId('slider-tilt'),
      tiltVal: byId('tilt-val'),
      tiltChips: [...document.querySelectorAll('.chip-btn[data-tilt]')],

      camBtns: [...document.querySelectorAll('.seg-btn[data-cam]')],
      focusBtns: [...document.querySelectorAll('.seg-btn[data-focus]')],

      btnLayers: byId('btn-layers'),
      layersPopover: byId('layers-popover'),
      chkEarthPlane: byId('chk-earth-plane'),
      chkLunarPlane: byId('chk-lunar-plane'),
      chkNodesLine: byId('chk-nodes-line'),
      chkShadows: byId('chk-shadows'),
      chkLabels: byId('chk-labels'),
      chkMoonMark: byId('chk-moon-mark'),

      btnProjector: byId('btn-projector'),
      btnFullscreen: byId('btn-fullscreen'),

      btnToggleHud: byId('btn-toggle-hud'),
      rightCards: byId('right-cards'),
      hudMoonSvg: byId('hud-moon-svg'),
      hudPhase: byId('hud-phase'),
      hudAngle: byId('hud-angle'),
      hudZone: byId('hud-zone'),
      hudZoneText: byId('hud-zone-text'),
      hudAlert: byId('hud-alert'),

      lessonCard: byId('lesson-card'),
      lessonTitle: byId('lesson-title'),
      lessonBody: byId('lesson-body'),
      lessonSummary: byId('lesson-summary'),
      lessonTip: byId('lesson-tip'),
      lessonQuiz: byId('lesson-quiz'),
      lessonQuestion: byId('lesson-question'),
      btnRevealAnswer: byId('btn-reveal-answer'),
      lessonAnswer: byId('lesson-answer'),
      btnToggleLesson: byId('btn-toggle-lesson'),
      lessonChevron: byId('lesson-chevron'),

      tlRestart: byId('tl-restart'),
      tlPlay: byId('tl-play'),
      tlIconPlay: byId('tl-icon-play'),
      tlIconPause: byId('tl-icon-pause'),
      tlTrack: byId('tl-track'),
      tlThumb: byId('tl-thumb'),
      tlRange: byId('tl-range'),
      tlDay: byId('tl-day'),
      tlMonth: byId('tl-month'),
      tlSpeed: byId('tl-speed'),

      orbitHint: byId('orbit-hint'),
    };
  }

  _renderStepsList() {
    this.el.stepsList.innerHTML = '';
    this.stepButtons = new Map();

    this.steps.forEach((step) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'step-btn';
      btn.dataset.stepId = step.id;
      const accent = ACCENT_MAP[step.accent] || ACCENT_MAP.earth;
      btn.style.setProperty('--step-accent', accent.color);
      btn.style.setProperty('--step-accent-soft', accent.soft);

      btn.innerHTML = `
        <span class="step-btn__num">${step.number}</span>
        <span class="step-btn__content">
          <span class="step-btn__title">${step.shortTitle}</span>
        </span>
      `;
      btn.addEventListener('click', () => {
        this.cb.onSelectStep(step.id);
        if (this._isCompactViewport()) {
          this._setRailCollapsed(true);
        }
      });
      this.el.stepsList.appendChild(btn);
      this.stepButtons.set(step.id, btn);
    });
  }

  _bindEvents() {
    // Recolher / abrir roteiro esquerdo (em telas compactas, exibe um painel por vez)
    this.el.btnCloseRail.addEventListener('click', () => {
      this._setRailCollapsed(true);
    });

    this.el.btnOpenRail.addEventListener('click', () => {
      if (this._isCompactViewport()) {
        this._setHudHidden(true);
      }
      this._setRailCollapsed(false);
    });

    // Inclinação (slider + chips rápidos)
    this.el.sliderTilt.addEventListener('input', (e) => {
      this.cb.onTiltChange(parseFloat(e.target.value));
    });

    this.el.tiltChips.forEach((chip) => {
      chip.addEventListener('click', () => {
        const val = parseFloat(chip.dataset.tilt);
        this.cb.onTiltChange(val);
      });
    });

    // Câmera
    this.el.camBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.setActiveCameraBtn(btn.dataset.cam);
        this.setActiveFocusBtn(null);
        this.cb.onCameraPreset(btn.dataset.cam);
      });
    });

    // Foco em astros
    this.el.focusBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.setActiveFocusBtn(btn.dataset.focus);
        this.setActiveCameraBtn(null);
        this.cb.onFocusBody(btn.dataset.focus);
      });
    });

    // Popover de camadas
    this.el.btnLayers.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = this.el.layersPopover.hidden;
      this.el.layersPopover.hidden = !willOpen;
      this.el.btnLayers.setAttribute('aria-expanded', String(willOpen));
      this.el.btnLayers.classList.toggle('is-active', willOpen);
    });

    this._on(document, 'click', (e) => {
      if (!this.el.layersPopover.hidden && !e.target.closest('.popover-anchor')) {
        this.el.layersPopover.hidden = true;
        this.el.btnLayers.setAttribute('aria-expanded', 'false');
        this.el.btnLayers.classList.remove('is-active');
      }
    });

    const layerBindings = [
      [this.el.chkEarthPlane, 'earthPlane'],
      [this.el.chkLunarPlane, 'lunarPlane'],
      [this.el.chkNodesLine, 'nodesLine'],
      [this.el.chkShadows, 'shadows'],
      [this.el.chkLabels, 'labels'],
      [this.el.chkMoonMark, 'moonMark'],
    ];
    layerBindings.forEach(([input, key]) => {
      input.addEventListener('change', (e) => this.cb.onLayerToggle(key, e.target.checked));
    });

    // Modo projetor
    this.el.btnProjector.addEventListener('click', () => {
      const enabled = document.documentElement.classList.toggle('projector-mode');
      this.el.btnProjector.setAttribute('aria-pressed', String(enabled));
      if (enabled && this._isCompactViewport() && !this.el.rightCards.hidden) {
        this._setRailCollapsed(true);
      }
      this._syncTopbarOffset();
    });

    // Tela cheia (com fallback webkit*)
    if (this.el.btnFullscreen) {
      if (!isFullscreenEnabled()) {
        this.el.btnFullscreen.hidden = true;
      } else {
        const syncFs = () => {
          const active = Boolean(getFullscreenElement());
          this.el.btnFullscreen.setAttribute('aria-pressed', String(active));
          this.el.btnFullscreen.classList.toggle('is-active', active);
        };
        this._on(this.el.btnFullscreen, 'click', toggleDocumentFullscreen);
        this._on(document, 'fullscreenchange', syncFs);
        this._on(document, 'webkitfullscreenchange', syncFs);
        syncFs();
      }
    }

    // Recolhe automaticamente painéis sobrepostos ao estreitar a janela
    let wasCompact = this._isCompactViewport();
    this._on(window, 'resize', () => {
      const isCompact = this._isCompactViewport();
      if (isCompact && !wasCompact) {
        this._setRailCollapsed(true);
        this._setHudHidden(true);
      }
      wasCompact = isCompact;
      this._syncTopbarOffset();
    });

    const topbar = document.querySelector('.topbar');
    if (topbar && typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(() => this._syncTopbarOffset());
      ro.observe(topbar);
      this._addCleanup(() => ro.disconnect());
    }

    // Alternar painel de observação direito (em telas compactas, fecha o roteiro ao abrir)
    this.el.btnToggleHud.addEventListener('click', () => {
      const willHide = !this.el.rightCards.hidden;
      if (!willHide && this._isCompactViewport()) {
        this._setRailCollapsed(true);
      }
      this._setHudHidden(willHide);
    });

    // Recolher/expandir explicação do passo
    this.el.btnToggleLesson.addEventListener('click', () => {
      const hidden = !this.el.lessonBody.hidden;
      this.el.lessonBody.hidden = hidden;
      this.el.btnToggleLesson.setAttribute('aria-expanded', String(!hidden));
      this.el.lessonChevron.style.transform = hidden ? 'rotate(-90deg)' : '';
    });

    // Revelar resposta no Passo 5
    this.el.btnRevealAnswer.addEventListener('click', () => {
      this.el.btnRevealAnswer.hidden = true;
      this.el.lessonAnswer.hidden = false;
    });

    // Linha do tempo inferior
    this.el.tlPlay.addEventListener('click', () => this.cb.onTogglePlay());
    this.el.tlRestart.addEventListener('click', () => this.cb.onSetEarthAngle(0));
    this.el.tlSpeed.addEventListener('click', () => {
      const next = SPEED_OPTIONS.find((v) => v > this.state.speed + 1e-6) ?? SPEED_OPTIONS[0];
      this.cb.onSpeedChange(next);
    });

    this.el.tlRange.addEventListener('pointerdown', () => {
      this._draggingTimeline = true;
      this._wasPlayingBeforeDrag = this.state.isPlaying;
      if (this.state.isPlaying) this.cb.onSetPlaying(false);
    });

    const endDrag = () => {
      if (!this._draggingTimeline) return;
      this._draggingTimeline = false;
      if (this._wasPlayingBeforeDrag) this.cb.onSetPlaying(true);
    };
    this._on(window, 'pointerup', endDrag);
    this._on(window, 'pointercancel', endDrag);

    this.el.tlRange.addEventListener('input', (e) => {
      const deg = parseFloat(e.target.value);
      this.cb.onSetEarthAngle(deg * DEG_TO_RAD);
    });

    // Atalhos de teclado úteis para o professor no projetor (respeitando controles nativos focados)
    this._on(window, 'keydown', (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) {
        return;
      }
      if (e.code === 'Space') {
        if (tag === 'BUTTON' || tag === 'A') return;
        e.preventDefault();
        this.cb.onTogglePlay();
      } else if (e.key >= '1' && e.key <= String(this.steps.length)) {
        const step = this.steps[Number(e.key) - 1];
        if (step) this.cb.onSelectStep(step.id);
      } else if (e.key === 'p' || e.key === 'P') {
        this.el.btnProjector.click();
      } else if ((e.key === 'f' || e.key === 'F') && isFullscreenEnabled()) {
        e.preventDefault();
        toggleDocumentFullscreen();
      }
    });
  }

  _setupAutoHideHint() {
    const hideHint = () => this.el.orbitHint?.classList.add('is-hidden');
    this._on(window, 'pointerdown', hideHint, { once: true });
    this._hintTimer = window.setTimeout(hideHint, 9000);
  }

  setActiveCameraBtn(camId) {
    this.el.camBtns.forEach((btn) => btn.classList.toggle('is-active', btn.dataset.cam === camId));
  }

  setActiveFocusBtn(bodyId) {
    this.el.focusBtns.forEach((btn) => btn.classList.toggle('is-active', btn.dataset.focus === bodyId));
  }

  renderActiveStep(step) {
    this.stepButtons.forEach((btn, id) => {
      btn.classList.toggle('is-active', id === step.id);
    });

    this.el.lessonCard.dataset.accent = step.accent;
    this.el.lessonTitle.textContent = step.title;
    this.el.lessonSummary.textContent = step.summary;

    if (step.tip) {
      this.el.lessonTip.textContent = step.tip;
      this.el.lessonTip.hidden = false;
    } else {
      this.el.lessonTip.hidden = true;
    }

    if (step.question && step.answer) {
      this.el.lessonQuiz.hidden = false;
      this.el.lessonQuestion.textContent = step.question;
      this.el.lessonAnswer.textContent = step.answer;
      this.el.lessonAnswer.hidden = true;
      this.el.btnRevealAnswer.hidden = false;
    } else {
      this.el.lessonQuiz.hidden = true;
    }

    // Expande o card de explicação ao trocar de passo
    this.el.lessonBody.hidden = false;
    this.el.btnToggleLesson.setAttribute('aria-expanded', 'true');
    this.el.lessonChevron.style.transform = '';
  }

  syncTilt(tiltDegrees) {
    this.el.sliderTilt.value = String(tiltDegrees);
    this.el.tiltVal.textContent = `${tiltDegrees.toFixed(1).replace('.', ',')}°`;

    this.el.tiltChips.forEach((chip) => {
      const target = parseFloat(chip.dataset.tilt);
      chip.classList.toggle('is-active', Math.abs(target - tiltDegrees) < 0.35);
    });
  }

  syncPlayback(isPlaying, speed) {
    this.el.tlIconPlay.hidden = isPlaying;
    this.el.tlIconPause.hidden = !isPlaying;
    this.el.tlPlay.setAttribute('aria-label', isPlaying ? 'Pausar simulação' : 'Reproduzir simulação');
    this.el.tlPlay.title = isPlaying ? 'Pausar (Barra de espaço)' : 'Reproduzir (Barra de espaço)';
    const formatted = `${(Number.isInteger(speed) ? speed.toFixed(1) : String(speed)).replace('.', ',')}×`;
    this.el.tlSpeed.textContent = formatted;
    this.el.tlSpeed.setAttribute('aria-label', `Velocidade da órbita: ${formatted}`);
  }

  updateHUD(astro) {
    const angleInt = Math.round(astro.nodeSunAngleDeg);
    const alertKind = astro.isSolarEclipse ? 'solar' : astro.isLunarEclipse ? 'lunar' : 'none';
    const hudKey = `${astro.phase.name}|${angleInt}|${astro.inFavorableZone ? 1 : 0}|${alertKind}`;

    if (hudKey !== this._lastHudKey) {
      this._lastHudKey = hudKey;
      this.el.hudPhase.textContent = astro.phase.name;
      this.el.hudAngle.textContent = `${angleInt}°`;

      this.el.hudZone.classList.toggle('is-favorable', astro.inFavorableZone);
      this.el.hudZoneText.textContent = astro.inFavorableZone
        ? 'Época de eclipses (alinhado)'
        : 'Fora da zona de eclipse';

      if (alertKind === 'solar') {
        this.el.hudAlert.hidden = false;
        this.el.hudAlert.className = 'eclipse-banner eclipse-banner--solar';
        this.el.hudAlert.textContent = 'Eclipse Solar acontecendo!';
      } else if (alertKind === 'lunar') {
        this.el.hudAlert.hidden = false;
        this.el.hudAlert.className = 'eclipse-banner eclipse-banner--lunar';
        this.el.hudAlert.textContent = 'Eclipse Lunar acontecendo!';
      } else {
        this.el.hudAlert.hidden = true;
      }
    }

    // Só redesenha o SVG quando houver mudança visual perceptível (~1°)
    const moonKey = `${Math.round(astro.phaseAngleRad * 60)}|${Math.round(astro.lunarEclipseIntensity * 10)}|${Math.round(astro.solarEclipseIntensity * 10)}`;
    if (moonKey !== this._lastMoonKey) {
      this._lastMoonKey = moonKey;
      renderMoonPhaseSVG(this.el.hudMoonSvg, astro);
    }
  }

  updateTimeline(earthOrbitAngle, nodeLineAngle, tiltDegrees) {
    const deg = ((earthOrbitAngle * RAD_TO_DEG) % 360 + 360) % 360;
    const pctStr = ((deg / 360) * 100).toFixed(2);
    const valStr = deg.toFixed(1);
    const { label, degrees } = formatYearDate(earthOrbitAngle);

    const tlKey = `${pctStr}|${label}|${degrees}|${this._draggingTimeline ? 1 : 0}`;
    if (tlKey !== this._lastTimelineKey) {
      this._lastTimelineKey = tlKey;
      this.el.tlThumb.style.left = `${pctStr}%`;
      if (!this._draggingTimeline) {
        this.el.tlRange.value = valStr;
      }
      this.el.tlDay.textContent = label;
      this.el.tlMonth.textContent = `${degrees}°`;
    }

    // Atualiza faixas verdes da barra apenas quando a inclinação ou linha dos nós mudar
    const trackKey = `${tiltDegrees.toFixed(2)}|${nodeLineAngle.toFixed(3)}`;
    if (trackKey !== this._lastTrackKey) {
      this._lastTrackKey = trackKey;
      const bands = getFavorableYearBands(nodeLineAngle, tiltDegrees);
      const offColor = 'rgba(244, 241, 234, 0.14)';
      const onColor = '#3dd6a3';

      const stops = [];
      let cursor = 0;
      bands.forEach(([start, end]) => {
        const a = Math.max(cursor, start);
        const b = Math.min(360, end);
        if (b <= a) return;
        stops.push(`${offColor} ${(cursor / 3.6).toFixed(2)}% ${(a / 3.6).toFixed(2)}%`);
        stops.push(`${onColor} ${(a / 3.6).toFixed(2)}% ${(b / 3.6).toFixed(2)}%`);
        cursor = b;
      });
      stops.push(`${offColor} ${(cursor / 3.6).toFixed(2)}% 100%`);
      this.el.tlTrack.style.background = `linear-gradient(to right, ${stops.join(', ')})`;
    }
  }

  dispose() {
    if (this._hintTimer !== null) {
      window.clearTimeout(this._hintTimer);
      this._hintTimer = null;
    }
    for (let i = 0; i < this._cleanups.length; i += 1) {
      this._cleanups[i]();
    }
    this._cleanups = [];
  }
}
