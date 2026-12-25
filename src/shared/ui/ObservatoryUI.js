import {
  getFullscreenElement,
  isFullscreenEnabled,
  toggleDocumentFullscreen,
} from './theme.js';

export const SPEED_OPTIONS = [0.25, 0.5, 1.0, 2.0];

export const OBSERVATORY_ACCENT_MAP = {
  earth: { color: 'var(--accent-earth)', soft: 'var(--accent-earth-soft)' },
  sun: { color: 'var(--accent-sun)', soft: 'var(--accent-sun-soft)' },
  'node-a': { color: 'var(--accent-node-a)', soft: 'var(--accent-node-a-soft)' },
  lunar: { color: 'var(--accent-lunar)', soft: 'var(--accent-lunar-soft)' },
};

export class ObservatoryUI {
  constructor({ steps, state, callbacks }) {
    this.steps = steps;
    this.state = state;
    this.cb = callbacks;

    this._lastHudKey = '';
    this._lastTimelineKey = '';
    this._draggingTimeline = false;
    this._wasPlayingBeforeDrag = false;
    this._cleanups = [];
    this._hintTimer = null;
  }

  _cacheBaseElements() {
    const byId = (id) => document.getElementById(id);
    return {
      stepsList: byId('steps-list'),
      rail: byId('lesson-rail'),
      btnCloseRail: byId('btn-close-rail'),
      btnOpenRail: byId('btn-open-rail'),

      sliderTilt: byId('slider-tilt'),
      tiltVal: byId('tilt-val'),
      tiltChips: [...document.querySelectorAll('.chip-btn[data-tilt]')],

      camBtns: [...document.querySelectorAll('.seg-btn[data-cam]')],

      btnLayers: byId('btn-layers'),
      layersPopover: byId('layers-popover'),

      btnProjector: byId('btn-projector'),
      btnFullscreen: byId('btn-fullscreen'),
      btnToggleHud: byId('btn-toggle-hud'),
      rightCards: byId('right-cards'),

      lessonCard: byId('lesson-card'),
      lessonTitle: byId('lesson-title'),
      lessonBody: byId('lesson-body'),
      lessonSummary: byId('lesson-summary'),
      lessonTip: byId('lesson-tip'),
      btnToggleLesson: byId('btn-toggle-lesson'),
      lessonChevron: byId('lesson-chevron'),

      tlRestart: byId('tl-restart'),
      tlPlay: byId('tl-play'),
      tlIconPlay: byId('tl-icon-play'),
      tlIconPause: byId('tl-icon-pause'),
      tlThumb: byId('tl-thumb'),
      tlRange: byId('tl-range'),
      tlDay: byId('tl-day'),
      tlSpeed: byId('tl-speed'),

      orbitHint: byId('orbit-hint'),
    };
  }

  _syncTopbarOffset() {
    const topbar = document.querySelector('.topbar');
    if (!topbar) return;
    const isCompact =
      window.innerWidth <= 980 || document.documentElement.classList.contains('projector-mode');
    if (!isCompact) {
      document.documentElement.style.removeProperty('--side-panel-top');
      return;
    }
    const rect = topbar.getBoundingClientRect();
    if (rect.height > 0) {
      document.documentElement.style.setProperty(
        '--side-panel-top',
        `${Math.ceil(rect.bottom + 10)}px`
      );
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

  _renderStepsList() {
    this.el.stepsList.innerHTML = '';
    this.stepButtons = new Map();

    this.steps.forEach((step) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'step-btn';
      btn.dataset.stepId = step.id;
      const accent = OBSERVATORY_ACCENT_MAP[step.accent] || OBSERVATORY_ACCENT_MAP.earth;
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

  _bindBaseEvents({ layerBindings, onRestart, onRangeInput, onCameraClick }) {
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
        this.cb.onTiltChange(parseFloat(chip.dataset.tilt));
      });
    });

    // Câmera
    this.el.camBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.setActiveCameraBtn(btn.dataset.cam);
        onCameraClick?.(btn.dataset.cam);
        this.cb.onCameraPreset(btn.dataset.cam);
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

    // Linha do tempo inferior
    this.el.tlPlay.addEventListener('click', () => this.cb.onTogglePlay());
    this.el.tlRestart.addEventListener('click', onRestart);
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
      onRangeInput(parseFloat(e.target.value));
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

  _finalizeInit() {
    this._applyInitialResponsiveState();
    this._syncTopbarOffset();
    this._setupAutoHideHint();
  }

  setActiveCameraBtn(camId) {
    this.el.camBtns.forEach((btn) => btn.classList.toggle('is-active', btn.dataset.cam === camId));
  }

  renderActiveStep(step) {
    this.stepButtons.forEach((btn, id) => {
      btn.classList.toggle('is-active', id === step.id);
    });

    this.el.lessonCard.dataset.accent = step.accent;
    this.el.lessonTitle.textContent = step.title;
    this.el.lessonSummary.textContent = step.summary;
    this.el.lessonTip.textContent = step.tip || '';
    this.el.lessonTip.hidden = !step.tip;

    // Expande o card de explicação ao trocar de passo
    this.el.lessonBody.hidden = false;
    this.el.btnToggleLesson.setAttribute('aria-expanded', 'true');
    this.el.lessonChevron.style.transform = '';
  }

  _syncTiltBase(tiltDegrees) {
    this.el.sliderTilt.value = String(tiltDegrees);
    const tiltTxt = `${tiltDegrees.toFixed(1).replace('.', ',')}°`;
    this.el.tiltVal.textContent = tiltTxt;

    this.el.tiltChips.forEach((chip) => {
      const target = parseFloat(chip.dataset.tilt);
      chip.classList.toggle('is-active', Math.abs(target - tiltDegrees) < 0.35);
    });
    return tiltTxt;
  }

  syncTilt(tiltDegrees) {
    this._syncTiltBase(tiltDegrees);
  }

  syncPlayback(isPlaying, speed) {
    this.el.tlIconPlay.hidden = isPlaying;
    this.el.tlIconPause.hidden = !isPlaying;
    this.el.tlPlay.setAttribute('aria-label', isPlaying ? 'Pausar simulação' : 'Reproduzir simulação');
    this.el.tlPlay.title = isPlaying ? 'Pausar (Barra de espaço)' : 'Reproduzir (Barra de espaço)';
    const raw = Number.isInteger(speed) ? speed.toFixed(1) : String(speed);
    const formatted = `${raw.replace('.', ',')}×`;
    this.el.tlSpeed.textContent = formatted;
    this.el.tlSpeed.setAttribute('aria-label', `Velocidade da órbita: ${formatted}`);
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
