import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ArrowLeft,
  Compass,
  Footprints,
  MessageCircle,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import {
  createOrbitCameraEngine,
  type OrbitCameraEngineHandle,
} from '../../engine/orbitCameraEngine';
import { STEP_LENGTH_METERS, type Vec3Tuple } from '../../engine/routeEngine';
import { useStepNavigator } from '../../engine/useStepNavigator';
import type { SpaceViewerProps } from '../registry';
import { createTextureLibrary } from './piso1/textures';
import { createMaterialLibrary } from './piso1/materials';
import { buildArchitecture } from './piso1/architecture';
import { buildFurniture } from './piso1/furniture';
import { buildFloor2 } from './buildFloor2';
import { buildFloor3Terrace } from './buildFloor3Terrace';

export type HouseLevelFilter = 'piso-1' | 'piso-2' | 'terraza' | 'exterior';

export interface HouseZoneTarget {
  id: string;
  label: string;
  level: HouseLevelFilter;
  /** Uncentered house world coordinates [X, Y, Z] */
  position: Vec3Tuple;
  /** Ordered 3D pedestrian waypoints starting from MAIN_ENTRANCE_DOOR */
  walkPath: Vec3Tuple[];
}

/** Main front entrance door threshold (`puerta principal`, X = +1.02, Y = 0, Z = +4.42) */
const MAIN_ENTRANCE_DOOR: Vec3Tuple = [1.02, 0.05, 4.42];

/** Shared staircase spine path from front door up to Piso 2 landing (Y = 2.75m) */
const PATH_TO_PISO2_LANDING: Vec3Tuple[] = [
  MAIN_ENTRANCE_DOOR,
  [1.08, 0.05, 3.25],
  [1.65, 0.05, 1.45],
  [3.65, 0.05, 1.22],
  [5.38, 0.05, 1.48],
  [5.41, 0.72, 2.95],
  [5.41, 1.38, 4.62],
  [4.35, 1.38, 4.62],
  [4.33, 2.08, 3.05],
  [4.33, 2.75, 1.62],
];

/** Shared staircase path continuing from Piso 2 landing up through the grey terrace door (Y = 5.58m) */
const PATH_TO_TERRACE_PORCH: Vec3Tuple[] = [
  ...PATH_TO_PISO2_LANDING,
  [4.45, 2.75, 1.28],
  [5.44, 2.75, 1.48],
  [5.45, 3.45, 3.02],
  [5.45, 4.14, 4.58],
  [4.35, 4.14, 4.58],
  [4.33, 4.86, 3.08],
  [4.33, 5.58, 1.82],
  [2.72, 5.58, 1.65],
  [2.71, 5.58, 0.85],
];

