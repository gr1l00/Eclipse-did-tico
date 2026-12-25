import { ObservatoryUI } from '../../../shared/ui/ObservatoryUI.js';
import {
  DEG_TO_RAD,
  RAD_TO_DEG,
  formatYearDate,
  getFavorableYearBands,
} from '../physics/orbitalMath.js';
import { renderMoonPhaseSVG } from './moonPhaseSvg.js';

export class UIController extends ObservatoryUI {
  constructor(opts) {
    super(opts);
    this._lastTrackKey = '';
    this._lastMoonKey = '';

    this._cacheElements();
    this._renderStepsList();
    this._bindEvents();
    this._finalizeInit();
  }

  _cacheElements() {
    const byId = (id) => document.getElementById(id);
    this.el = {
      ...this._cacheBaseElements(),

      focusBtns: [...document.querySelectorAll('.seg-btn[data-focus]')],

      chkEarthPlane: byId('chk-earth-plane'),
      chkLunarPlane: byId('chk-lunar-plane'),
      chkNodesLine: byId('chk-nodes-line'),
      chkShadows: byId('chk-shadows'),
      chkLabels: byId('chk-labels'),
      chkMoonMark: byId('chk-moon-mark'),

      hudMoonSvg: byId('hud-moon-svg'),
      hudPhase: byId('hud-phase'),
      hudAngle: byId('hud-angle'),
      hudZone: byId('hud-zone'),
      hudZoneText: byId('hud-zone-text'),
      hudAlert: byId('hud-alert'),

      tlTrack: byId('tl-track'),
      tlMonth: byId('tl-month'),
    };
  }

  _bindEvents() {
    this._bindBaseEvents({
      layerBindings: [
        [this.el.chkEarthPlane, 'earthPlane'],
        [this.el.chkLunarPlane, 'lunarPlane'],
        [this.el.chkNodesLine, 'nodesLine'],
        [this.el.chkShadows, 'shadows'],
        [this.el.chkLabels, 'labels'],
        [this.el.chkMoonMark, 'moonMark'],
      ],
      onRestart: () => this.cb.onSetEarthAngle(0),
      onRangeInput: (deg) => this.cb.onSetEarthAngle(deg * DEG_TO_RAD),
      onCameraClick: () => this.setActiveFocusBtn(null),
    });

    // Foco em astros
    this.el.focusBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.setActiveFocusBtn(btn.dataset.focus);
        this.setActiveCameraBtn(null);
        this.cb.onFocusBody(btn.dataset.focus);
      });
    });
  }

  setActiveFocusBtn(bodyId) {
    this.el.focusBtns.forEach((btn) =>
      btn.classList.toggle('is-active', btn.dataset.focus === bodyId)
    );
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
    const deg = (((earthOrbitAngle * RAD_TO_DEG) % 360) + 360) % 360;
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
}
