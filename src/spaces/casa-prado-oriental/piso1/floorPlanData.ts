/**
 * Strict geometric reference derived from Lopez Capture (`piso-1.json`)
 * Scale: 1 Three.js unit = 1 real meter
 * Porcelain reference tile module observed in captures: 0.72 m × 0.72 m
 * Ceiling height: 2.70 m (dropped gypsum tray soffit: 2.52 m)
 *
 * Coordinate convention:
 *   X: West (-)  <->  East (+)
 *   Z: North (-) <->  South (+)
 *   Y: Floor (0) <->  Ceiling (+2.70 m)
 */

export const FLOOR_META = {
  propertyName: 'Casa alexander',
  floorId: 'floor-1',
  floorLabel: 'Piso 1 - Planta Baja',
  spaceType: 'casa',
  widthM: 12.24,
  lengthM: 11.52,
  perimeterM: 92.16,
  areaSqM: 64.28,
  ceilingHeightM: 2.7,
  soffitHeightM: 2.52,
  tileModuleM: 0.72,
  wallThickM: 0.14,
  extWallThickM: 0.18,
  baseboardH: 0.095,
  floorPlanImage: '/assets/aistudio/piso-1-plano-2d_034df3ff.png',
} as const;

export const H = FLOOR_META.ceilingHeightM; // 2.70 m
export const SOFFIT_H = FLOOR_META.soffitHeightM; // 2.52 m
export const TILE = FLOOR_META.tileModuleM; // 0.72 m

/**
 * Exact non-overlapping room rectangles (1 unit = 1 m).
 * Total envelope fits cleanly inside 12.24 m × 11.52 m.
 * Sightlines match all 23 photos & walkthrough video 1:1.
 */
export const ROOMS = {
  // Entry vestibule + Sala (living room) + Staircase bay
  sala: {
    id: 'dest-1',
    name: 'Sala',
    x0: 0.24,
    x1: 6.0,
    z0: -0.72,
    z1: 4.32,
  },
  // Entry doorway centerline on South wall of Sala
  entry: {
    id: 'entry',
    name: 'Entrada principal',
    doorX0: 0.48,
    doorX1: 1.56,
    doorZ: 4.32,
    pos: [1.02, 1.55, 3.82] as [number, number, number],
  },
  // Under-stairs closet in SE corner of Entry
  closet: {
    x0: 2.4,
    x1: 4.32,
    z0: 2.76,
    z1: 4.32,
  },
  // Gray marble-tiled staircase rising South along East wall
  staircase: {
    x0: 4.32,
    x1: 6.0,
    z0: 1.56,
    z1: 4.32,
  },
  // Comedor (dining room) directly North of Sala through wide cased archway
  comedor: {
    id: 'dest-3',
    name: 'Comedor',
    x0: -1.26,
    x1: 3.06,
    z0: -5.04,
    z1: -0.72,
  },
  // Cocina (U-shaped kitchen) open to West of Comedor
  cocina: {
    id: 'dest-2',
    name: 'Cocina',
    x0: -5.22,
    x1: -1.26,
    z0: -5.04,
    z1: -0.72,
  },
  // Salón de lavado (3 connected areas behind Kitchen South wall)
  lavadoMain: {
    id: 'dest-4',
    name: 'Salón de lavado',
    x0: -5.22,
    x1: -3.24,
    z0: -0.72,
    z1: 1.8,
  },
  lavadoLightwell: {
    x0: -6.12,
    x1: -5.22,
    z0: -0.72,
    z1: 1.8,
  },
  lavadoDryer: {
    x0: -3.24,
    x1: -1.26,
    z0: -0.72,
    z1: 1.8,
  },
  lavadoBath: {
    x0: -1.26,
    x1: 0.24,
    z0: -0.72,
    z1: 1.8,
  },
  // Patio 1 (semi-covered wood-plank terrace + raw concrete planter strip)
  patio: {
    id: 'dest-5',
    name: 'Patio 1',
    x0: 3.06,
    x1: 6.12,
    z0: -5.04,
    z1: -0.72,
    deckX1: 5.1, // transition to concrete planter bed
  },
} as const;

export interface CameraPreset {
  id: string;
  label: string;
  lopezTag?: string;
  position: [number, number, number];
  target: [number, number, number];
  fov?: number;
  forceRoofMode?: 'cutaway' | 'full' | 'exploded';
}

