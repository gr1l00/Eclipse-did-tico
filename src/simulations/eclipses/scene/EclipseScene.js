import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createEarth, createMoon, createStarfield, createSun } from './celestialBodies.js';
import { createOrbitalGuides } from './orbitalGuides.js';
import { createShadowCones } from './shadowCones.js';

const Z_AXIS = new THREE.Vector3(0, 0, 1);
const X_AXIS = new THREE.Vector3(1, 0, 0);

export class EclipseScene {
  constructor({ container, labelsContainer, earthOrbitRadius = 75, moonOrbitRadius = 20, onBodySelect }) {
    this.container = container;
    this.labelsContainer = labelsContainer;
    this.earthOrbitRadius = earthOrbitRadius;
    this.moonOrbitRadius = moonOrbitRadius;
    this.onBodySelect = onBodySelect;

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

    this._initRenderer();
    this._initLighting();
    this._initObjects();
    this._initLabels();
    this._initInteraction();
  }

  _initRenderer() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#050811');
    this.scene.fog = new THREE.FogExp2('#050811', 0.00085);

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.2, 2200);
    this.camera.position.set(92, 20, 30);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = true;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 520;
    this.controls.target.set(this.earthOrbitRadius, 0, 0);

    this.controls.addEventListener('start', () => {
      this.trackedTarget = null;
      this.camTransition = false;
    });
  }

  _initLighting() {
    // Luz ambiente suave para que o lado noturno dos astros continue legível em projetores
    const ambient = new THREE.AmbientLight('#7a8db5', 0.52);
    this.scene.add(ambient);

    const hemi = new THREE.HemisphereLight('#bfd8ff', '#1c2438', 0.22);
    this.scene.add(hemi);

    // Luz direcional focada no sistema Terra-Lua (gera sombra real e nítida de eclipses!)
    this.sunLight = new THREE.DirectionalLight('#fff6db', 3.1);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 180;
    const frustum = 30;
    this.sunLight.shadow.camera.left = -frustum;
    this.sunLight.shadow.camera.right = frustum;
    this.sunLight.shadow.camera.top = frustum;
    this.sunLight.shadow.camera.bottom = -frustum;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;

    this.sunLightTarget = new THREE.Object3D();
    this.scene.add(this.sunLightTarget);
    this.sunLight.target = this.sunLightTarget;
    this.scene.add(this.sunLight);
  }

  _initObjects() {
    this.scene.add(createStarfield());

    // Sol na origem
    const { sunMesh, innerCorona, outerCorona } = createSun(11.5);
    this.sunMesh = sunMesh;
    this.innerCorona = innerCorona;
    this.outerCorona = outerCorona;
    this.scene.add(this.sunMesh);

    // Terra
    const { earthGroup, earthMesh, cloudMesh } = createEarth(3.9);
    this.earthGroup = earthGroup;
    this.earthMesh = earthMesh;
    this.cloudMesh = cloudMesh;
    this.scene.add(this.earthGroup);

    // Lua
    const { moonMesh, moonMark, setLunarEclipseIntensity } = createMoon(1.25);
    this.moonMesh = moonMesh;
    this.moonMark = moonMark;
    this.setLunarEclipseIntensity = setLunarEclipseIntensity;

    // Planos, anéis e nós
    this.guides = createOrbitalGuides({
      earthOrbitRadius: this.earthOrbitRadius,
      moonOrbitRadius: this.moonOrbitRadius,
    });
    this.scene.add(this.guides.eclipticPlaneMesh);
    this.scene.add(this.guides.earthOrbitRing);
    this.scene.add(this.guides.alignmentLineMesh);

    this.earthGroup.add(this.guides.lunarOrbitGroup);
    this.guides.lunarOrbitGroup.add(this.moonMesh);
    this.earthGroup.add(this.guides.nodeLineGroup);

    // Cones de sombra suaves (Umbra + Penumbra)
    const { earthShadowCone, moonShadowCone } = createShadowCones();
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
    });
  }

  _initInteraction() {
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this._pointerDownPos = { x: 0, y: 0 };

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', (e) => {
      this._pointerDownPos = { x: e.clientX, y: e.clientY };
    });

    dom.addEventListener('pointerup', (e) => {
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
    });

    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  /**
   * Atualiza posições dos astros, sombras, luz direcional e retorna a posição mundial da Lua.
   */
  updateBodies(state, dt) {
    this.elapsedTime += dt;

    // Posição da Terra na eclíptica (sentido anti-horário visto de cima)
    const ex = Math.cos(state.earthOrbitAngle) * this.earthOrbitRadius;
    const ez = -Math.sin(state.earthOrbitAngle) * this.earthOrbitRadius;
    this.earthGroup.position.set(ex, 0, ez);

    // Orientação espacial fixa da Linha dos Nós
    this.guides.nodeLineGroup.rotation.y = state.nodeLineAngle;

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

    // Luz solar direcional acompanha o vetor Sol -> Terra para manter sombras super nítidas
    this._sunToEarth.subVectors(this.earthGroup.position, this.sunMesh.position).normalize();
    this.sunLight.position
      .copy(this.earthGroup.position)
      .addScaledVector(this._sunToEarth, -65);
    this.sunLightTarget.position.copy(this.earthGroup.position);
    this.sunLightTarget.updateMatrixWorld();

    // Cones de sombra apontam sempre na direção oposta ao Sol
    this.earthShadowCone.quaternion.setFromUnitVectors(Z_AXIS, this._sunToEarth);

    this._sunToMoon.subVectors(this._moonWorldPos, this.sunMesh.position).normalize();
    this.moonShadowCone.position.copy(this._moonWorldPos);
    this.moonShadowCone.quaternion.setFromUnitVectors(Z_AXIS, this._sunToMoon);

    // Rotações suaves contínuas
    this.earthMesh.rotation.y += 0.48 * dt;
    this.cloudMesh.rotation.y += 0.56 * dt;
    this.sunMesh.rotation.y += 0.08 * dt;

    // Pulso orgânico sutil na coroa solar e nos halos dos Nós
    const coronaPulse = 1 + Math.sin(this.elapsedTime * 1.4) * 0.025;
    this.innerCorona.scale.set(11.5 * 3.3 * coronaPulse, 11.5 * 3.3 * coronaPulse, 1);

    const nodePulse = 1 + Math.sin(this.elapsedTime * 2.4) * 0.12;
    this.guides.nodeAHalo.scale.set(nodePulse, nodePulse, 1);
    this.guides.nodeBHalo.scale.set(nodePulse, nodePulse, 1);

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
    this.labelsContainer.style.display = layers.labels ? 'block' : 'none';
  }

  focusOnTarget(targetType) {
    this.trackedTarget = targetType;
    const targetPos = new THREE.Vector3();
    const offset = new THREE.Vector3();

    if (targetType === 'earth') {
      targetPos.copy(this.earthGroup.position);
      offset.set(22, 14, 28);
    } else if (targetType === 'moon') {
      this.moonMesh.getWorldPosition(targetPos);
      offset.set(8.5, 5, 10.5);
    } else if (targetType === 'sun') {
      targetPos.copy(this.sunMesh.position);
      offset.set(0, 26, 48);
    }

    this.camGoalPos.copy(targetPos).add(offset);
    this.camGoalLookAt.copy(targetPos);
    this.trackOffsetGoal.copy(offset);
    this.camTransition = true;
  }

  setCameraView(pos, lookAt) {
    this.trackedTarget = null;
    this.camGoalPos.copy(pos);
    this.camGoalLookAt.copy(lookAt);
    this.camTransition = true;
  }

  applyCameraPreset(mode) {
    if (mode === 'focus-earth') {
      this.focusOnTarget('earth');
    } else if (mode === 'overview') {
      this.setCameraView(new THREE.Vector3(0, 118, 124), new THREE.Vector3(0, 0, 0));
    } else if (mode === 'solar-closeup') {
      this.setCameraView(
        new THREE.Vector3(this.earthOrbitRadius - 12, 10, 24),
        new THREE.Vector3(this.earthOrbitRadius - 5, 0, 0)
      );
    } else if (mode === 'lunar-closeup') {
      this.setCameraView(
        new THREE.Vector3(this.earthOrbitRadius + 14, 12, 30),
        new THREE.Vector3(this.earthOrbitRadius + 7, 0, 0)
      );
    } else if (mode === 'free') {
      this.setCameraView(new THREE.Vector3(0, 56, 112), new THREE.Vector3(0, 0, 0));
    } else if (mode === 'top') {
      this.setCameraView(new THREE.Vector3(0, 168, 0.1), new THREE.Vector3(0, 0, 0));
    } else if (mode === 'side') {
      this.setCameraView(new THREE.Vector3(0, 4, 138), new THREE.Vector3(0, 0, 0));
    }
  }

  _updateCamera() {
    const track = (getTargetPos) => {
      this._offsetVec.subVectors(this.camera.position, this.controls.target);
      if (this.camTransition) {
        this._offsetVec.lerp(this.trackOffsetGoal, 0.075);
        if (this._offsetVec.distanceTo(this.trackOffsetGoal) < 0.15) {
          this.camTransition = false;
        }
      }
      this.controls.target.lerp(getTargetPos(), 0.09);
      this.camera.position.copy(this.controls.target).add(this._offsetVec);
    };

    if (this.trackedTarget === 'earth') {
      track(() => this.earthGroup.position);
    } else if (this.trackedTarget === 'moon') {
      track(() => this._moonWorldPos);
    } else if (this.camTransition) {
      this.camera.position.lerp(this.camGoalPos, 0.065);
      const look = this.trackedTarget === 'sun' ? this.sunMesh.position : this.camGoalLookAt;
      this.controls.target.lerp(look, 0.065);
      if (this.camera.position.distanceTo(this.camGoalPos) < 0.15) {
        this.camTransition = false;
      }
    }

    this.controls.update();
  }

  _updateLabels(showLabels, showNodesLine) {
    if (!showLabels) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.labels.forEach((item) => {
      const isNode = item.id === 'label-node-a' || item.id === 'label-node-b';
      if (isNode && !showNodesLine) {
        item.el.style.display = 'none';
        return;
      }

      this._tempVec.copy(item.pos);
      this._tempVec.y += item.offsetY;
      this._tempVec.project(this.camera);

      if (this._tempVec.z > 1 || this._tempVec.z < -1) {
        item.el.style.display = 'none';
        return;
      }

      const x = (this._tempVec.x * 0.5 + 0.5) * width;
      const y = (this._tempVec.y * -0.5 + 0.5) * height;
      const dist = this.camera.position.distanceTo(item.pos);

      // Suaviza rótulos dos nós quando a câmera está muito distante para não poluir a tela
      let opacity = 1;
      if (isNode && dist > 165) {
        opacity = Math.max(0.35, 1 - (dist - 165) / 140);
      }

      item.el.style.display = 'block';
      item.el.style.opacity = opacity.toFixed(2);
      item.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`;
    });
  }

  render(layers) {
    this._updateCamera();
    this.renderer.render(this.scene, this.camera);
    this._updateLabels(layers.labels, layers.nodesLine);
  }
}
