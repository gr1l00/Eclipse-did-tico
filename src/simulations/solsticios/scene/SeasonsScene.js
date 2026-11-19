import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createEarth, createStarfield, createSun } from '../../eclipses/scene/celestialBodies.js';
import { DEG_TO_RAD, SEASON_MARKERS, dayOfYearToEclipticRad } from '../physics/seasonsMath.js';
import { createEarthGuides, createOrbitGuides } from './earthGuides.js';

export class SeasonsScene {
  constructor({ container, labelsContainer, orbitRadius = 68, earthRadius = 5.4, onBodySelect }) {
    this.container = container;
    this.labelsContainer = labelsContainer;
    this.orbitRadius = orbitRadius;
    this.earthRadius = earthRadius;
    this.onBodySelect = onBodySelect;

    this.cameraTargetMode = 'earth';
    this._cameraTransition = null;
    this._previousTargetPos = new THREE.Vector3();
    this._hasPreviousTarget = false;
    this._deltaVec = new THREE.Vector3();
    this._tempVec = new THREE.Vector3();
    this._sunDirVec = new THREE.Vector3();
    this._localSunVec = new THREE.Vector3();
    this._invQuat = new THREE.Quaternion();
    this._elapsed = 0;

    this._initRenderer();
    this._initCameraAndControls();
    this._initLights();
    this._initWorld();
    this._initLabels();
    this._initInteraction();
  }