export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'overview',
    label: 'General',
    position: [10.4, 9.6, 10.6],
    target: [0.3, 0.7, -0.4],
    fov: 38,
    forceRoofMode: 'cutaway',
  },
  {
    id: 'plan',
    label: 'Planta',
    position: [0.0, 16.5, 0.01],
    target: [0.0, 0.0, -0.35],
    fov: 40,
    forceRoofMode: 'cutaway',
  },
  {
    id: 'entry',
    label: 'Entrada',
    lopezTag: 'entry',
    position: [1.02, 1.58, 3.85],
    target: [1.85, 1.28, -2.5],
    fov: 62,
  },
  {
    id: 'dest-1',
    label: 'Sala',
    lopezTag: 'dest-1',
    position: [1.15, 1.52, 2.55],
    target: [4.25, 1.15, 0.55],
    fov: 58,
  },
  {
    id: 'dest-2',
    label: 'Cocina',
    lopezTag: 'dest-2',
    position: [-1.42, 1.55, -2.65],
    target: [-4.1, 1.15, -3.55],
    fov: 60,
  },
  {
    id: 'dest-3',
    label: 'Comedor',
    lopezTag: 'dest-3',
    position: [0.35, 1.55, -1.1],
    target: [1.65, 1.12, -3.65],
    fov: 58,
  },
  {
    id: 'dest-4',
    label: 'Lavado',
    lopezTag: 'dest-4',
    position: [-4.35, 1.52, -0.35],
    target: [-3.65, 1.12, 1.65],
    fov: 64,
  },
  {
    id: 'dest-5',
    label: 'Patio 1',
    lopezTag: 'dest-5',
    position: [4.35, 1.52, -1.25],
    target: [4.4, 1.1, -3.65],
    fov: 62,
  },
];

export interface ZoneAnchor {
  id: string;
  label: string;
  tag: string;
  pos: [number, number, number];
}

export const ZONE_ANCHORS: ZoneAnchor[] = [
  { id: 'entry', label: 'Entrada', tag: 'entry', pos: [1.02, 0.05, 3.85] },
  { id: 'dest-1', label: 'Sala', tag: 'dest-1', pos: [3.2, 0.05, 1.25] },
  { id: 'dest-2', label: 'Cocina', tag: 'dest-2', pos: [-3.35, 0.05, -2.9] },
  { id: 'dest-3', label: 'Comedor', tag: 'dest-3', pos: [0.95, 0.05, -2.95] },
  { id: 'dest-4', label: 'Salón de lavado', tag: 'dest-4', pos: [-3.1, 0.05, 0.6] },
  { id: 'dest-5', label: 'Patio 1', tag: 'dest-5', pos: [4.35, 0.05, -2.88] },
];

/**
 * Exact 38 raw vertices exported by Lopez Capture (`piso-1.json`)
 * Centered by (-6.12, -5.76) so it aligns with our 12.24 × 11.52 m bounds
 */
export const RAW_CAPTURE_VERTICES: Array<[number, number]> = [
  [7.2, 0], [8.64, 0], [8.64, 5.76], [7.2, 5.76], [7.2, 5.04], [11.52, 5.04],
  [11.52, 5.76], [8.64, 5.76], [8.64, 5.04], [12.24, 5.04], [12.24, 5.76],
  [11.52, 5.76], [12.24, 5.76], [12.24, 6.48], [10.08, 6.48], [10.08, 4.32],
  [10.8, 4.32], [10.8, 5.04], [7.92, 5.04], [7.92, 3.6], [8.64, 3.6],
  [8.64, 5.76], [6.48, 5.76], [6.48, 4.32], [7.2, 4.32], [7.2, 7.92],
  [5.04, 7.92], [5.04, 7.2], [7.2, 7.2], [7.2, 10.08], [0, 10.08],
  [0, 5.76], [2.88, 5.76], [2.88, 11.52], [1.44, 11.52], [1.44, 9.36],
  [4.32, 9.36], [4.32, 0],
];

export interface ReferencePhoto {
  zone: string;
  label: string;
  src: string;
}