const HOUSE_ZONES: HouseZoneTarget[] = [
  // Piso 1 — Planta Baja
  {
    id: 'p1-sala',
    label: 'Sala',
    level: 'piso-1',
    position: [3.15, 0, 1.25],
    walkPath: [MAIN_ENTRANCE_DOOR, [1.12, 0.05, 3.15], [1.85, 0.05, 1.75], [3.15, 0.05, 1.25]],
  },
  {
    id: 'p1-comedor',
    label: 'Comedor',
    level: 'piso-1',
    position: [0.95, 0, -2.9],
    walkPath: [
      MAIN_ENTRANCE_DOOR,
      [1.15, 0.05, 2.8],
      [1.42, 0.05, 0.35],
      [1.35, 0.05, -1.15],
      [0.95, 0.05, -2.55],
    ],
  },
  {
    id: 'p1-cocina',
    label: 'Cocina',
    level: 'piso-1',
    position: [-3.25, 0, -2.9],
    walkPath: [
      MAIN_ENTRANCE_DOOR,
      [1.15, 0.05, 2.8],
      [1.42, 0.05, 0.35],
      [1.15, 0.05, -1.35],
      [-1.35, 0.05, -2.25],
      [-3.05, 0.05, -2.85],
    ],
  },
  {
    id: 'p1-lavado',
    label: 'Área de lavado',
    level: 'piso-1',
    position: [-2.85, 0, 0.55],
    walkPath: [
      MAIN_ENTRANCE_DOOR,
      [1.15, 0.05, 2.8],
      [1.35, 0.05, 0.25],
      [0.85, 0.05, -1.25],
      [-2.2, 0.05, -1.35],
      [-4.45, 0.05, -1.1],
      [-4.35, 0.05, 0.45],
      [-2.95, 0.05, 0.52],
    ],
  },
  {
    id: 'p1-patio',
    label: 'Patio',
    level: 'piso-1',
    position: [4.35, 0, -2.88],
    walkPath: [
      MAIN_ENTRANCE_DOOR,
      [1.15, 0.05, 2.8],
      [1.42, 0.05, 0.35],
      [1.55, 0.05, -1.55],
      [2.65, 0.05, -2.65],
      [4.2, 0.05, -2.85],
    ],
  },

  // Piso 2 — Segundo Nivel
  {
    id: 'p2-sala-familiar',
    label: 'Sala familiar',
    level: 'piso-2',
    position: [3.95, 2.7, -0.55],
    walkPath: [...PATH_TO_PISO2_LANDING, [4.05, 2.75, 0.55], [3.95, 2.75, -0.55]],
  },
  {
    id: 'p2-estudio',
    label: 'Estudio',
    level: 'piso-2',
    position: [2.72, 2.7, 2.95],
    walkPath: [...PATH_TO_PISO2_LANDING, [3.15, 2.75, 1.35], [2.72, 2.75, 2.85]],
  },
  {
    id: 'p2-hab-principal',
    label: 'Hab. principal',
    level: 'piso-2',
    position: [-0.35, 2.7, 2.35],
    walkPath: [
      ...PATH_TO_PISO2_LANDING,
      [2.85, 2.75, 1.16],
      [1.45, 2.75, 1.16],
      [-0.15, 2.75, 2.25],
    ],
  },
  {
    id: 'p2-bano-closet',
    label: 'Walk-in / Baño',
    level: 'piso-2',
    position: [-0.25, 2.7, -0.85],
    walkPath: [
      ...PATH_TO_PISO2_LANDING,
      [2.85, 2.75, 1.16],
      [1.25, 2.75, 1.12],
      [0.45, 2.75, 0.25],
      [-0.15, 2.75, -0.78],
    ],
  },
  {
    id: 'p2-hab-2',
    label: 'Habitación 2',
    level: 'piso-2',
    position: [-0.7, 2.7, -4.45],
    walkPath: [
      ...PATH_TO_PISO2_LANDING,
      [3.55, 2.75, 0.35],
      [2.35, 2.75, -2.15],
      [0.12, 2.75, -2.45],
      [-0.45, 2.75, -4.15],
    ],
  },
  {
    id: 'p2-hab-3',
    label: 'Habitación 3',
    level: 'piso-2',
    position: [2.65, 2.7, -4.35],
    walkPath: [
      ...PATH_TO_PISO2_LANDING,
      [3.55, 2.75, 0.35],
      [2.15, 2.75, -2.15],
      [1.25, 2.75, -2.85],
      [2.35, 2.75, -4.15],
    ],
  },

  // Nivel 3 — Terraza / Azotea
  {
    id: 'p3-terraza-pergola',
    label: 'Terraza y pérgola',
    level: 'terraza',
    position: [-1.45, 5.54, 1.15],
    walkPath: [...PATH_TO_TERRACE_PORCH, [1.15, 5.58, 0.35], [-1.35, 5.58, 1.15]],
  },
  {
    id: 'p3-area-techada',
    label: 'Área techada',
    level: 'terraza',
    position: [2.85, 5.54, -0.25],
    walkPath: [...PATH_TO_TERRACE_PORCH, [2.85, 5.58, -0.25]],
  },
];

const LEVEL_TABS: Array<{ id: HouseLevelFilter; label: string }> = [
  { id: 'piso-1', label: 'Piso 1' },
  { id: 'piso-2', label: 'Piso 2' },
  { id: 'terraza', label: 'Terraza' },
  { id: 'exterior', label: 'Exterior' },
];

