import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createSafeResizeObserver } from '../../../shared/ui/canvasDpr.js';
import { getQualityProfile, isReducedMotion, onPerfChange } from '../../../shared/ui/performanceTier.js';
import {
  attachContextLossHandlers,
  createSafeWebGLRenderer,
  disposeObject3D,
  disposeRenderer,
  renderWebGLFallback,
} from '../../../shared/ui/webgl.js';
import { createEarth, createStarfield, createSun } from '../../eclipses/scene/celestialBodies.js';
import { DEG_TO_RAD, SEASON_MARKERS, dayOfYearToEclipticRad } from '../physics/seasonsMath.js';
import { createEarthGuides, createOrbitGuides } from './earthGuides.js';

export class SeasonsScene {
  constructor({
    container,
    labelsContainer,
    orbitRadius = 68,
    earthRadius = 5.4,
    onBodySelect,
    onNeedRender,
    onContextLost,
    onContextRestored,
  }) {
    this.container = container;
    this.labelsContainer = labelsContainer;
    this.orbitRadius = orbitRadius;
    this.earthRadius = earthRadius;
    this.onBodySelect = onBodySelect;
    this.onNeedRender = onNeedRender;
    this.onContextLost = onContextLost;
    this.onContextRestored = onContextRestored;

    this.isAvailable = false;
    this._disposed = false;
    this._contextLost = false;
    this._inRender = false;
    this._controlsMoved = false;
    this._pointerInteracting = false;
    this.profile = getQualityProfile();

    this.width = this.container.clientWidth || window.innerWidth || 1;
    this.height = this.container.clientHeight || window.innerHeight || 1;

    this.cameraTargetMode = 'earth';
    this._cameraTransition = null;
    this._previousTargetPos = new THREE.Vector3();
    this._hasPreviousTarget = false;
    this._deltaVec = new THREE.Vector3();
    this._tempVec = new THREE.Vector3();
    this._sunDirVec = new THREE.Vector3();
    this._localSunVec = new THREE.Vector3();
    this._invQuat = new THREE.Quaternion();
    this._projVec = new THREE.Vector3();
    this._wpVec = new THREE.Vector3();
    this._sunLabelPos = new THREE.Vector3(0, 13, 0);
    this._earthLabelPos = new THREE.Vector3();
    this._camDirVec = new THREE.Vector3();
    this._ptRelEarthVec = new THREE.Vector3();
    this._lastClimateTiltKey = '';
    this._lastPinLabelText = '';
    this._elapsed = 0;

    if (!this._initRenderer()) {
      return;
    }

    this.isAvailable = true;
    this._initCameraAndControls();
    this._initLights();
    this._initWorld();
    this._initLabels();
    this._initInteraction();

    this._unsubscribePerf = onPerfChange(({ profile }) => {
      this._applyPerformanceProfile(profile);
    });
  }

  _initRenderer() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#060911');

    this.width = this.container.clientWidth || window.innerWidth || 1;
    this.height = this.container.clientHeight || window.innerHeight || 1;

    const created = createSafeWebGLRenderer(THREE);
    if (!created) {
      renderWebGLFallback(this.container, {
        title: 'Visualização 3D indisponível neste dispositivo',
        message:
          'Não foi possível iniciar o WebGL 2 para exibir a Terra inclinada ao redor do Sol em 3D. Tente recarregar a página, ativar a aceleração por hardware ou voltar ao catálogo.',
        actions: [
          {
            label: 'Voltar ao catálogo',
            href: '../../index.html#sim=solsticios-equinocios',
            primary: true,
          },
          {
            label: 'Recarregar página',
            onClick: () => window.location.reload(),
          },
        ],
      });
      return false;
    }

    this.renderer = created.renderer;
    this.profile = created.profile;

