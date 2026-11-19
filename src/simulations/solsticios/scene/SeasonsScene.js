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
    this._projVec = new THREE.Vector3();
    this._wpVec = new THREE.Vector3();
    this._sunLabelPos = new THREE.Vector3(0, 13, 0);
    this._earthLabelPos = new THREE.Vector3();
    this._camDirVec = new THREE.Vector3();
    this._ptRelEarthVec = new THREE.Vector3();
    this._lastClimateTiltKey = '';
    this._lastPinLabelText = '';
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
    this.controls.maxDistance = 520;
    this.controls.zoomSpeed = 0.9;
    this.controls.rotateSpeed = 0.78;
    this.controls.addEventListener('start', () => {
      this._cameraTransition = null;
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
    // Posição inicial agradável destacando o continente americano/atlântico
    earthMesh.rotation.y = 0.65;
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
      { id: 'lat-pin', text: '20° S · meio-dia', tone: 'selected' },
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
        if (hitName === 'Sun' && this.cameraTargetMode !== 'sun') {
          this.applyCameraPreset('orbit');
          this.onBodySelect?.('orbit');
        } else if (hitName === 'Earth' && this.cameraTargetMode !== 'earth') {
          // Só aproxima da Terra se o usuário estiver na visão de Órbita (evita desfazer rotação manual no modo Globo)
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
   * Calcula offset relativo à Terra colocando o Sol à direita da tela.
   * Um leve sunBias oblíquo mantém o eixo visivelmente inclinado mesmo nos equinócios,
   * evitando a ilusão de que o eixo "endireita" em março/setembro.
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
        goalPos = new THREE.Vector3(0, 108 * orbitScale, 128 * orbitScale);
        break;
      case 'top':
        targetMode = 'earth';
        goalTarget = e.clone();
        // Olhar sobre o Polo Norte (levemente recuado para mostrar iluminação polar)
        goalPos = this._getGlobeSideCameraPos(6 * globeScale, 22 * globeScale, -2 * globeScale);
        break;
      case 'globe':
      default:
        targetMode = 'earth';
        goalTarget = e.clone();
        // Vista lateral-oblíqua com raios solares chegando pela direita e inclinação sempre perceptível
        goalPos = this._getGlobeSideCameraPos(21.5 * globeScale, 4.4 * globeScale, 8.2 * globeScale);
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

    // Rotação da Terra (Oeste -> Leste) somente quando em reprodução (respeita pausa em sala)
    if (state.isPlaying) {
      const spinRate = 0.55 * state.speed;
      this.earthMesh.rotation.y += spinRate * dt;
      this.cloudMesh.rotation.y += spinRate * 1.12 * dt;
    }

    // Direção unitária Terra -> Sol (raios solares paralelos)
    this._sunDirVec.set(-ex, 0, -ez).normalize();
    this.setEarthSunDirection(this._sunDirVec);

    // Alinha a DirectionalLight exatamente ao vetor dos raios paralelos (terminador fiel a 90° do ponto subsolar)
    this.sunLight.target.position.copy(this.earthGroup.position);
    this.sunLight.position.copy(this.earthGroup.position).addScaledVector(this._sunDirVec, 40);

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

  _isSurfacePointFrontFacing(worldPos) {
    this._camDirVec.subVectors(this.camera.position, this.earthGroup.position).normalize();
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

  _projectLabel(el, worldPos, visible = true, offsetY = -12) {
    if (!visible) {
      el.style.display = 'none';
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
      el.style.display = 'none';
      return;
    }
    const x = (this._projVec.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-this._projVec.y * 0.5 + 0.5) * window.innerHeight + offsetY;
    el.style.display = 'block';
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`;
  }

  render(layers, state, latLabelText) {
    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    const showLabels = layers.labels;
    const camDistToEarth = this.camera.position.distanceTo(this.earthGroup.position);
    const isGlobeClose = camDistToEarth < 46;
    const showClimateLabels = showLabels && isGlobeClose && layers.latLines && state.axialTiltDeg >= 1.5;
    const circlesOverlap = Math.abs(90 - 2 * state.axialTiltDeg) < 8;

    this._syncClimateCircleLabels(state.axialTiltDeg);

    // Atualiza texto dinâmico do marcador de latitude somente quando mudar
    if (latLabelText && latLabelText !== this._lastPinLabelText) {
      this._lastPinLabelText = latLabelText;
      this.labelEls['lat-pin'].textContent = latLabelText;
    }

    // Rótulos de visão orbital
    this._projectLabel(this.labelEls.sun, this._sunLabelPos, showLabels && !isGlobeClose, -6);
    this._earthLabelPos.set(this.earthGroup.position.x, this.earthRadius + 2.5, this.earthGroup.position.z);
    this._projectLabel(this.labelEls.earth, this._earthLabelPos, showLabels && !isGlobeClose, -6);

    const wp = this._wpVec;
    SEASON_MARKERS.forEach((m) => {
      const anchor = this.markerAnchors[m.id];
      anchor.mesh.getWorldPosition(wp);
      wp.y += 2.6;
      this._projectLabel(this.labelEls[`season-${m.id}`], wp, showLabels && layers.orbit && !isGlobeClose, -4);
    });

    // Rótulos de visão do globo (close-up)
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

    this.labelAnchors.equator.getWorldPosition(wp);
    this._projectLabel(
      this.labelEls.equator,
      wp,
      showLabels && isGlobeClose && layers.latLines && this._isSurfacePointFrontFacing(wp),
      -4
    );

    this.labelAnchors.cancer.getWorldPosition(wp);
    this._projectLabel(
      this.labelEls.cancer,
      wp,
      showClimateLabels && this._isSurfacePointFrontFacing(wp),
      -4
    );

    this.labelAnchors.capricorn.getWorldPosition(wp);
    this._projectLabel(
      this.labelEls.capricorn,
      wp,
      showClimateLabels && this._isSurfacePointFrontFacing(wp),
      -4
    );

    this.labelAnchors.arctic.getWorldPosition(wp);
    this._projectLabel(
      this.labelEls.arctic,
      wp,
      showClimateLabels && !circlesOverlap && this._isSurfacePointFrontFacing(wp),
      -4
    );

    this.labelAnchors.antarctic.getWorldPosition(wp);
    this._projectLabel(
      this.labelEls.antarctic,
      wp,
      showClimateLabels && !circlesOverlap && this._isSurfacePointFrontFacing(wp),
      16
    );

    this.guides.latPin.getWorldPosition(wp);
    this._projectLabel(
      this.labelEls['lat-pin'],
      wp,
      showLabels && isGlobeClose && layers.selectedLat && this._isSurfacePointFrontFacing(wp),
      -10
    );
  }
}