const MAX_ROUTE_DOTS = 96;

interface ViewerSceneHandle {
  engine: OrbitCameraEngineHandle;
  requestRender: () => void;
  setLevelVisibility: (level: HouseLevelFilter) => void;
  frameThreeStoryFacade: () => void;
  frameAerialOverview: (levelY?: number) => void;
  /** Pans orbital target & camera by identical delta — 0% automatic zoom change! */
  panAerialNoZoom: (worldPos: Vec3Tuple) => void;
  syncRouteVisuals: (curve: THREE.CatmullRomCurve3 | null, progress: number, visible: boolean) => void;
}

export function CasaPradoOrientalViewer({
  propertyTitle,
  navMode,
  onStartWalking,
  onExitWalking,
  onOpenBooking,
  isSold = false,
}: SpaceViewerProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneHandleRef = useRef<ViewerSceneHandle | null>(null);

  const [activeLevel, setActiveLevel] = useState<HouseLevelFilter>('piso-1');
  const [activeZoneId, setActiveZoneId] = useState<string>('p1-sala');
  const [hasInteracted, setHasInteracted] = useState(false);

  const isWalking = navMode === 'walking';

  const activeZone = useMemo(
    () => HOUSE_ZONES.find((z) => z.id === activeZoneId) ?? HOUSE_ZONES[0],
    [activeZoneId]
  );

  const activeCurve = useMemo(() => {
    const pts = activeZone.walkPath.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
    return new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.18);
  }, [activeZone]);

  const routeDistanceMeters = useMemo(
    () => Math.max(activeCurve.getLength(), 1.5),
    [activeCurve]
  );

  const stepNav = useStepNavigator({
    active: isWalking,
    totalDistanceMeters: routeDistanceMeters,
    stepMeters: STEP_LENGTH_METERS,
  });

  const levelZones = useMemo(
    () => HOUSE_ZONES.filter((z) => z.level === activeLevel),
    [activeLevel]
  );

  // Build 3-level Three.js scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      logarithmicDepthBuffer: true,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 600);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xebeef2);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    // Natural Caribbean daylight + soft fill
    const hemi = new THREE.HemisphereLight(0xf2f7ff, 0x7c746a, 1.05);
    const sun = new THREE.DirectionalLight(0xfff4e2, 2.25);
    sun.position.set(12, 20, 15);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 52;
    sun.shadow.camera.left = -13;
    sun.shadow.camera.right = 13;
    sun.shadow.camera.top = 13;
    sun.shadow.camera.bottom = -13;
    sun.shadow.bias = -0.0004;
    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.55);
    fillLight.position.set(-12, 10, -10);
    scene.add(hemi, sun, fillLight);

    // 1. Build Piso 1 + Furniture
    const glCtx = renderer.getContext();
    const dbgInfo = glCtx.getExtension('WEBGL_debug_renderer_info');
    const glRendererStr = dbgInfo
      ? String(glCtx.getParameter(dbgInfo.UNMASKED_RENDERER_WEBGL) || '')
      : '';
    const isSoftwareGl = /swiftshader|llvmpipe|software/i.test(glRendererStr);

    const p1Tex = createTextureLibrary(
      isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy())
    );
    const p1Mats = createMaterialLibrary(p1Tex, isSoftwareGl);
    const p1Arch = buildArchitecture(p1Mats);
    const p1Furn = buildFurniture(p1Mats);
    p1Arch.floorGroup.add(...Object.values(p1Furn.zones), p1Arch.roofGroup);

    // 2. Build Piso 2 (including front cantilevered balcony & Level 2 tower)
    const p2Build = buildFloor2();

    // 3. Build Nivel 3 / Terraza Azotea (wood-porcelain deck, low white walls, covered porch & dark-grey pergola)
    const p3Build = buildFloor3Terrace({
      greyStoneMat: p2Build.greyStoneMat,
      terraceWoodMat: p2Build.terraceWoodMat,
    });
    p1Arch.floorGroup.add(p3Build.level1TowerStonePatch);

    // Unified centered property root
    const houseGroup = new THREE.Group();
    houseGroup.name = 'casa-prado-oriental-root';
    houseGroup.add(p1Arch.floorGroup, p2Build.floor2Group, p3Build.floor3Group);
    scene.add(houseGroup);

    // 3D Walking Route Indicators (Blue Dots + Pulsing User Marker starting at Main Front Door!)
    const routeOverlayGroup = new THREE.Group();
    routeOverlayGroup.name = 'walking-route-overlay';
    routeOverlayGroup.visible = false;

    const dotGeo = new THREE.SphereGeometry(0.068, 12, 10);
    const dotMat = new THREE.MeshBasicMaterial({ color: 0x1a73e8 });
    const routeDotsMesh = new THREE.InstancedMesh(dotGeo, dotMat, MAX_ROUTE_DOTS);
    routeDotsMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    routeOverlayGroup.add(routeDotsMesh);

    const userMarkerGroup = new THREE.Group();
    const haloRing = new THREE.Mesh(
      new THREE.RingGeometry(0.19, 0.29, 28),
      new THREE.MeshBasicMaterial({
        color: 0x1a73e8,
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
      })
    );
    haloRing.rotation.x = -Math.PI / 2;
    haloRing.position.y = 0.015;
    const whiteBase = new THREE.Mesh(
      new THREE.CircleGeometry(0.18, 24),
      new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
    );
    whiteBase.rotation.x = -Math.PI / 2;
    whiteBase.position.y = 0.02;
    const blueCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 16, 14),
      new THREE.MeshBasicMaterial({ color: 0x1a73e8 })
    );
    blueCore.position.y = 0.09;
    userMarkerGroup.add(haloRing, whiteBase, blueCore);
    routeOverlayGroup.add(userMarkerGroup);

    // Destination pin ring
    const destPin = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.27, 28),
      new THREE.MeshBasicMaterial({ color: 0xff5a1f, side: THREE.DoubleSide })
    );
    destPin.rotation.x = -Math.PI / 2;
    routeOverlayGroup.add(destPin);

    houseGroup.add(routeOverlayGroup);

    const camera = new THREE.PerspectiveCamera(
      38,
      Math.max(container.clientWidth, 1) / Math.max(container.clientHeight, 1),
      0.2,
      140
    );
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;

    // Smooth custom camera pan/frame state (preserves zoom on room switches!)
    let customAnimActive = false;
    let customAnimStartMs = 0;
    let customAnimDurationMs = 680;
    const animStartCam = new THREE.Vector3();
    const animEndCam = new THREE.Vector3();
    const animStartTarget = new THREE.Vector3();
    const animEndTarget = new THREE.Vector3();

    let frameId = 0;
    let disposed = false;

    const requestRender = () => {
      if (disposed || frameId) return;
      frameId = requestAnimationFrame((nowMs) => {
        frameId = 0;
        if (disposed) return;

        const engineMoving = engine.update(nowMs);

        let customMoving = false;
        if (customAnimActive) {
          const t = Math.min(1, Math.max(0, (nowMs - customAnimStartMs) / customAnimDurationMs));
          const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
          camera.position.lerpVectors(animStartCam, animEndCam, e);
          controls.target.lerpVectors(animStartTarget, animEndTarget, e);
          if (t >= 1) {
            camera.position.copy(animEndCam);
            controls.target.copy(animEndTarget);
            customAnimActive = false;
          } else {
            customMoving = true;
          }
        }

        const damped = controls.update();
        renderer.render(scene, camera);
        if (engineMoving || customMoving || damped) {
          requestRender();
        }
      });
    };

    const engine = createOrbitCameraEngine({
      camera,
      controls,
      container,
      houseGroup,
      ceilingHeightM: 2.7,
      onRequestRender: requestRender,
    });

    // Align street & sidewalk surround outside houseGroup so Box3 axis stays 100% centered on the house!
    p1Arch.exteriorGroup.position.copy(houseGroup.position);
    scene.add(p1Arch.exteriorGroup);

    const onUserControlStart = () => {
      customAnimActive = false;
      engine.cancelTransition();
    };
    controls.addEventListener('start', onUserControlStart);
    controls.addEventListener('change', requestRender);

    const startSmoothCameraMove = (
      nextCam: THREE.Vector3,
      nextTarget: THREE.Vector3,
      durationMs = 700
    ) => {
      engine.cancelTransition();
      animStartCam.copy(camera.position);
      animEndCam.copy(nextCam);
      animStartTarget.copy(controls.target);
      animEndTarget.copy(nextTarget);
      customAnimStartMs = performance.now();
      customAnimDurationMs = durationMs;
      customAnimActive = true;
      requestRender();
    };

    const setLevelVisibility = (level: HouseLevelFilter) => {
      if (level === 'piso-1') {
        p1Arch.floorGroup.visible = true;
        p1Arch.roofGroup.visible = false;
        p2Build.floor2Group.visible = false;
        p3Build.floor3Group.visible = false;
      } else if (level === 'piso-2') {
        p1Arch.floorGroup.visible = true;
        p1Arch.roofGroup.visible = true;
        p2Build.floor2Group.visible = true;
        p2Build.floor2RoofGroup.visible = false;
        p3Build.floor3Group.visible = false;
      } else if (level === 'terraza') {
        p1Arch.floorGroup.visible = true;
        p1Arch.roofGroup.visible = true;
        p2Build.floor2Group.visible = true;
        p2Build.floor2RoofGroup.visible = true;
        p3Build.floor3Group.visible = true;
        p3Build.floor3RoofGroup.visible = true;
      } else {
        // 'exterior' — full 3-level closed architectural maquette
        p1Arch.floorGroup.visible = true;
        p1Arch.roofGroup.visible = true;
        p2Build.floor2Group.visible = true;
        p2Build.floor2RoofGroup.visible = true;
        p3Build.floor3Group.visible = true;
        p3Build.floor3RoofGroup.visible = true;
      }
      requestRender();
    };

    const frameThreeStoryFacade = () => {
      setLevelVisibility('exterior');
      const aspect = Math.max(container.clientWidth, 1) / Math.max(container.clientHeight, 1);
      const scale = aspect < 0.72 ? 1.46 : aspect < 1.0 ? 1.2 : 1.0;
      const target = new THREE.Vector3(0, 3.85, 0);
      const camPos = new THREE.Vector3(1.6 * scale, 4.45, 19.4 * scale);
      startSmoothCameraMove(camPos, target, 760);
    };

    const frameAerialOverview = (levelY = 0) => {
      const aspect = Math.max(container.clientWidth, 1) / Math.max(container.clientHeight, 1);
      const scale = aspect < 0.72 ? 1.36 : aspect < 1.0 ? 1.16 : 1.0;
      const target = new THREE.Vector3(0, levelY + 0.85, 0);
      const camPos = new THREE.Vector3(10.8 * scale, levelY + 12.2 * scale, 11.4 * scale);
      startSmoothCameraMove(camPos, target, 740);
    };

    // Strict Showroom rule: Aerial room switching WITHOUT automatic zoom!
    // Shifts controls.target and camera.position by the exact same delta so distance & angle stay 100% unchanged.
    const panAerialNoZoom = (worldPos: Vec3Tuple) => {
      const currentOffset = camera.position.clone().sub(controls.target);
      const nextTarget = new THREE.Vector3(
        worldPos[0] - engine.centerOffset.x,
        worldPos[1] + 0.85,
        worldPos[2] - engine.centerOffset.z
      );
      const nextCam = nextTarget.clone().add(currentOffset);
      startSmoothCameraMove(nextCam, nextTarget, 620);
    };

    const dummy = new THREE.Object3D();
    const tmpPt = new THREE.Vector3();

    const syncRouteVisuals = (
      curve: THREE.CatmullRomCurve3 | null,
      progress: number,
      visible: boolean
    ) => {
      routeOverlayGroup.visible = visible && Boolean(curve);
      if (!visible || !curve) {
        requestRender();
        return;
      }

      const clampedP = THREE.MathUtils.clamp(progress, 0, 1);
      curve.getPointAt(clampedP, tmpPt);
      userMarkerGroup.position.copy(tmpPt);

      curve.getPointAt(1, tmpPt);
      destPin.position.set(tmpPt.x, tmpPt.y + 0.015, tmpPt.z);

      const totalLen = Math.max(curve.getLength(), 1.0);
      const dotCount = Math.min(MAX_ROUTE_DOTS, Math.max(12, Math.floor(totalLen / 0.34)));
      let activeInstances = 0;

      for (let i = 1; i <= dotCount; i++) {
        const u = i / (dotCount + 1);
        if (u <= clampedP + 0.015) continue; // consume traversed blue dots in real time!
        curve.getPointAt(u, tmpPt);
        dummy.position.set(tmpPt.x, tmpPt.y + 0.03, tmpPt.z);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        routeDotsMesh.setMatrixAt(activeInstances++, dummy.matrix);
      }

      routeDotsMesh.count = activeInstances;
      routeDotsMesh.instanceMatrix.needsUpdate = true;
      requestRender();
    };

    // Set initial centered 3-level front facade framing immediately
    setLevelVisibility('exterior');
    const initAspect = Math.max(container.clientWidth, 1) / Math.max(container.clientHeight, 1);
    const initScale = initAspect < 0.72 ? 1.46 : initAspect < 1.0 ? 1.2 : 1.0;
    controls.target.set(0, 3.85, 0);
    camera.position.set(1.6 * initScale, 4.45, 19.4 * initScale);
    controls.update();

    sceneHandleRef.current = {
      engine,
      requestRender,
      setLevelVisibility,
      frameThreeStoryFacade,
      frameAerialOverview,
      panAerialNoZoom,
      syncRouteVisuals,
    };

    const onResize = () => {
      if (disposed) return;
      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onUserControlStart);
      controls.removeEventListener('change', requestRender);
      engine.dispose();
      controls.dispose();
      envRT.dispose();
      dotGeo.dispose();
      dotMat.dispose();
      p1Mats.dispose();
      p1Tex.dispose();
      p2Build.dispose();
      p3Build.dispose();
      renderer.dispose();
      sceneHandleRef.current = null;
    };
  }, []);

  // Sync mode transitions between Ready (front facade) and Walking (starting at main front entrance door!)
  useEffect(() => {
    const handle = sceneHandleRef.current;
    if (!handle) return;

    if (!isWalking) {
      stepNav.resetProgress();
      handle.syncRouteVisuals(null, 0, false);
      handle.frameThreeStoryFacade();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isWalking]);

  // Update 3D blue route dots & live elevation cutaway as user walks from the front door
  useEffect(() => {
    const handle = sceneHandleRef.current;
    if (!handle) return;
    if (!isWalking) {
      handle.syncRouteVisuals(null, 0, false);
      return;
    }

    handle.syncRouteVisuals(activeCurve, stepNav.progress, true);

    // When actively walking forward from the front door (progress > 0), auto-reveal the floor the walker is currently on
    if (stepNav.progress > 0.01) {
      const walkerPt = activeCurve.getPointAt(THREE.MathUtils.clamp(stepNav.progress, 0, 1));
      if (walkerPt.y < 2.25) {
        handle.setLevelVisibility('piso-1');
      } else if (walkerPt.y < 5.05) {
        handle.setLevelVisibility('piso-2');
      } else {
        handle.setLevelVisibility('terraza');
      }
    }
  }, [isWalking, activeCurve, stepNav.progress]);

  const handleStartExplore = useCallback(() => {
    const firstZone = HOUSE_ZONES[0]; // Sala — Piso 1, route starting right at Main Front Door!
    setActiveLevel('piso-1');
    setActiveZoneId(firstZone.id);
    stepNav.resetProgress();
    onStartWalking();

    const handle = sceneHandleRef.current;
    if (handle) {
      handle.setLevelVisibility('piso-1');
      handle.frameAerialOverview(0);
    }
  }, [onStartWalking, stepNav]);

  const handleExitExplore = useCallback(() => {
    stepNav.resetProgress();
    sceneHandleRef.current?.syncRouteVisuals(null, 0, false);
    sceneHandleRef.current?.frameThreeStoryFacade();
    onExitWalking();
  }, [onExitWalking, stepNav]);

  const handleSelectLevel = useCallback(
    (level: HouseLevelFilter) => {
      setActiveLevel(level);
      const handle = sceneHandleRef.current;
      if (!handle) return;

      handle.setLevelVisibility(level);
      if (level === 'exterior') {
        handle.panAerialNoZoom([0.35, 3.0, 0.2]);
        return;
      }

      const firstInLevel = HOUSE_ZONES.find((z) => z.level === level);
      if (firstInLevel) {
        setActiveZoneId(firstInLevel.id);
        stepNav.resetProgress();
        // Pan centered over the level WITHOUT automatic zoom!
        const levelY = level === 'piso-1' ? 0 : level === 'piso-2' ? 2.7 : 5.54;
        handle.panAerialNoZoom([0.35, levelY, 0.2]);
      }
    },
    [stepNav]
  );

  const handleSelectZone = useCallback(
    (zone: HouseZoneTarget) => {
      setActiveLevel(zone.level);
      setActiveZoneId(zone.id);
      stepNav.resetProgress();

      const handle = sceneHandleRef.current;
      if (handle) {
        handle.setLevelVisibility(zone.level);
        // Pan smoothly over the selected room WITHOUT automatic zoom!
        handle.panAerialNoZoom(zone.position);
      }
    },
    [stepNav]
  );

  const isSensorWalking =
    stepNav.sensorStatus === 'calibrating' || stepNav.sensorStatus === 'live';
  const remainingSteps = Math.max(
    0,
    Math.ceil(((1 - stepNav.progress) * routeDistanceMeters) / STEP_LENGTH_METERS)
  );

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#EBEEF2] select-none touch-none">
      <div
        ref={mountRef}
        onPointerDown={() => setHasInteracted(true)}
        className="h-full w-full cursor-grab active:cursor-grabbing touch-none"
        aria-label={`Visor 3D interactivo de ${propertyTitle}`}
      />

      {!isWalking && (
        <>
          {!hasInteracted && (
            <div className="pointer-events-none absolute inset-x-0 bottom-[74px] flex justify-center">
              <span className="rounded-lg border border-[#E5E5EA] bg-[#FFFFFF] px-3 py-1 text-[11px] font-medium tracking-tight text-[#6E6E73]">
                Arrastra para rotar 360° · Pellizca para zoom
              </span>
            </div>
          )}

          <div className="pointer-events-none absolute inset-x-0 bottom-4 z-10 flex items-center justify-center px-4">
            <button
              type="button"
              onClick={handleStartExplore}
              className="pointer-events-auto inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[var(--color-accent)] px-5 text-sm font-semibold text-[#FFFFFF] transition-opacity hover:opacity-90 active:scale-[0.98]"
            >
              <Compass className="h-4 w-4 stroke-[2.2]" />
              <span>Comenzar recorrido</span>
            </button>

            <button
              type="button"
              onClick={() => sceneHandleRef.current?.frameThreeStoryFacade()}
              title="Centrar fachada"
              aria-label="Centrar fachada"
              className="pointer-events-auto absolute right-4 flex h-[44px] w-[44px] items-center justify-center rounded-xl border border-[#E5E5EA] bg-[#FFFFFF] text-[#111111] transition-colors hover:bg-[#F5F5F7] active:scale-95"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </>
      )}

      {isWalking && (
        <>
          <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-2 px-3 pt-safe sm:px-4">
            <button
              type="button"
              onClick={handleExitExplore}
              className="pointer-events-auto inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#E5E5EA] bg-[#FFFFFF] px-3.5 text-xs font-semibold text-[#111111] whitespace-nowrap shrink-0 transition-colors hover:bg-[#F5F5F7] active:scale-[0.98]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Salir</span>
            </button>

            {/* Walking Mode Bar — Always starts at Main Front Entrance Door (`Puerta principal`) */}
            <div className="pointer-events-auto hidden items-center gap-2 rounded-xl border border-[#E5E5EA] bg-[#FFFFFF] px-3 py-1.5 sm:inline-flex">
              <span className="text-[11px] font-medium text-[#6E6E73]">
                {stepNav.progress >= 0.98
                  ? `En ${activeZone.label}`
                  : `Puerta principal → ${activeZone.label} (${remainingSteps} pasos)`}
              </span>
              <button
                type="button"
                onClick={() => {
                  if (isSensorWalking) {
                    stepNav.pauseWalk();
                  } else {
                    void stepNav.startWalk();
                  }
                }}
                className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#E5E5EA] bg-[#F5F5F7] px-2.5 text-[11px] font-semibold text-[#111111] hover:bg-[#E5E5EA]/70"
              >
                {isSensorWalking ? (
                  <>
                    <Pause className="h-3 w-3" />
                    <span>Pausar</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3 w-3" />
                    <span>Caminar</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={stepNav.advanceOneStep}
                title="Avanzar un paso desde la puerta principal"
                className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#1A73E8] px-2.5 text-[11px] font-semibold text-[#FFFFFF] hover:opacity-90 active:scale-95"
              >
                <Footprints className="h-3 w-3" />
                <span>+1 paso</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenBooking}
              className="pointer-events-auto inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[var(--color-accent)] px-4 text-xs font-semibold text-[#FFFFFF] whitespace-nowrap shrink-0 transition-opacity hover:opacity-90 active:scale-[0.98]"
            >
              <MessageCircle className="h-3.5 w-3.5 stroke-[2.2]" />
              <span>{isSold ? 'Consultar similares' : 'Agendar cita'}</span>
            </button>
          </header>

          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 border-t border-[#E5E5EA] bg-[#FFFFFF] px-3 pt-2 pb-safe">
            <div className="pointer-events-auto mx-auto flex w-full max-w-2xl flex-col gap-2">
              {/* Top Row: Floor Level Switcher + Mobile Step Button */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1 overflow-x-auto">
                  {LEVEL_TABS.map((tab) => {
                    const active = activeLevel === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => handleSelectLevel(tab.id)}
                        className={`h-8 rounded-lg px-3 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                          active
                            ? 'bg-[#111111] text-[#FFFFFF]'
                            : 'border border-[#E5E5EA] bg-[#FFFFFF] text-[#6E6E73] hover:text-[#111111]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5 sm:hidden">
                  <span className="text-[11px] font-mono text-[#6E6E73]">
                    {remainingSteps}p
                  </span>
                  <button
                    type="button"
                    onClick={stepNav.advanceOneStep}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#1A73E8] px-2.5 text-[11px] font-semibold text-[#FFFFFF] active:scale-95"
                  >
                    <Footprints className="h-3 w-3" />
                    <span>Paso</span>
                  </button>
                </div>
              </div>

              {/* Bottom Row: Room Selector (Aerial Pan WITHOUT Auto-Zoom) */}
              {activeLevel !== 'exterior' && (
                <div className="flex w-full items-center justify-start gap-1.5 overflow-x-auto pb-0.5 sm:justify-center">
                  {levelZones.map((zone) => {
                    const isActive = activeZoneId === zone.id;
                    return (
                      <button
                        key={zone.id}
                        type="button"
                        onClick={() => handleSelectZone(zone)}
                        className={`min-h-[38px] rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                          isActive
                            ? 'bg-[var(--color-accent)] text-[#FFFFFF]'
                            : 'border border-[#E5E5EA] bg-[#F5F5F7] text-[#111111] hover:bg-[#E5E5EA]/60'
                        }`}
                      >
                        {zone.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
