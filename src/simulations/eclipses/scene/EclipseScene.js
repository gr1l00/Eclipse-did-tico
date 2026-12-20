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
import { createEarth, createMoon, createStarfield, createSun } from './celestialBodies.js';
import { createOrbitalGuides } from './orbitalGuides.js';
import { createShadowCones } from './shadowCones.js';

const Z_AXIS = new THREE.Vector3(0, 0, 1);
const X_AXIS = new THREE.Vector3(1, 0, 0);

export class EclipseScene {
  constructor({
    container,
    labelsContainer,
    earthOrbitRadius = 75,
    moonOrbitRadius = 20,
    onBodySelect,
    onNeedRender,
    onContextLost,
    onContextRestored,
  }) {
    this.container = container;
    this.labelsContainer = labelsContainer;
    this.earthOrbitRadius = earthOrbitRadius;
    this.moonOrbitRadius = moonOrbitRadius;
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
    this._shadowDirty = true;
    this._lastShadowKey = '';
    this.profile = getQualityProfile();

    this.width = this.container.clientWidth || window.innerWidth || 1;
    this.height = this.container.clientHeight || window.innerHeight || 1;

    this.trackedTarget = null; // 'earth' | 'moon' | 'sun' | null
    this.camTransition = false;
    this.camGoalPos = new THREE.Vector3(0, 35, 65);
    this.camGoalLookAt = new THREE.Vector3(0, 0, 0);
    this.trackOffsetGoal = new THREE.Vector3(18, 12, 22);
    this.elapsedTime = 0;

    // Reutilizáveis para evitar alocações a cada frame
    this._moonWorldPos = new THREE.Vector3();
    this._sunToEarth = new THREE.Vector3();
    this._sunToMoon = new THREE.Vector3();
    this._tempVec = new THREE.Vector3();
    this._offsetVec = new THREE.Vector3();
    this._nodeAxis = new THREE.Vector3();
    this._prevTrackedPos = new THREE.Vector3();
    this._deltaVec = new THREE.Vector3();
    this._hasPrevTrackedPos = false;
    this._lastLabelsVisible = null;

    if (!this._initRenderer()) {
      return;
    }

    this.isAvailable = true;
    this._initLighting();
    this._initObjects();
    this._initLabels();
    this._initInteraction();
    this._applyShadowTier(this.profile);

    this._unsubscribePerf = onPerfChange(({ profile }) => {
      this._applyPerformanceProfile(profile);
    });
  }

  _initRenderer() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#03060d');
    this.scene.fog = new THREE.FogExp2('#03060d', 0.00055);

    this.width = this.container.clientWidth || window.innerWidth || 1;
    this.height = this.container.clientHeight || window.innerHeight || 1;

