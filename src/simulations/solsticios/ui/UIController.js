import { ObservatoryUI } from '../../../shared/ui/ObservatoryUI.js';
import { LATITUDE_PRESETS } from '../data/lessonSteps.js';
import { DAYS_PER_YEAR, SEASON_MARKERS, formatLatitudeLabel } from '../physics/seasonsMath.js';
import { renderSunAngleSVG } from './sunAngleSvg.js';

export class UIController extends ObservatoryUI {
  constructor(opts) {
    super(opts);
    this._lastSunSvgKey = '';

    this._cacheElements();
    this._renderStepsList();
    this._renderCityChips();
    this._renderTimelineMarkers();
    this._bindEvents();
    this._finalizeInit();
  }

  _cacheElements() {
    const byId = (id) => document.getElementById(id);
    this.el = {
      ...this._cacheBaseElements(),

      sliderLat: byId('slider-lat'),
      latVal: byId('lat-val'),
      cityChipsWrap: byId('city-chips'),

      chkLatLines: byId('chk-lat-lines'),
      chkAxis: byId('chk-axis'),
      chkSunRays: byId('chk-sun-rays'),
      chkSelectedLat: byId('chk-selected-lat'),
      chkOrbit: byId('chk-orbit'),
      chkLabels: byId('chk-labels'),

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

      lessonTiltNote: byId('lesson-tilt-note'),

      tlMarkers: byId('tl-markers'),
      tlSub: byId('tl-sub'),
    };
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
    this._bindBaseEvents({
      layerBindings: [
        [this.el.chkLatLines, 'latLines'],
        [this.el.chkAxis, 'axis'],
        [this.el.chkSunRays, 'sunRays'],
        [this.el.chkSelectedLat, 'selectedLat'],
        [this.el.chkOrbit, 'orbit'],
        [this.el.chkLabels, 'labels'],
      ],
      onRestart: () => this.cb.onSetDayOfYear(0),
      onRangeInput: (day) => this.cb.onSetDayOfYear(day),
    });

    // Latitude
    this.el.sliderLat.addEventListener('input', (e) => {
      this.cb.onLatitudeChange(parseFloat(e.target.value));
    });
  }

  syncTilt(tiltDegrees) {
    const tiltTxt = this._syncTiltBase(tiltDegrees);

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
}