    this.renderer.setSize(this.width, this.height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.profile.maxDpr));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.container.appendChild(this.renderer.domElement);

    this._detachContextLoss = attachContextLossHandlers(this.renderer.domElement, {
      container: this.container,
      onLost: () => {
        this._contextLost = true;
        this.onContextLost?.();
      },
      onRestored: () => {
        this._contextLost = false;
        this.resize();
        this.onContextRestored?.();
      },
    });

    return true;
  }

  _initCameraAndControls() {
    this.camera = new THREE.PerspectiveCamera(42, this.width / Math.max(1, this.height), 0.5, 2200);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.enablePan = false; // Mantém o foco travado no astro durante zoom/rotação
    this.controls.minDistance = 12;
    this.controls.maxDistance = 520;
    this.controls.zoomSpeed = 0.9;
    this.controls.rotateSpeed = 0.78;

    this.controls.addEventListener('start', () => {
      this._pointerInteracting = true;
      this._cameraTransition = null;
      this.onNeedRender?.();
    });

    this.controls.addEventListener('end', () => {
      this._pointerInteracting = false;
      this.onNeedRender?.();
    });

    this.controls.addEventListener('change', () => {
      this._controlsMoved = true;
      if (!this._inRender) {
        this.onNeedRender?.();
      }
    });
  }

  _initLights() {
    // Preenchimento noturno moderado para manter o terminador dia/noite bem nítido no projetor
    this.scene.add(new THREE.AmbientLight(0x2d3f60, 0.34));
    this.scene.add(new THREE.HemisphereLight(0x4a6aa0, 0x0d1526, 0.2));

    // Luz direcional (raios paralelos reais) alinhada ao vetor Sol -> Terra em updateBodies()
    this.sunLight = new THREE.DirectionalLight(0xfff7e6, 3.4);
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);
  }

  _applyPerformanceProfile(profile) {
    if (this._disposed || !this.renderer) return;
    this.profile = profile;

    const maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, profile.maxDpr));

    this.starfield?.userData?.setLightMode?.(profile.isLight);
    this.sunController?.setQuality({
      isLight: profile.isLight,
      reducedMotion: profile.reducedMotion,
    });
    this.earthController?.setQuality({
      isLight: profile.isLight,
      maxAnisotropy,
    });

    if (profile.reducedMotion && this._cameraTransition) {
      const tr = this._cameraTransition;
      this.camera.position.copy(tr.endPos);
      this.controls.target.copy(tr.endTarget);
      this._cameraTransition = null;
      this.controls.update();
    }

    this.onNeedRender?.();
  }

  _initWorld() {
    const isLight = this.profile.isLight;
    const reducedMotion = this.profile.reducedMotion;
    const maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();
    const onTextureLoad = () => {
      if (!this._disposed) this.onNeedRender?.();
    };

    this.starfield = createStarfield({ isLight });
    this.scene.add(this.starfield);

    this.sunController = createSun(10.5, { isLight, reducedMotion });
    this.sunMesh = this.sunController.sunMesh;
    this.updateSun = this.sunController.updateSun;
    this.scene.add(this.sunMesh);

    const { orbitGroup, markerAnchors } = createOrbitGuides(this.orbitRadius, { isLight });
    this.orbitGroup = orbitGroup;
    this.markerAnchors = markerAnchors;
    this.scene.add(this.orbitGroup);

    this.earthController = createEarth(this.earthRadius, { isLight, maxAnisotropy, onTextureLoad });
    const { earthGroup, earthTilt, earthMesh, cloudMesh, setSunDirection } = this.earthController;
    // Zera a rotação fixa em Z de Eclipses para controlar dinamicamente a inclinação axial em X
    earthTilt.rotation.set(0, 0, 0);
    // Posição inicial agradável destacando o continente americano/atlântico
    earthMesh.rotation.y = 0.65;
    this.earthGroup = earthGroup;
    this.earthTilt = earthTilt;
    this.earthMesh = earthMesh;
    this.cloudMesh = cloudMesh;
    this.setEarthSunDirection = setSunDirection;
    this.scene.add(this.earthGroup);

    this.guides = createEarthGuides(this.earthRadius, { isLight });
    this.earthTilt.add(this.guides.latitudeGroup);
    this.earthTilt.add(this.guides.selectedLatGroup);
    this.earthTilt.add(this.guides.axisGroup);
    this.earthGroup.add(this.guides.sunRaysGroup);

    // Pontos-âncora para rótulos das linhas imaginárias na lateral voltada para o Sol
    this.labelAnchors = {
      equator: new THREE.Object3D(),
      cancer: new THREE.Object3D(),
      capricorn: new THREE.Object3D(),
      arctic: new THREE.Object3D(),
      antarctic: new THREE.Object3D(),
    };
    Object.values(this.labelAnchors).forEach((obj) => this.earthTilt.add(obj));
  }

  _initLabels() {
    const defs = [
      { id: 'sun', text: 'Sol', tone: 'sun' },
      { id: 'earth', text: 'Terra', tone: 'earth' },
      { id: 'north-pole', text: 'Polo Norte', tone: 'pole' },
      { id: 'south-pole', text: 'Polo Sul', tone: 'pole' },
      { id: 'equator', text: 'Equador 0°', tone: 'equator' },
      { id: 'cancer', text: 'Trópico de Câncer', tone: 'tropic' },
      { id: 'capricorn', text: 'Trópico de Capricórnio', tone: 'tropic' },
      { id: 'arctic', text: 'C. Polar Ártico', tone: 'polar' },
      { id: 'antarctic', text: 'C. Polar Antártico', tone: 'polar' },
      { id: 'lat-pin', text: '20° S · meio-dia', tone: 'selected' },
      ...SEASON_MARKERS.map((m) => ({
        id: `season-${m.id}`,
        text: `${m.short} · ${m.name.split(' ')[0]}`,
        tone: `season-${m.id}`,
      })),
    ];

    this.labelsContainer.innerHTML = '';
    this.labelEls = {};
    this._labelState = {};
    defs.forEach((d) => {
      const el = document.createElement('div');
      el.className = `scene-label scene-label--${d.tone}`;
      el.textContent = d.text;
      this.labelsContainer.appendChild(el);
      this.labelEls[d.id] = el;
      this._labelState[d.id] = { visible: null, x: '', y: '' };
    });
  }

  _invalidateLabelCache() {
    if (!this._labelState) return;
    Object.values(this._labelState).forEach((st) => {
      st.visible = null;
      st.x = '';
      st.y = '';
    });
  }

  _initInteraction() {
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const canvas = this.renderer.domElement;
    this._onPointerDown = (e) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    this._onPointerUp = (e) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = canvas.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects([this.sunMesh, this.earthMesh], false);
      if (hits.length > 0) {
        const hitName = hits[0].object.userData.name;
        if (hitName === 'Sun' && this.cameraTargetMode !== 'sun') {
          this.applyCameraPreset('orbit');
          this.onBodySelect?.('orbit');
        } else if (hitName === 'Earth' && this.cameraTargetMode !== 'earth') {
          this.applyCameraPreset('globe');
          this.onBodySelect?.('globe');
        }
      }
    };

    this._onWindowResize = () => this.resize();

    canvas.addEventListener('pointerdown', this._onPointerDown);
    canvas.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('resize', this._onWindowResize);
    this._resizeObserver = createSafeResizeObserver(this.container, () => this.resize());
  }

  resize() {
    if (this._disposed || !this.renderer || !this.camera) return;
    const width = this.container.clientWidth || window.innerWidth || 1;
    const height = this.container.clientHeight || window.innerHeight || 1;
    this.width = width;
    this.height = height;
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.profile.maxDpr));
    this.renderer.setSize(width, height);
    this._invalidateLabelCache();
    this.onNeedRender?.();
  }

  _getCurrentTargetWorldPosition(out) {
    if (this.cameraTargetMode === 'earth') {
      return out.copy(this.earthGroup.position);
    }
    return out.set(0, 0, 0);
  }

  _syncMinDistance() {
    this.controls.minDistance = this.cameraTargetMode === 'earth' ? 11.5 : 28;
  }

  /**
   * Calcula offset relativo à Terra colocando o Sol à direita da tela.
   */
  _getGlobeSideCameraPos(sideDist, upDist, sunBias = 0) {
    const theta = this._currentEclipticRad ?? 0;
    const toSunX = -Math.cos(theta);
    const toSunZ = Math.sin(theta);
    const sideX = Math.sin(theta);
    const sideZ = Math.cos(theta);
    const e = this.earthGroup.position;
    return new THREE.Vector3(
      e.x - sideX * sideDist + toSunX * sunBias,
      e.y + upDist,
      e.z - sideZ * sideDist + toSunZ * sunBias
    );
  }

  applyCameraPreset(preset, immediate = false) {
    const e = this.earthGroup.position;
    const aspect = this.camera.aspect || 1;
    // Em celulares retrato (aspect < 1), afasta a câmera proporcionalmente para não cortar o globo nem a órbita
    const globeScale = aspect < 0.85 ? Math.min(1.55, 0.96 / Math.max(0.48, aspect)) : 1;
    const orbitScale = aspect < 1 ? Math.min(2.35, 1.08 / Math.max(0.45, aspect)) : 1;

    let targetMode = 'earth';
    let goalPos;
    let goalTarget;

    switch (preset) {
      case 'orbit':
        targetMode = 'sun';
        goalTarget = new THREE.Vector3(0, 0, 0);
        goalPos = new THREE.Vector3(0, 126 * orbitScale, 156 * orbitScale);
        break;
      case 'top':
        targetMode = 'earth';
        goalTarget = e.clone();
        goalPos = this._getGlobeSideCameraPos(6 * globeScale, 22 * globeScale, -2 * globeScale);
        break;
      case 'globe':
      default:
        targetMode = 'earth';
        goalTarget = e.clone();
        goalPos = this._getGlobeSideCameraPos(21.5 * globeScale, 4.4 * globeScale, 8.2 * globeScale);
        break;
    }

    this.cameraTargetMode = targetMode;
    this._syncMinDistance();
    this._getCurrentTargetWorldPosition(this._previousTargetPos);
    this._hasPreviousTarget = true;

    if (immediate || isReducedMotion()) {
      this._cameraTransition = null;
      this.camera.position.copy(goalPos);
      this.controls.target.copy(goalTarget);
      this.controls.update();
      this.onNeedRender?.();
      return;
    }

    this._cameraTransition = {
      startPos: this.camera.position.clone(),
      startTarget: this.controls.target.clone(),
      endPos: goalPos,
      endTarget: goalTarget,
      progress: 0,
      duration: 0.7,
    };
    this.onNeedRender?.();
  }

  updateVisibility(layers) {
    this.guides.latitudeGroup.visible = layers.latLines;
    this.guides.axisGroup.visible = layers.axis;
    this.guides.sunRaysGroup.visible = layers.sunRays;
    this.guides.selectedLatGroup.visible = layers.selectedLat;
    this.orbitGroup.visible = layers.orbit;
    this.onNeedRender?.();
  }

  _placeLatAnchor(anchor, latDeg, lx, lz, rLbl) {
    const rad = latDeg * DEG_TO_RAD;
    const r = Math.cos(rad) * rLbl;
    const y = Math.sin(rad) * rLbl;
    anchor.position.set(lx * r, y, lz * r);
  }

  updateBodies(state, dt) {
    const animateDecor = Boolean(state.isPlaying && !isReducedMotion());
    if (animateDecor) {
      this._elapsed += dt;
      this.updateSun?.(this._elapsed, true);
    }

    const eclipticRad = dayOfYearToEclipticRad(state.dayOfYear);
    this._currentEclipticRad = eclipticRad;

    // Posição orbital da Terra no plano XZ (sentido anti-horário visto de +Y)
    const ex = Math.cos(eclipticRad) * this.orbitRadius;
    const ez = -Math.sin(eclipticRad) * this.orbitRadius;
    this.earthGroup.position.set(ex, 0, ez);

    // Inclinação axial fixa no espaço (Polo Norte inclinado em direção a +Z -> Solstício de Junho quando Terra em -Z)
    this.earthTilt.rotation.set(state.axialTiltDeg * DEG_TO_RAD, 0, 0);

    // Rotação da Terra (Oeste -> Leste) somente quando em reprodução (respeita pausa em sala)
    if (animateDecor) {
      const spinRate = 0.55 * state.speed;
      this.earthMesh.rotation.y += spinRate * dt;
      if (this.cloudMesh.visible) {
        this.cloudMesh.rotation.y += spinRate * 1.12 * dt;
      }
    }

    // Direção unitária Terra -> Sol (raios solares paralelos)
    this._sunDirVec.set(-ex, 0, -ez).normalize();
    this.setEarthSunDirection(this._sunDirVec);

    // Alinha a DirectionalLight exatamente ao vetor dos raios paralelos (terminador fiel a 90° do ponto subsolar)
    this.sunLight.target.position.copy(this.earthGroup.position);
    this.sunLight.position.copy(this.earthGroup.position).addScaledVector(this._sunDirVec, 40);

    // Orienta o feixe de raios solares paralelos para vir sempre da direção do Sol
    this.guides.sunRaysGroup.rotation.y = Math.atan2(-this._sunDirVec.z, this._sunDirVec.x);

    // Atualiza matrizes do globo e posiciona guias de latitude / pino no lado iluminado
    this.earthGroup.updateMatrixWorld(true);
    this._invQuat.copy(this.earthTilt.quaternion).invert();
    this._localSunVec.copy(this._sunDirVec).applyQuaternion(this._invQuat);

    this.guides.updateLatitudeRings(state.axialTiltDeg, state.latitudeDeg, this._localSunVec);

    // Atualiza âncoras de rótulos das linhas imaginárias na borda iluminada do globo (sem alocações)
    const hLen = Math.hypot(this._localSunVec.x, this._localSunVec.z) || 1;
    const lx = this._localSunVec.x / hLen;
    const lz = this._localSunVec.z / hLen;
    const rLbl = this.earthRadius * 1.08;

    this._placeLatAnchor(this.labelAnchors.equator, 0, lx, lz, rLbl);
    this._placeLatAnchor(this.labelAnchors.cancer, state.axialTiltDeg, lx, lz, rLbl);
    this._placeLatAnchor(this.labelAnchors.capricorn, -state.axialTiltDeg, lx, lz, rLbl);
    this._placeLatAnchor(this.labelAnchors.arctic, 90 - state.axialTiltDeg, lx, lz, rLbl);
    this._placeLatAnchor(this.labelAnchors.antarctic, -(90 - state.axialTiltDeg), lx, lz, rLbl);

    this._updateCameraFollow(dt);
  }

  _updateCameraFollow(dt) {
    const currentTarget = this._getCurrentTargetWorldPosition(this._tempVec);

    if (this._cameraTransition) {
      const tr = this._cameraTransition;
      if (isReducedMotion()) {
        tr.progress = 1;
      } else {
        tr.progress = Math.min(1, tr.progress + dt / tr.duration);
      }
      const t = 1 - Math.pow(1 - tr.progress, 3);

      // Acompanha eventual movimento da Terra durante a transição
      if (this.cameraTargetMode === 'earth') {
        const shiftX = currentTarget.x - tr.endTarget.x;
        const shiftZ = currentTarget.z - tr.endTarget.z;
        tr.endTarget.x += shiftX;
        tr.endTarget.z += shiftZ;
        tr.endPos.x += shiftX;
        tr.endPos.z += shiftZ;
      }

      this.camera.position.lerpVectors(tr.startPos, tr.endPos, t);
      this.controls.target.lerpVectors(tr.startTarget, tr.endTarget, t);
      this._previousTargetPos.copy(currentTarget);

      if (tr.progress >= 1) {
        this._cameraTransition = null;
      }
      return;
    }

    if (this._hasPreviousTarget) {
      this._deltaVec.subVectors(currentTarget, this._previousTargetPos);
      this.camera.position.add(this._deltaVec);
      this.controls.target.add(this._deltaVec);
    }
    this._previousTargetPos.copy(currentTarget);
    this._hasPreviousTarget = true;
  }

  _isSurfacePointFrontFacing(worldPos) {
    this._ptRelEarthVec.subVectors(worldPos, this.earthGroup.position).normalize();
    return this._ptRelEarthVec.dot(this._camDirVec) > -0.12;
  }

  _syncClimateCircleLabels(axialTiltDeg) {
    const key = axialTiltDeg.toFixed(1);
    if (key === this._lastClimateTiltKey) return;
    this._lastClimateTiltKey = key;

    const isEarthTilt = Math.abs(axialTiltDeg - 23.5) <= 1.0;
    const merged = Math.abs(90 - 2 * axialTiltDeg) < 8;
    const tiltTxt = axialTiltDeg.toFixed(1).replace('.', ',');
    const polarTxt = (90 - axialTiltDeg).toFixed(1).replace('.', ',');

    if (isEarthTilt) {
      this.labelEls.cancer.textContent = 'Trópico de Câncer';
      this.labelEls.capricorn.textContent = 'Trópico de Capricórnio';
      this.labelEls.arctic.textContent = 'C. Polar Ártico';
      this.labelEls.antarctic.textContent = 'C. Polar Antártico';
    } else if (merged) {
      this.labelEls.cancer.textContent = `Trópico / C. Polar (${tiltTxt}° N)`;
      this.labelEls.capricorn.textContent = `Trópico / C. Polar (${tiltTxt}° S)`;
    } else {
      this.labelEls.cancer.textContent = `Trópico (${tiltTxt}° N)`;
      this.labelEls.capricorn.textContent = `Trópico (${tiltTxt}° S)`;
      this.labelEls.arctic.textContent = `C. Polar (${polarTxt}° N)`;
      this.labelEls.antarctic.textContent = `C. Polar (${polarTxt}° S)`;
    }
  }

  _projectLabel(id, worldPos, visible = true, offsetY = -12) {
    const el = this.labelEls[id];
    const st = this._labelState[id];
    if (!el || !st) return;

    if (!visible) {
      if (st.visible !== false) {
        st.visible = false;
        el.style.display = 'none';
      }
      return;
    }

    this._projVec.copy(worldPos).project(this.camera);
    if (
      this._projVec.z > 1 ||
      this._projVec.x < -1.05 ||
      this._projVec.x > 1.05 ||
      this._projVec.y < -1.05 ||
      this._projVec.y > 1.05
    ) {
      if (st.visible !== false) {
        st.visible = false;
        el.style.display = 'none';
      }
      return;
    }

    const xStr = ((this._projVec.x * 0.5 + 0.5) * this.width).toFixed(1);
    const yStr = ((-this._projVec.y * 0.5 + 0.5) * this.height + offsetY).toFixed(1);

    if (st.visible !== true) {
      st.visible = true;
      el.style.display = 'block';
    }
    if (st.x !== xStr || st.y !== yStr) {
      st.x = xStr;
      st.y = yStr;
      el.style.transform = `translate3d(${xStr}px, ${yStr}px, 0) translate(-50%, -100%)`;
    }
  }

  needsNextFrame(state) {
    if (this._disposed || this._contextLost) return false;
    return Boolean(
      state.isPlaying || this._cameraTransition || this._controlsMoved || this._pointerInteracting
    );
  }

  render(layers, state, latLabelText) {
    if (this._disposed || this._contextLost || !this.renderer) return;
    this._inRender = true;
    try {
      this._controlsMoved = false;
      this.controls.update();
      this.renderer.render(this.scene, this.camera);

      const showLabels = layers.labels;
      const camDistToEarth = this.camera.position.distanceTo(this.earthGroup.position);
      const isGlobeClose = camDistToEarth < 46;
      const showClimateLabels =
        showLabels && isGlobeClose && layers.latLines && state.axialTiltDeg >= 1.5;
      const circlesOverlap = Math.abs(90 - 2 * state.axialTiltDeg) < 8;

      this._syncClimateCircleLabels(state.axialTiltDeg);

      // Atualiza texto dinâmico do marcador de latitude somente quando mudar
      if (latLabelText && latLabelText !== this._lastPinLabelText) {
        this._lastPinLabelText = latLabelText;
        this.labelEls['lat-pin'].textContent = latLabelText;
      }

      // Vetor câmera -> Terra calculado uma única vez por frame (usado nos 6 testes front-facing)
      this._camDirVec.subVectors(this.camera.position, this.earthGroup.position).normalize();

      // Rótulos de visão orbital
      this._projectLabel('sun', this._sunLabelPos, showLabels && !isGlobeClose, -6);
      this._earthLabelPos.set(
        this.earthGroup.position.x,
        this.earthRadius + 2.5,
        this.earthGroup.position.z
      );
      this._projectLabel('earth', this._earthLabelPos, showLabels && !isGlobeClose, -6);

      const wp = this._wpVec;
      for (let i = 0; i < SEASON_MARKERS.length; i += 1) {
        const m = SEASON_MARKERS[i];
        const anchor = this.markerAnchors[m.id];
        anchor.mesh.getWorldPosition(wp);
        wp.y += 2.6;
        this._projectLabel(
          `season-${m.id}`,
          wp,
          showLabels && layers.orbit && !isGlobeClose,
          -4
        );
      }

      // Rótulos de visão do globo (close-up)
      this._projectLabel(
        'north-pole',
        this.guides.northCap.getWorldPosition(wp),
        showLabels && isGlobeClose && layers.axis,
        -8
      );
      this._projectLabel(
        'south-pole',
        this.guides.southCap.getWorldPosition(wp),
        showLabels && isGlobeClose && layers.axis,
        18
      );

      this.labelAnchors.equator.getWorldPosition(wp);
      this._projectLabel(
        'equator',
        wp,
        showLabels && isGlobeClose && layers.latLines && this._isSurfacePointFrontFacing(wp),
        -4
      );

      this.labelAnchors.cancer.getWorldPosition(wp);
      this._projectLabel(
        'cancer',
        wp,
        showClimateLabels && this._isSurfacePointFrontFacing(wp),
        -4
      );

      this.labelAnchors.capricorn.getWorldPosition(wp);
      this._projectLabel(
        'capricorn',
        wp,
        showClimateLabels && this._isSurfacePointFrontFacing(wp),
        -4
      );

      this.labelAnchors.arctic.getWorldPosition(wp);
      this._projectLabel(
        'arctic',
        wp,
        showClimateLabels && !circlesOverlap && this._isSurfacePointFrontFacing(wp),
        -4
      );

      this.labelAnchors.antarctic.getWorldPosition(wp);
      this._projectLabel(
        'antarctic',
        wp,
        showClimateLabels && !circlesOverlap && this._isSurfacePointFrontFacing(wp),
        16
      );

      this.guides.latPin.getWorldPosition(wp);
      this._projectLabel(
        'lat-pin',
        wp,
        showLabels && isGlobeClose && layers.selectedLat && this._isSurfacePointFrontFacing(wp),
        -10
      );
    } finally {
      this._inRender = false;
    }
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;

    this._unsubscribePerf?.();
    this._unsubscribePerf = null;

    this._detachContextLoss?.();
    this._detachContextLoss = null;

    this._resizeObserver?.disconnect();
    this._resizeObserver = null;

    if (this._onWindowResize) {
      window.removeEventListener('resize', this._onWindowResize);
      this._onWindowResize = null;
    }

    if (this.renderer?.domElement) {
      if (this._onPointerDown) {
        this.renderer.domElement.removeEventListener('pointerdown', this._onPointerDown);
      }
      if (this._onPointerUp) {
        this.renderer.domElement.removeEventListener('pointerup', this._onPointerUp);
      }
    }

    this.controls?.dispose();
    this.sunController?.disposeExtra?.();
    this.earthController?.disposeExtra?.();
    disposeObject3D(this.scene);

    if (this.renderer?.domElement && this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
    disposeRenderer(this.renderer);
    this.renderer = null;
  }
}
