import {
  DAYS_PER_YEAR,
  SEASON_MARKERS,
  formatLatitudeLabel,
} from '../physics/seasonsMath.js';
import { LATITUDE_PRESETS } from '../data/lessonSteps.js';
import { renderSunAngleSVG } from './sunAngleSvg.js';

const SPEED_OPTIONS = [0.25, 0.5, 1.0, 2.0];

const ACCENT_MAP = {
  earth: { color: 'var(--accent-earth)', soft: 'var(--accent-earth-soft)' },
  sun: { color: 'var(--accent-sun)', soft: 'var(--accent-sun-soft)' },
  'node-a': { color: 'var(--accent-node-a)', soft: 'var(--accent-node-a-soft)' },
  lunar: { color: 'var(--accent-lunar)', soft: 'var(--accent-lunar-soft)' },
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

    this._lastSunSvgKey = '';
    this._lastHudKey = '';
    this._lastTimelineKey = '';
    this._draggingTimeline = false;
    this._wasPlayingBeforeDrag = false;
    this._cleanups = [];
    this._hintTimer = null;

    this._cacheElements();
    this._renderStepsList();
    this._renderCityChips();
    this._renderTimelineMarkers();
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
    // Em telas compactas, inicia ambos os painéis recolhidos para deixar o globo livre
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

      sliderLat: byId('slider-lat'),
      latVal: byId('lat-val'),
      cityChipsWrap: byId('city-chips'),

      camBtns: [...document.querySelectorAll('.seg-btn[data-cam]')],

      btnLayers: byId('btn-layers'),
      layersPopover: byId('layers-popover'),
      chkLatLines: byId('chk-lat-lines'),
      chkAxis: byId('chk-axis'),
      chkSunRays: byId('chk-sun-rays'),
      chkSelectedLat: byId('chk-selected-lat'),
      chkOrbit: byId('chk-orbit'),
      chkLabels: byId('chk-labels'),

      btnProjector: byId('btn-projector'),
      btnFullscreen: byId('btn-fullscreen'),
      btnToggleHud: byId('btn-toggle-hud'),
      rightCards: byId('right-cards'),

      hudEvent: byId('hud-event'),
      hudSouthSeason: byId('hud-south-season'),
      hudNorthSeason: byId('hud-north-season'),
      hudSubsolar: byId('hud-subsolar'),
      hudZenithRow: byId('hud-zenith-row'),
      hudZenithDates: byId('hud-zenith-dates'),
      hudDayText: byId('hud-day-text'),
      hudNightText: byId('hud-night-text'),
      hudDayFill: byId('hud-day-fill'),
      hudSunSvg: byId('hud-sun-svg'),

      lessonCard: byId('lesson-card'),
      lessonTitle: byId('lesson-title'),
      lessonBody: byId('lesson-body'),
      lessonTiltNote: byId('lesson-tilt-note'),
      lessonSummary: byId('lesson-summary'),
      lessonTip: byId('lesson-tip'),
      btnToggleLesson: byId('btn-toggle-lesson'),
      lessonChevron: byId('lesson-chevron'),

      tlRestart: byId('tl-restart'),
      tlPlay: byId('tl-play'),
      tlIconPlay: byId('tl-icon-play'),
      tlIconPause: byId('tl-icon-pause'),
      tlMarkers: byId('tl-markers'),
      tlThumb: byId('tl-thumb'),
      tlRange: byId('tl-range'),
      tlDay: byId('tl-day'),
      tlSub: byId('tl-sub'),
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

  _renderCityChips() {
    this.el.cityChipsWrap.innerHTML = '';
    this.cityChips = [];

    LATITUDE_PRESETS.forEach((preset) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip-btn';
      btn.dataset.lat = String(preset.lat);
      btn.title = preset.note;
      btn.textContent = preset.label;
      btn.addEventListener('click', () => this.cb.onLatitudeChange(preset.lat));
      this.el.cityChipsWrap.appendChild(btn);
      this.cityChips.push({ btn, preset });
    });
  }

  _renderTimelineMarkers() {
    this.el.tlMarkers.innerHTML = '';
    SEASON_MARKERS.forEach((m) => {
      const pct = (m.day / DAYS_PER_YEAR) * 100;
      const dot = document.createElement('span');
      dot.className = 'timeline-marker';
      dot.style.left = `${pct.toFixed(2)}%`;
      dot.style.background = m.color;
      dot.title = `${m.short} — ${m.name}`;
      this.el.tlMarkers.appendChild(dot);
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

    // Inclinação axial
    this.el.sliderTilt.addEventListener('input', (e) => {
      this.cb.onTiltChange(parseFloat(e.target.value));
    });

    this.el.tiltChips.forEach((chip) => {
      chip.addEventListener('click', () => {
        this.cb.onTiltChange(parseFloat(chip.dataset.tilt));
      });
    });

    // Latitude
    this.el.sliderLat.addEventListener('input', (e) => {
      this.cb.onLatitudeChange(parseFloat(e.target.value));
    });

    // Câmera
    this.el.camBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.setActiveCameraBtn(btn.dataset.cam);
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

    const layerBindings = [
      [this.el.chkLatLines, 'latLines'],
      [this.el.chkAxis, 'axis'],
      [this.el.chkSunRays, 'sunRays'],
      [this.el.chkSelectedLat, 'selectedLat'],
      [this.el.chkOrbit, 'orbit'],
      [this.el.chkLabels, 'labels'],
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

    // Recolher/expandir explicação
    this.el.btnToggleLesson.addEventListener('click', () => {
      const hidden = !this.el.lessonBody.hidden;
      this.el.lessonBody.hidden = hidden;
      this.el.btnToggleLesson.setAttribute('aria-expanded', String(!hidden));
      this.el.lessonChevron.style.transform = hidden ? 'rotate(-90deg)' : '';
    });

    // Linha do tempo inferior
    this.el.tlPlay.addEventListener('click', () => this.cb.onTogglePlay());
    this.el.tlRestart.addEventListener('click', () => this.cb.onSetDayOfYear(0));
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
      this.cb.onSetDayOfYear(parseFloat(e.target.value));
    });

    // Atalhos de teclado úteis para o professor (respeitando controles nativos focados)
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

  renderActiveStep(step) {
    this.stepButtons.forEach((btn, id) => {
      btn.classList.toggle('is-active', id === step.id);
    });

    this.el.lessonCard.dataset.accent = step.accent;
    this.el.lessonTitle.textContent = step.title;
    this.el.lessonSummary.textContent = step.summary;
    this.el.lessonTip.textContent = step.tip || '';
    this.el.lessonTip.hidden = !step.tip;

    this.el.lessonBody.hidden = false;
    this.el.btnToggleLesson.setAttribute('aria-expanded', 'true');
    this.el.lessonChevron.style.transform = '';
  }

  syncTilt(tiltDegrees) {
    this.el.sliderTilt.value = String(tiltDegrees);
    const tiltTxt = `${tiltDegrees.toFixed(1).replace('.', ',')}°`;
    this.el.tiltVal.textContent = tiltTxt;
    this.el.tiltChips.forEach((chip) => {
      const target = parseFloat(chip.dataset.tilt);
      chip.classList.toggle('is-active', Math.abs(target - tiltDegrees) < 0.35);
    });

    // Aviso contextual quando o eixo não está nos 23,5° reais da Terra
    if (tiltDegrees < 0.5) {
      this.el.lessonTiltNote.hidden = false;
      this.el.lessonTiltNote.textContent =
        'Modo experimental (eixo em 0°): sem inclinação, não há estações e dia e noite duram 12h o ano inteiro.';
    } else if (Math.abs(tiltDegrees - 23.5) >= 1.0) {
      const polarTxt = `${(90 - tiltDegrees).toFixed(1).replace('.', ',')}°`;
      this.el.lessonTiltNote.hidden = false;
      this.el.lessonTiltNote.textContent = `Modo experimental (eixo em ${tiltTxt}): o texto abaixo refere-se à Terra real (23,5°). Com ${tiltTxt}, os trópicos vão para ±${tiltTxt} e os círculos polares para ±${polarTxt}.`;
    } else {
      this.el.lessonTiltNote.hidden = true;
    }
  }

  syncLatitude(latDeg) {
    this.el.sliderLat.value = String(latDeg);
    const matching = LATITUDE_PRESETS.find((p) => Math.abs(p.lat - latDeg) < 0.6);
    const label = formatLatitudeLabel(latDeg);
    this.el.latVal.textContent = matching ? `${matching.label} (${label})` : label;

    this.cityChips.forEach(({ btn, preset }) => {
      btn.classList.toggle('is-active', Math.abs(preset.lat - latDeg) < 0.6);
    });

    // No globo 3D, o pino marca o meridiano do meio-dia nessa latitude (independente do continente abaixo)
    return `${label} · meio-dia`;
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

  updateHUD(astro) {
    const dayPct = ((astro.daylightHours / 24) * 100).toFixed(1);
    const eventKey = astro.activeEvent ? `${astro.activeEvent.kind}:${astro.activeEvent.label}` : 'none';
    const zenithKey = astro.zenithDates ? `${astro.zenithDates.status}:${astro.zenithDates.text}` : 'none';
    const hudKey = `${astro.southSeason}|${astro.northSeason}|${astro.subsolarText}|${zenithKey}|${astro.daylightFormatted}|${astro.nightFormatted}|${dayPct}|${eventKey}`;

    if (hudKey !== this._lastHudKey) {
      this._lastHudKey = hudKey;
      this.el.hudSouthSeason.textContent = astro.southSeason;
      this.el.hudNorthSeason.textContent = astro.northSeason;
      this.el.hudSubsolar.textContent = astro.subsolarText;

      if (this.el.hudZenithRow && this.el.hudZenithDates) {
        const showZenith = astro.zenithDates && astro.zenithDates.status !== 'never';
        this.el.hudZenithRow.hidden = !showZenith;
        if (showZenith) {
          this.el.hudZenithDates.textContent = astro.zenithDates.text;
        }
      }

      this.el.hudDayText.textContent = `Dia ${astro.daylightFormatted}`;
      this.el.hudNightText.textContent = `Noite ${astro.nightFormatted}`;
      this.el.hudDayFill.style.width = `${dayPct}%`;

      if (astro.activeEvent) {
        this.el.hudEvent.hidden = false;
        this.el.hudEvent.className = `season-banner season-banner--${astro.activeEvent.kind}`;
        this.el.hudEvent.textContent = astro.activeEvent.label;
      } else {
        this.el.hudEvent.hidden = true;
      }
    }

    const svgKey = `${Math.round(astro.noonElevationSignedDeg * 10)}|${astro.polarState}|${astro.solarIntensityPct}|${astro.noonSunDirection}`;
    if (svgKey !== this._lastSunSvgKey) {
      this._lastSunSvgKey = svgKey;
      renderSunAngleSVG(this.el.hudSunSvg, astro);
    }
  }

  updateTimeline(dayOfYear, astro) {
    const pct = ((dayOfYear / DAYS_PER_YEAR) * 100).toFixed(2);
    const valStr = dayOfYear.toFixed(1);
    const tlKey = `${pct}|${astro.date.label}|${astro.southSeason}|${this._draggingTimeline}`;
    if (tlKey === this._lastTimelineKey) return;
    this._lastTimelineKey = tlKey;

    this.el.tlThumb.style.left = `${pct}%`;
    if (!this._draggingTimeline) {
      this.el.tlRange.value = valStr;
    }
    this.el.tlDay.textContent = astro.date.label;
    this.el.tlSub.textContent = `Sul: ${astro.southSeason}`;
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