  _initRenderer() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#060911');

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.container.appendChild(this.renderer.domElement);
  }

  _initCameraAndControls() {
    this.camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.5, 2200);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.enablePan = false; // Mantém o foco travado no astro durante zoom/rotação
    this.controls.minDistance = 12;
    this.controls.maxDistance = 320;
    this.controls.zoomSpeed = 0.9;
    this.controls.rotateSpeed = 0.78;
    this.controls.addEventListener('start', () => {
      this._cameraTransition = null;
    });
  }

  _initLights() {
    this.scene.add(new THREE.AmbientLight(0x2d3f60, 0.78));
    this.scene.add(new THREE.HemisphereLight(0x4a6aa0, 0x101829, 0.45));

    const sunLight = new THREE.PointLight(0xfff7e6, 3.8, 0, 0);
    sunLight.position.set(0, 0, 0);
    this.scene.add(sunLight);
  }

  _initWorld() {
    this.scene.add(createStarfield());

    const { sunMesh, updateSun } = createSun(10.5);
    this.sunMesh = sunMesh;
    this.updateSun = updateSun;
    this.scene.add(this.sunMesh);

    const { orbitGroup, markerAnchors } = createOrbitGuides(this.orbitRadius);
    this.orbitGroup = orbitGroup;
    this.markerAnchors = markerAnchors;
    this.scene.add(this.orbitGroup);

    const { earthGroup, earthTilt, earthMesh, cloudMesh, setSunDirection } = createEarth(this.earthRadius);
    // Zera a rotação fixa em Z de Eclipses para controlar dinamicamente a inclinação axial em X
    earthTilt.rotation.set(0, 0, 0);
    this.earthGroup = earthGroup;
    this.earthTilt = earthTilt;
    this.earthMesh = earthMesh;
    this.cloudMesh = cloudMesh;
    this.setEarthSunDirection = setSunDirection;
    this.scene.add(this.earthGroup);

    this.guides = createEarthGuides(this.earthRadius);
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
      { id: 'lat-pin', text: '20° S', tone: 'selected' },
      ...SEASON_MARKERS.map((m) => ({
        id: `season-${m.id}`,
        text: `${m.short} · ${m.name.split(' ')[0]}`,
        tone: `season-${m.id}`,
      })),
    ];

    this.labelEls = {};
    defs.forEach((d) => {
      const el = document.createElement('div');
      el.className = `scene-label scene-label--${d.tone}`;
      el.textContent = d.text;
      this.labelsContainer.appendChild(el);
      this.labelEls[d.id] = el;
    });
  }

  _initInteraction() {
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', (e) => {
      downX = e.clientX;
      downY = e.clientY;
    });

    canvas.addEventListener('pointerup', (e) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = canvas.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects([this.sunMesh, this.earthMesh], false);
      if (hits.length > 0) {
        const hitName = hits[0].object.userData.name;
        if (hitName === 'Sun') {
          this.applyCameraPreset('orbit');
          this.onBodySelect?.('orbit');
        } else if (hitName === 'Earth') {
          this.applyCameraPreset('globe');
          this.onBodySelect?.('globe');
        }
      }
    });

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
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
   * Calcula offset relativo à Terra colocando o Sol SEMPRE à direita da tela (igual ao PDF didático).
   * - toSun = (-cos(theta), 0, +sin(theta))
   * - side = up x toSun = (sin(theta), 0, cos(theta))
   * - Câmera em earthPos - side * sideDist -> Sol fica à direita!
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
    let targetMode = 'earth';
    let goalPos;
    let goalTarget;

    switch (preset) {
      case 'orbit':
        targetMode = 'sun';
        goalTarget = new THREE.Vector3(0, 0, 0);
        goalPos = new THREE.Vector3(0, 108, 128);
        break;
      case 'top':
        targetMode = 'earth';
        goalTarget = e.clone();
        // Olhar sobre o Polo Norte (levemente recuado para mostrar iluminação polar)
        goalPos = this._getGlobeSideCameraPos(6, 22, -2);
        break;
      case 'globe':
      default:
        targetMode = 'earth';
        goalTarget = e.clone();
        // Vista lateral limpa com raios solares chegando pela direita (como no PDF!)
        goalPos = this._getGlobeSideCameraPos(23.5, 2.2, 2.5);
        break;
    }

    this.cameraTargetMode = targetMode;
    this._syncMinDistance();
    this._getCurrentTargetWorldPosition(this._previousTargetPos);
    this._hasPreviousTarget = true;

    if (immediate) {
      this._cameraTransition = null;
      this.camera.position.copy(goalPos);
      this.controls.target.copy(goalTarget);
      this.controls.update();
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
  }

  updateVisibility(layers) {
    this.guides.latitudeGroup.visible = layers.latLines;
    this.guides.axisGroup.visible = layers.axis;
    this.guides.sunRaysGroup.visible = layers.sunRays;
    this.guides.selectedLatGroup.visible = layers.selectedLat;
    this.orbitGroup.visible = layers.orbit;
  }

  updateBodies(state, dt) {
    this._elapsed += dt;
    this.updateSun?.(this._elapsed);

    const eclipticRad = dayOfYearToEclipticRad(state.dayOfYear);
    this._currentEclipticRad = eclipticRad;

    // Posição orbital da Terra no plano XZ (sentido anti-horário visto de +Y)
    const ex = Math.cos(eclipticRad) * this.orbitRadius;
    const ez = -Math.sin(eclipticRad) * this.orbitRadius;
    this.earthGroup.position.set(ex, 0, ez);

    // Inclinação axial fixa no espaço (Polo Norte inclinado em direção a +Z -> Solstício de Junho quando Terra em -Z)
    this.earthTilt.rotation.set(state.axialTiltDeg * DEG_TO_RAD, 0, 0);

    // Rotação suave da Terra (Oeste -> Leste)
    const spinRate = state.isPlaying ? 0.55 * state.speed : 0.14;
    this.earthMesh.rotation.y += spinRate * dt;
    this.cloudMesh.rotation.y += spinRate * 1.12 * dt;

    // Atualiza direção do Sol na atmosfera Rayleigh da Terra
    this._sunDirVec.set(-ex, 0, -ez).normalize();
    this.setEarthSunDirection(this._sunDirVec);

    // Orienta o feixe de raios solares paralelos para vir sempre da direção do Sol
    // No grupo sunRaysGroup, +X é a direção do Sol -> rotation.y = atan2(-toSunZ, toSunX)
    this.guides.sunRaysGroup.rotation.y = Math.atan2(-this._sunDirVec.z, this._sunDirVec.x);

    // Atualiza matrizes do globo e posiciona guias de latitude / pino no lado iluminado
    this.earthGroup.updateMatrixWorld(true);
    this._invQuat.copy(this.earthTilt.quaternion).invert();
    this._localSunVec.copy(this._sunDirVec).applyQuaternion(this._invQuat);

    this.guides.updateLatitudeRings(state.axialTiltDeg, state.latitudeDeg, this._localSunVec);

    // Atualiza âncoras de rótulos das linhas imaginárias na borda iluminada do globo
    const hLen = Math.hypot(this._localSunVec.x, this._localSunVec.z) || 1;
    const lx = this._localSunVec.x / hLen;
    const lz = this._localSunVec.z / hLen;
    const rLbl = this.earthRadius * 1.08;

    const placeLatAnchor = (anchor, latDeg) => {
      const rad = latDeg * DEG_TO_RAD;
      const r = Math.cos(rad) * rLbl;
      const y = Math.sin(rad) * rLbl;
      anchor.position.set(lx * r, y, lz * r);
    };

    placeLatAnchor(this.labelAnchors.equator, 0);
    placeLatAnchor(this.labelAnchors.cancer, state.axialTiltDeg);
    placeLatAnchor(this.labelAnchors.capricorn, -state.axialTiltDeg);
    placeLatAnchor(this.labelAnchors.arctic, 90 - state.axialTiltDeg);
    placeLatAnchor(this.labelAnchors.antarctic, -(90 - state.axialTiltDeg));

    this._updateCameraFollow(dt);
  }

  _updateCameraFollow(dt) {
    const currentTarget = this._getCurrentTargetWorldPosition(this._tempVec);

    if (this._cameraTransition) {
      const tr = this._cameraTransition;
      tr.progress = Math.min(1, tr.progress + dt / tr.duration);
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

  _projectLabel(el, worldPos, visible = true, offsetY = -12) {
    if (!visible) {
      el.style.display = 'none';
      return;
    }
    const v = worldPos.clone().project(this.camera);
    if (v.z > 1 || v.x < -1.05 || v.x > 1.05 || v.y < -1.05 || v.y > 1.05) {
      el.style.display = 'none';
      return;
    }
    const x = (v.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-v.y * 0.5 + 0.5) * window.innerHeight + offsetY;
    el.style.display = 'block';
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`;
  }

  render(layers, state, latLabelText) {
    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    const showLabels = layers.labels;
    const camDistToEarth = this.camera.position.distanceTo(this.earthGroup.position);
    const isGlobeClose = camDistToEarth < 44;
    const showClimateLabels = showLabels && isGlobeClose && layers.latLines && state.axialTiltDeg >= 1.5;

    // Atualiza texto dinâmico do marcador de latitude
    if (latLabelText) {
      this.labelEls['lat-pin'].textContent = latLabelText;
    }

    // Rótulos de visão orbital
    this._projectLabel(this.labelEls.sun, new THREE.Vector3(0, 13, 0), showLabels && !isGlobeClose, -6);
    this._projectLabel(
      this.labelEls.earth,
      new THREE.Vector3(this.earthGroup.position.x, this.earthRadius + 2.5, this.earthGroup.position.z),
      showLabels && !isGlobeClose,
      -6
    );

    SEASON_MARKERS.forEach((m) => {
      const anchor = this.markerAnchors[m.id];
      const pos = anchor.mesh.getWorldPosition(new THREE.Vector3());
      pos.y += 2.6;
      this._projectLabel(this.labelEls[`season-${m.id}`], pos, showLabels && layers.orbit && !isGlobeClose, -4);
    });

    // Rótulos de visão do globo (close-up)
    const wp = new THREE.Vector3();
    this._projectLabel(
      this.labelEls['north-pole'],
      this.guides.northCap.getWorldPosition(wp),
      showLabels && isGlobeClose && layers.axis,
      -8
    );
    this._projectLabel(
      this.labelEls['south-pole'],
      this.guides.southCap.getWorldPosition(wp),
      showLabels && isGlobeClose && layers.axis,
      18
    );
    this._projectLabel(
      this.labelEls.equator,
      this.labelAnchors.equator.getWorldPosition(wp),
      showLabels && isGlobeClose && layers.latLines,
      -4
    );
    this._projectLabel(
      this.labelEls.cancer,
      this.labelAnchors.cancer.getWorldPosition(wp),
      showClimateLabels,
      -4
    );
    this._projectLabel(
      this.labelEls.capricorn,
      this.labelAnchors.capricorn.getWorldPosition(wp),
      showClimateLabels,
      -4
    );
    this._projectLabel(
      this.labelEls.arctic,
      this.labelAnchors.arctic.getWorldPosition(wp),
      showClimateLabels,
      -4
    );
    this._projectLabel(
      this.labelEls.antarctic,
      this.labelAnchors.antarctic.getWorldPosition(wp),
      showClimateLabels,
      16
    );
    this._projectLabel(
      this.labelEls['lat-pin'],
      this.guides.latPin.getWorldPosition(wp),
      showLabels && isGlobeClose && layers.selectedLat,
      -10
    );
  }
}