    const created = createSafeWebGLRenderer(THREE);
    if (!created) {
      renderWebGLFallback(this.container, {
        title: 'Visualização 3D indisponível neste dispositivo',
        message:
          'Não foi possível iniciar o WebGL 2 para exibir o sistema Sol, Terra e Lua em 3D. Tente recarregar a página, ativar a aceleração por hardware ou voltar ao catálogo.',
        actions: [
          {
            label: 'Voltar ao catálogo',
            href: '../../index.html#sim=eclipses',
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

    this.camera = new THREE.PerspectiveCamera(44, this.width / Math.max(1, this.height), 0.2, 2400);
    this.camera.position.set(92, 20, 30);

    this.renderer.setSize(this.width, this.height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.profile.maxDpr));
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.container.appendChild(this.renderer.domElement);

    this._detachContextLoss = attachContextLossHandlers(this.renderer.domElement, {
      container: this.container,
      onLost: () => {
        this._contextLost = true;
        this.onContextLost?.();
      },
      onRestored: () => {
        this._contextLost = false;
        this._shadowDirty = true;
        this.resize();
        this.onContextRestored?.();
      },
    });

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = false;
    this.controls.minDistance = 7;
    this.controls.maxDistance = 520;
    this.controls.target.set(this.earthOrbitRadius, 0, 0);

    // Ao girar ou dar zoom manualmente, interrompemos apenas a animação de entrada,
    // mantendo o astro focado sempre travado no centro da câmera
    this.controls.addEventListener('start', () => {
      this._pointerInteracting = true;
      if (this.camTransition && this.trackedTarget) {
        const bodyPos = this._getTrackedWorldPos();
        if (bodyPos) {
          this.controls.target.copy(bodyPos);
          this._prevTrackedPos.copy(bodyPos);
          this._hasPrevTrackedPos = true;
        }
      }
      this.camTransition = false;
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

    return true;
  }

  _initLighting() {
    // Luz ambiente equilibrada: mantém contraste real dia/noite sem apagar o lado escuro em projetores
    const ambient = new THREE.AmbientLight('#5e7296', 0.36);
    this.scene.add(ambient);

    const hemi = new THREE.HemisphereLight('#a8c8ff', '#101829', 0.16);
    this.scene.add(hemi);

    // Luz direcional focada no sistema Terra-Lua (gera sombra real e nítida de eclipses no modo completo)
    this.sunLight = new THREE.DirectionalLight('#fff8e8', 3.25);
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 180;
    const frustum = 30;
    this.sunLight.shadow.camera.left = -frustum;
    this.sunLight.shadow.camera.right = frustum;
    this.sunLight.shadow.camera.top = frustum;
    this.sunLight.shadow.camera.bottom = -frustum;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.025;

    this.sunLightTarget = new THREE.Object3D();
    this.scene.add(this.sunLightTarget);
    this.sunLight.target = this.sunLightTarget;
    this.scene.add(this.sunLight);
  }

  _applyShadowTier(profile) {
    if (!this.renderer || !this.sunLight) return;
    const enableShadows = !profile.isLight && Boolean(profile.shadows);
    const prevEnabled = this.renderer.shadowMap.enabled;

    this.renderer.shadowMap.enabled = enableShadows;
    this.renderer.shadowMap.autoUpdate = false;
    this.sunLight.castShadow = enableShadows;

    if (enableShadows) {
      const targetSize = Math.min(1024, profile.shadowMapSize || 1024);
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
      if (this.sunLight.shadow.mapSize.x !== targetSize) {
        this.sunLight.shadow.mapSize.set(targetSize, targetSize);
        if (this.sunLight.shadow.map) {
          this.sunLight.shadow.map.dispose();
          this.sunLight.shadow.map = null;
        }
      }
      this._shadowDirty = true;
    }

    if (prevEnabled !== enableShadows) {
      if (this.earthMesh?.material) this.earthMesh.material.needsUpdate = true;
      if (this.moonMesh?.material) this.moonMesh.material.needsUpdate = true;
    }
  }

  _applyPerformanceProfile(profile) {
    if (this._disposed || !this.renderer) return;
    this.profile = profile;

    const maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, profile.maxDpr));
    this._applyShadowTier(profile);

    this.starfield?.userData?.setLightMode?.(profile.isLight);
    this.sunController?.setQuality({
      isLight: profile.isLight,
      reducedMotion: profile.reducedMotion,
    });
    this.earthController?.setQuality({
      isLight: profile.isLight,
      maxAnisotropy,
    });
    this.moonController?.setQuality({
      isLight: profile.isLight,
      maxAnisotropy,
    });

    if (profile.reducedMotion && this.camTransition) {
      this._snapCameraToGoal();
    }

    this._shadowDirty = true;
    this.onNeedRender?.();
  }

  _initObjects() {
    const isLight = this.profile.isLight;
    const reducedMotion = this.profile.reducedMotion;
    const maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();
    const onTextureLoad = () => {
      if (!this._disposed) this.onNeedRender?.();
    };

    this.starfield = createStarfield({ isLight });
    this.scene.add(this.starfield);

    // Sol na origem
    this.sunController = createSun(11.5, { isLight, reducedMotion });
    this.sunMesh = this.sunController.sunMesh;
    this.updateSun = this.sunController.updateSun;
    this.scene.add(this.sunMesh);

    // Terra (WebP + tier de qualidade)
    this.earthController = createEarth(3.9, { isLight, maxAnisotropy, onTextureLoad });
    this.earthGroup = this.earthController.earthGroup;
    this.earthMesh = this.earthController.earthMesh;
    this.cloudMesh = this.earthController.cloudMesh;
    this.setEarthSunDirection = this.earthController.setSunDirection;
    this.scene.add(this.earthGroup);

    // Lua (upload único de moon.webp)
    this.moonController = createMoon(1.25, { isLight, maxAnisotropy, onTextureLoad });
    this.moonMesh = this.moonController.moonMesh;
    this.moonMark = this.moonController.moonMark;
    this.setLunarEclipseIntensity = this.moonController.setLunarEclipseIntensity;

    // Planos, anéis e nós
    this.guides = createOrbitalGuides({
      earthOrbitRadius: this.earthOrbitRadius,
      moonOrbitRadius: this.moonOrbitRadius,
      isLight,
    });
    this.scene.add(this.guides.eclipticPlaneMesh);
    this.scene.add(this.guides.earthOrbitRing);
    this.scene.add(this.guides.alignmentLineMesh);

    this.earthGroup.add(this.guides.lunarOrbitGroup);
    this.guides.lunarOrbitGroup.add(this.moonMesh);
    this.earthGroup.add(this.guides.nodeLineGroup);

    // Cones de sombra suaves (Umbra + Penumbra em 2 draw calls por astro)
    const { earthShadowCone, moonShadowCone } = createShadowCones({ isLight });
    this.earthShadowCone = earthShadowCone;
    this.moonShadowCone = moonShadowCone;
    this.earthGroup.add(this.earthShadowCone);
    this.scene.add(this.moonShadowCone);
  }

  _initLabels() {
    this.labels = [
      { id: 'label-sun', text: 'Sol', variant: 'sun', offsetY: 14, pos: new THREE.Vector3() },
      { id: 'label-earth', text: 'Terra', variant: 'earth', offsetY: 5.5, pos: new THREE.Vector3() },
      { id: 'label-moon', text: 'Lua', variant: 'moon', offsetY: 2.3, pos: new THREE.Vector3() },
      { id: 'label-node-a', text: 'Nó A (ascendente)', variant: 'node-a', offsetY: 2.2, pos: new THREE.Vector3() },
      { id: 'label-node-b', text: 'Nó B (descendente)', variant: 'node-b', offsetY: 2.2, pos: new THREE.Vector3() },
    ];

    this.labelsContainer.innerHTML = '';
    this.labels.forEach((item) => {
      const el = document.createElement('div');
      el.id = item.id;
      el.className = `scene-label scene-label--${item.variant}`;
      el.textContent = item.text;
      this.labelsContainer.appendChild(el);
      item.el = el;
      item._lastVisible = null;
      item._lastX = '';
      item._lastY = '';
      item._lastOpacity = '';
    });
  }

  _invalidateLabelCache() {
    if (!this.labels) return;
    for (let i = 0; i < this.labels.length; i += 1) {
      this.labels[i]._lastVisible = null;
      this.labels[i]._lastX = '';
      this.labels[i]._lastY = '';
      this.labels[i]._lastOpacity = '';
    }
  }

  _initInteraction() {
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this._pointerDownPos = { x: 0, y: 0 };

    const dom = this.renderer.domElement;
    this._onPointerDown = (e) => {
      this._pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    this._onPointerUp = (e) => {
      // Só considera clique de seleção se o usuário não arrastou a câmera
      const dist = Math.hypot(e.clientX - this._pointerDownPos.x, e.clientY - this._pointerDownPos.y);
      if (dist > 6) return;

      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.pointer, this.camera);
      const targets = [
        this.sunMesh,
        this.earthMesh,
        this.moonMesh,
        this.guides.nodeAMesh,
        this.guides.nodeBMesh,
      ];
      const hits = this.raycaster.intersectObjects(targets, false);
      if (!hits.length) return;

      const name = hits[0].object.userData.name;
      if (name === 'Earth') {
        this.focusOnTarget('earth');
        this.onBodySelect?.('earth');
      } else if (name === 'Moon') {
        this.focusOnTarget('moon');
        this.onBodySelect?.('moon');
      } else if (name === 'Sun') {
        this.focusOnTarget('sun');
        this.onBodySelect?.('sun');
      } else if (name === 'NodeA' || name === 'NodeB') {
        const worldPos = new THREE.Vector3();
        hits[0].object.getWorldPosition(worldPos);
        this.setCameraView(worldPos.clone().add(new THREE.Vector3(10, 8, 12)), worldPos);
        this.onBodySelect?.(name);
      }
    };

    this._onWindowResize = () => this.resize();

    dom.addEventListener('pointerdown', this._onPointerDown);
    dom.addEventListener('pointerup', this._onPointerUp);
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

  /**
   * Atualiza posições dos astros, sombras, luz direcional e retorna a posição mundial da Lua.
   */
  updateBodies(state, dt) {
    const animateDecor = Boolean(state.isPlaying && !isReducedMotion());
    if (animateDecor) {
      this.elapsedTime += dt;
    }

    // Posição da Terra na eclíptica (sentido anti-horário visto de cima)
    const ex = Math.cos(state.earthOrbitAngle) * this.earthOrbitRadius;
    const ez = -Math.sin(state.earthOrbitAngle) * this.earthOrbitRadius;
    this.earthGroup.position.set(ex, 0, ez);

    // Orientação espacial fixa da Linha dos Nós e da linha guia de alinhamento
    this.guides.nodeLineGroup.rotation.y = state.nodeLineAngle;
    this.guides.alignmentLineMesh.rotation.y = state.nodeLineAngle;

    // Inclinação do plano orbital lunar em torno da Linha dos Nós
    const tiltRad = THREE.MathUtils.degToRad(state.tiltDegrees);
    this.guides.lunarOrbitGroup.rotation.set(0, state.nodeLineAngle, 0);
    this.guides.lunarOrbitGroup.rotateOnAxis(X_AXIS, tiltRad);

    // Posição da Lua exatamente sobre o anel lunar
    this.moonMesh.position.set(
      Math.cos(state.moonOrbitAngle) * this.moonOrbitRadius,
      0,
      -Math.sin(state.moonOrbitAngle) * this.moonOrbitRadius
    );

    // Rotação sincronizada (mesma face sempre voltada para a Terra)
    this.moonMesh.rotation.y = state.moonOrbitAngle + Math.PI;
    this.moonMesh.updateMatrixWorld(true);
    this.moonMesh.getWorldPosition(this._moonWorldPos);

    // Luz solar direcional acompanha o vetor Sol -> Terra para manter sombras nítidas
    this._sunToEarth.subVectors(this.earthGroup.position, this.sunMesh.position).normalize();
    this.sunLight.position
      .copy(this.earthGroup.position)
      .addScaledVector(this._sunToEarth, -65);
    this.sunLightTarget.position.copy(this.earthGroup.position);
    this.sunLightTarget.updateMatrixWorld();

    // Atualiza direção solar na atmosfera Rayleigh da Terra (vetor Terra -> Sol)
    this._tempVec.copy(this._sunToEarth).negate();
    this.setEarthSunDirection(this._tempVec);

    // Cones de sombra apontam sempre na direção oposta ao Sol
    this.earthShadowCone.quaternion.setFromUnitVectors(Z_AXIS, this._sunToEarth);

    this._sunToMoon.subVectors(this._moonWorldPos, this.sunMesh.position).normalize();
    this.moonShadowCone.position.copy(this._moonWorldPos);
    this.moonShadowCone.quaternion.setFromUnitVectors(Z_AXIS, this._sunToMoon);

    // Animações decorativas pausam quando a simulação está pausada ou em movimento reduzido
    if (animateDecor) {
      this.earthMesh.rotation.y += 0.34 * dt;
      if (this.cloudMesh.visible) {
        this.cloudMesh.rotation.y += 0.4 * dt;
      }
      this.sunMesh.rotation.y += 0.05 * dt;
      this.updateSun(this.elapsedTime, true);

      const nodePulse = 1 + Math.sin(this.elapsedTime * 2.4) * 0.12;
      this.guides.nodeAHalo.scale.set(nodePulse, nodePulse, 1);
      this.guides.nodeBHalo.scale.set(nodePulse, nodePulse, 1);
    }

    // Marca shadowMap para atualização apenas quando posições orbitais mudam
    const shadowKey = `${state.earthOrbitAngle.toFixed(4)}|${state.moonOrbitAngle.toFixed(4)}|${state.tiltDegrees.toFixed(2)}|${state.nodeLineAngle.toFixed(4)}`;
    if (shadowKey !== this._lastShadowKey) {
      this._lastShadowKey = shadowKey;
      this._shadowDirty = true;
    }

    // Atualiza posições dos rótulos 3D
    this.labels[0].pos.copy(this.sunMesh.position);
    this.labels[1].pos.copy(this.earthGroup.position);
    this.labels[2].pos.copy(this._moonWorldPos);

    this._nodeAxis.set(Math.cos(state.nodeLineAngle), 0, -Math.sin(state.nodeLineAngle));
    this.labels[3].pos.copy(this.earthGroup.position).addScaledVector(this._nodeAxis, this.moonOrbitRadius);
    this.labels[4].pos.copy(this.earthGroup.position).addScaledVector(this._nodeAxis, -this.moonOrbitRadius);

    return {
      sunPos: this.sunMesh.position,
      earthPos: this.earthGroup.position,
      moonWorldPos: this._moonWorldPos,
    };
  }

  updateVisibility(layers, showAlignmentLine) {
    this.guides.eclipticPlaneMesh.visible = layers.earthPlane;
    this.guides.earthOrbitRing.visible = layers.earthPlane;
    this.guides.lunarPlaneMesh.visible = layers.lunarPlane;
    this.guides.nodeLineGroup.visible = layers.nodesLine;
    this.earthShadowCone.visible = layers.shadows;
    this.moonShadowCone.visible = layers.shadows;
    this.moonMark.visible = layers.moonMark;
    this.guides.alignmentLineMesh.visible = layers.nodesLine && showAlignmentLine;

    if (this._lastLabelsVisible !== layers.labels) {
      this._lastLabelsVisible = layers.labels;
      this.labelsContainer.style.display = layers.labels ? 'block' : 'none';
    }
    this._shadowDirty = true;
    this.onNeedRender?.();
  }

  _getTrackedWorldPos() {
    if (this.trackedTarget === 'earth') return this.earthGroup.position;
    if (this.trackedTarget === 'moon') return this._moonWorldPos;
    if (this.trackedTarget === 'sun') return this.sunMesh.position;
    return null;
  }

  _getEarthRelativeOffset(radialDist, sideDist, upDist) {
    const radialOut = this.earthGroup.position.clone().normalize();
    if (radialOut.lengthSq() < 1e-4) radialOut.set(1, 0, 0);
    // Tangente perpendicular no plano da eclíptica (olhando a cena de lado)
    const tangent = new THREE.Vector3(-radialOut.z, 0, radialOut.x);
    return radialOut
      .multiplyScalar(radialDist)
      .addScaledVector(tangent, sideDist)
      .add(new THREE.Vector3(0, upDist, 0));
  }

  _snapCameraToGoal() {
    const bodyPos = this._getTrackedWorldPos();
    if (bodyPos) {
      this.controls.target.copy(bodyPos);
      this.camera.position.copy(bodyPos).add(this.trackOffsetGoal);
      this._prevTrackedPos.copy(bodyPos);
      this._hasPrevTrackedPos = true;
    } else {
      this.camera.position.copy(this.camGoalPos);
      this.controls.target.copy(this.camGoalLookAt);
    }
    this.camTransition = false;
    this.controls.update();
  }

  focusOnTarget(targetType, customOffset = null, immediate = false) {
    this.trackedTarget = targetType;
    this.controls.enablePan = false;
    this._hasPrevTrackedPos = false;

    const targetPos = new THREE.Vector3();
    const offset = customOffset ? customOffset.clone() : new THREE.Vector3();

    if (targetType === 'earth') {
      targetPos.copy(this.earthGroup.position);
      this.controls.minDistance = 7;
      if (!customOffset) offset.copy(this._getEarthRelativeOffset(14, 24, 13));
    } else if (targetType === 'moon') {
      this.moonMesh.getWorldPosition(targetPos);
      this.controls.minDistance = 3.2;
      if (!customOffset) offset.set(8.5, 5, 10.5);
    } else if (targetType === 'sun') {
      targetPos.copy(this.sunMesh.position);
      this.controls.minDistance = 20;
      if (!customOffset) offset.set(0, 26, 48);
    }

    this.camGoalPos.copy(targetPos).add(offset);
    this.camGoalLookAt.copy(targetPos);
    this.trackOffsetGoal.copy(offset);

    if (immediate || isReducedMotion()) {
      this._snapCameraToGoal();
    } else {
      this.camTransition = true;
    }
    this.onNeedRender?.();
  }

  setCameraView(pos, lookAt, trackTarget = null, immediate = false) {
    this.trackedTarget = trackTarget;
    this.controls.enablePan = trackTarget === null;
    this._hasPrevTrackedPos = false;
    this.camGoalPos.copy(pos);
    this.camGoalLookAt.copy(lookAt);
    if (trackTarget) {
      this.trackOffsetGoal.subVectors(pos, lookAt);
    }

    if (immediate || isReducedMotion()) {
      this._snapCameraToGoal();
    } else {
      this.camTransition = true;
    }
    this.onNeedRender?.();
  }

  applyCameraPreset(mode, immediate = false) {
    if (mode === 'focus-earth') {
      this.focusOnTarget('earth', null, immediate);
    } else if (mode === 'overview') {
      this.focusOnTarget('sun', new THREE.Vector3(0, 118, 124), immediate);
    } else if (mode === 'solar-closeup') {
      this.focusOnTarget('earth', this._getEarthRelativeOffset(-13, 25, 9), immediate);
    } else if (mode === 'lunar-closeup') {
      this.focusOnTarget('earth', this._getEarthRelativeOffset(15, 28, 11), immediate);
    } else if (mode === 'free') {
      this.focusOnTarget('sun', new THREE.Vector3(0, 56, 112), immediate);
    } else if (mode === 'top') {
      this.focusOnTarget('sun', new THREE.Vector3(0, 168, 0.1), immediate);
    } else if (mode === 'side') {
      this.focusOnTarget('sun', new THREE.Vector3(0, 4, 138), immediate);
    }
  }

  _updateCamera() {
    const bodyPos = this._getTrackedWorldPos();

    if (bodyPos) {
      if (this.camTransition) {
        if (isReducedMotion()) {
          this._snapCameraToGoal();
        } else {
          this._offsetVec.subVectors(this.camera.position, this.controls.target);
          this._offsetVec.lerp(this.trackOffsetGoal, 0.085);
          this.controls.target.lerp(bodyPos, 0.1);
          this.camera.position.copy(this.controls.target).add(this._offsetVec);

          if (
            this._offsetVec.distanceTo(this.trackOffsetGoal) < 0.15 &&
            this.controls.target.distanceTo(bodyPos) < 0.15
          ) {
            this.controls.target.copy(bodyPos);
            this.camera.position.copy(bodyPos).add(this.trackOffsetGoal);
            this.camTransition = false;
          }
          this._prevTrackedPos.copy(bodyPos);
          this._hasPrevTrackedPos = true;
        }
      } else {
        // Deslocamento exato do astro: mantém foco travado sem brigar com zoom ou rotação
        if (this._hasPrevTrackedPos) {
          this._deltaVec.subVectors(bodyPos, this._prevTrackedPos);
          this.camera.position.add(this._deltaVec);
        }
        this.controls.target.copy(bodyPos);
        this._prevTrackedPos.copy(bodyPos);
        this._hasPrevTrackedPos = true;
      }
    } else if (this.camTransition) {
      if (isReducedMotion()) {
        this._snapCameraToGoal();
      } else {
        this.camera.position.lerp(this.camGoalPos, 0.075);
        this.controls.target.lerp(this.camGoalLookAt, 0.075);
        if (this.camera.position.distanceTo(this.camGoalPos) < 0.15) {
          this.camera.position.copy(this.camGoalPos);
          this.controls.target.copy(this.camGoalLookAt);
          this.camTransition = false;
        }
      }
    }

    this._controlsMoved = false;
    this.controls.update();
  }

  _updateLabels(showLabels, showNodesLine) {
    if (!showLabels) return;
    const width = this.width;
    const height = this.height;

    for (let i = 0; i < this.labels.length; i += 1) {
      const item = this.labels[i];
      const isNode = item.id === 'label-node-a' || item.id === 'label-node-b';
      if (isNode && !showNodesLine) {
        if (item._lastVisible !== false) {
          item._lastVisible = false;
          item.el.style.display = 'none';
        }
        continue;
      }

      this._tempVec.copy(item.pos);
      this._tempVec.y += item.offsetY;
      this._tempVec.project(this.camera);

      if (this._tempVec.z > 1 || this._tempVec.z < -1) {
        if (item._lastVisible !== false) {
          item._lastVisible = false;
          item.el.style.display = 'none';
        }
        continue;
      }

      const xStr = ((this._tempVec.x * 0.5 + 0.5) * width).toFixed(1);
      const yStr = ((this._tempVec.y * -0.5 + 0.5) * height).toFixed(1);
      const dist = this.camera.position.distanceTo(item.pos);

      let opacity = 1;
      if (isNode && dist > 165) {
        opacity = Math.max(0.35, 1 - (dist - 165) / 140);
      }
      const opacityStr = opacity.toFixed(2);

      if (item._lastVisible !== true) {
        item._lastVisible = true;
        item.el.style.display = 'block';
      }
      if (item._lastOpacity !== opacityStr) {
        item._lastOpacity = opacityStr;
        item.el.style.opacity = opacityStr;
      }
      if (item._lastX !== xStr || item._lastY !== yStr) {
        item._lastX = xStr;
        item._lastY = yStr;
        item.el.style.transform = `translate3d(${xStr}px, ${yStr}px, 0) translate(-50%, -100%)`;
      }
    }
  }

  needsNextFrame(state) {
    if (this._disposed || this._contextLost) return false;
    return Boolean(
      state.isPlaying || this.camTransition || this._controlsMoved || this._pointerInteracting
    );
  }

  render(layers) {
    if (this._disposed || this._contextLost || !this.renderer) return;
    this._inRender = true;
    try {
      this._updateCamera();
      if (this.renderer.shadowMap.enabled && this._shadowDirty) {
        this.renderer.shadowMap.needsUpdate = true;
        this._shadowDirty = false;
      }
      this.renderer.render(this.scene, this.camera);
      this._updateLabels(layers.labels, layers.nodesLine);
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