export const REFERENCE_PHOTOS: ReferencePhoto[] = [
  { zone: 'Sala', label: 'Vista superior', src: '/assets/aistudio/piso-1-01_SALA_TOP_01_DESDE_ARRIBA_5b082b73.jpg' },
  { zone: 'Sala', label: 'Esquina A', src: '/assets/aistudio/piso-1-02_SALA_INT_01_ESQUINA_A_086d2260.jpg' },
  { zone: 'Sala', label: 'Esquina B', src: '/assets/aistudio/piso-1-03_SALA_INT_02_ESQUINA_B_a806c9a2.jpg' },
  { zone: 'Sala', label: 'Esquina C', src: '/assets/aistudio/piso-1-04_SALA_INT_03_ESQUINA_C_96b2e0e2.jpg' },
  { zone: 'Sala', label: 'Esquina D', src: '/assets/aistudio/piso-1-05_SALA_INT_04_ESQUINA_D_140b9b88.jpg' },
  { zone: 'Cocina', label: 'Vista superior', src: '/assets/aistudio/piso-1-06_COCINA_TOP_01_DESDE_ARRIBA_0132dd19.jpg' },
  { zone: 'Cocina', label: 'Esquina A', src: '/assets/aistudio/piso-1-07_COCINA_INT_01_ESQUINA_A_d11d66b5.jpg' },
  { zone: 'Cocina', label: 'Esquina B', src: '/assets/aistudio/piso-1-08_COCINA_INT_02_ESQUINA_B_11e4b0c2.jpg' },
  { zone: 'Cocina', label: 'Esquina C', src: '/assets/aistudio/piso-1-09_COCINA_INT_03_ESQUINA_C_18abb8bd.jpg' },
  { zone: 'Cocina', label: 'Esquina D', src: '/assets/aistudio/piso-1-10_COCINA_INT_04_ESQUINA_D_c98950dd.jpg' },
  { zone: 'Comedor', label: 'Vista superior', src: '/assets/aistudio/piso-1-11_COMEDOR_TOP_01_DESDE_ARRIBA_28f62670.jpg' },
  { zone: 'Comedor', label: 'Esquina A', src: '/assets/aistudio/piso-1-12_COMEDOR_INT_01_ESQUINA_A_f68243ef.jpg' },
  { zone: 'Comedor', label: 'Esquina B', src: '/assets/aistudio/piso-1-13_COMEDOR_INT_02_ESQUINA_B_8950ef40.jpg' },
  { zone: 'Comedor', label: 'Esquina C', src: '/assets/aistudio/piso-1-14_COMEDOR_INT_03_ESQUINA_C_ad9cebf8.jpg' },
  { zone: 'Comedor', label: 'Esquina D', src: '/assets/aistudio/piso-1-15_COMEDOR_INT_04_ESQUINA_D_5e501b85.jpg' },
  { zone: 'Salón de lavado', label: 'Vista superior', src: '/assets/aistudio/piso-1-16_SALON_DE_LAVADO_TOP_01_DESDE_ARRIBA_699e6b3b.jpg' },
  { zone: 'Salón de lavado', label: 'Esquina A', src: '/assets/aistudio/piso-1-17_SALON_DE_LAVADO_INT_01_ESQUINA_A_4b9b0b0b.jpg' },
  { zone: 'Salón de lavado', label: 'Esquina B', src: '/assets/aistudio/piso-1-18_SALON_DE_LAVADO_INT_02_ESQUINA_B_83adb562.jpg' },
  { zone: 'Salón de lavado', label: 'Esquina C', src: '/assets/aistudio/piso-1-19_SALON_DE_LAVADO_INT_03_ESQUINA_C_f20e9128.jpg' },
  { zone: 'Salón de lavado', label: 'Esquina D', src: '/assets/aistudio/piso-1-20_SALON_DE_LAVADO_INT_04_ESQUINA_D_9068bc92.jpg' },
  { zone: 'Patio 1', label: 'Vista superior', src: '/assets/aistudio/piso-1-21_PATIO_1_TOP_01_DESDE_ARRIBA_e163bf4f.jpg' },
  { zone: 'Patio 1', label: 'Esquina A', src: '/assets/aistudio/piso-1-22_PATIO_1_INT_01_ESQUINA_A_d954ce0f.jpg' },
  { zone: 'Patio 1', label: 'Esquina B', src: '/assets/aistudio/piso-1-23_PATIO_1_INT_02_ESQUINA_B_280a4903.jpg' },
];
