export type FloorLevelId = 'nivel1' | 'nivel2' | 'terraza';
export type HouseViewMode = 'fachada' | FloorLevelId;

export interface SpaceBounds3D {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
}

export interface SpaceDimensionItem {
  id: string;
  level: FloorLevelId;
  name: string;
  /** Uncentered house world position [x, y, z] where label floats */
  position: [number, number, number];
  /** Real width x length string, e.g. '5.76 × 5.04 m' */
  dimensions: string;
  /** Area string in square meters, e.g. '24.5 m²' */
  area: string;
  /** Exact 3D architectural slice bounds in uncentered house coordinates */
  bounds: SpaceBounds3D;
}

export const FLOOR_DIMENSIONS: SpaceDimensionItem[] = [
  // Nivel 1 — Planta Baja
  {
    id: 'marq',
    level: 'nivel1',
    name: 'Marquesina Doble',
    position: [-2.48, 1.35, 3.55],
    dimensions: '5.45 × 3.68 m',
    area: '20.1 m²',
    bounds: { x0: -5.6, x1: 0.36, y0: -0.18, y1: 2.68, z0: 1.7, z1: 5.58 },
  },
  {
    id: 'sala',
    level: 'nivel1',
    name: 'Sala Principal',
    position: [3.15, 1.45, 1.25],
    dimensions: '5.76 × 5.04 m',
    area: '24.5 m²',
    bounds: { x0: 0.14, x1: 6.14, y0: -0.18, y1: 2.68, z0: -0.82, z1: 5.55 },
  },
  {
    id: 'comedor',
    level: 'nivel1',
    name: 'Comedor',
    position: [0.95, 1.45, -2.88],
    dimensions: '4.32 × 4.32 m',
    area: '18.7 m²',
    bounds: { x0: -1.32, x1: 3.18, y0: -0.18, y1: 2.68, z0: -5.16, z1: -0.62 },
  },
  {
    id: 'cocina',
    level: 'nivel1',
    name: 'Cocina Modular',
    position: [-3.24, 1.45, -2.88],
    dimensions: '3.96 × 4.32 m',
    area: '17.1 m²',
    bounds: { x0: -5.34, x1: -1.18, y0: -0.18, y1: 2.68, z0: -5.16, z1: -0.62 },
  },
  {
    id: 'lavado',
    level: 'nivel1',
    name: 'Lavado y Servicio',
    position: [-2.65, 1.45, 0.54],
    dimensions: '5.46 × 2.52 m',
    area: '13.8 m²',
    bounds: { x0: -6.2, x1: 0.34, y0: -0.18, y1: 2.68, z0: -0.82, z1: 1.92 },
  },
  {
    id: 'patio',
    level: 'nivel1',
    name: 'Patio',
    position: [4.55, 1.35, -2.88],
    dimensions: '3.06 × 4.32 m',
    area: '13.2 m²',
    bounds: { x0: 2.96, x1: 6.22, y0: -0.18, y1: 2.5, z0: -5.16, z1: -0.62 },
  },

  // Nivel 2 — Segundo Piso
  {
    id: 'hab-prin',
    level: 'nivel2',
    name: 'Hab. Principal',
    position: [-0.45, 4.15, 2.35],
    dimensions: '4.14 × 4.76 m',
    area: '19.7 m²',
    bounds: { x0: -2.62, x1: 1.74, y0: 2.52, y1: 5.38, z0: -0.18, z1: 4.8 },
  },
  {
    id: 'balcon',
    level: 'nivel2',
    name: 'Balcón Frontal',
    position: [-1.8, 3.85, 5.1],
    dimensions: '6.80 × 0.86 m',
    area: '5.8 m²',
    bounds: { x0: -5.32, x1: 1.68, y0: 2.5, y1: 5.38, z0: 4.56, z1: 5.62 },
  },
  {
    id: 'wic',
    level: 'nivel2',
    name: 'Walk-in Closet',
    position: [0.84, 4.15, -0.9],
    dimensions: '1.60 × 1.66 m',
    area: '2.7 m²',
    bounds: { x0: -0.06, x1: 1.74, y0: 2.52, y1: 5.38, z0: -1.84, z1: 0.02 },
  },
  {
    id: 'bano-prin',
    level: 'nivel2',
    name: 'Baño Principal',
    position: [-1.25, 4.15, -0.9],
    dimensions: '2.54 × 1.66 m',
    area: '4.2 m²',
    bounds: { x0: -2.62, x1: 0.14, y0: 2.52, y1: 5.38, z0: -1.84, z1: 0.02 },
  },
  {
    id: 'estudio',
    level: 'nivel2',
    name: 'Estudio',
    position: [2.72, 4.15, 3.05],
    dimensions: '2.16 × 3.00 m',
    area: '6.5 m²',
    bounds: { x0: 1.54, x1: 3.9, y0: 2.52, y1: 5.38, z0: 1.58, z1: 4.8 },
  },
  {
    id: 'sala-fam',
    level: 'nivel2',
    name: 'Sala Familiar',
    position: [3.85, 4.15, -0.55],
    dimensions: '4.36 × 4.40 m',
    area: '19.2 m²',
    bounds: { x0: 1.54, x1: 6.12, y0: 2.52, y1: 5.38, z0: -2.82, z1: 1.78 },
  },
  {
    id: 'bano-sec',
    level: 'nivel2',
    name: 'Baño Común',
    position: [-1.5, 4.15, -2.44],
    dimensions: '1.98 × 1.40 m',
    area: '2.8 m²',
    bounds: { x0: -2.62, x1: -0.42, y0: 2.52, y1: 5.38, z0: -3.24, z1: -1.64 },
  },
  {
    id: 'hab-2',
    level: 'nivel2',
    name: 'Habitación 2',
    position: [-0.7, 4.15, -4.55],
    dimensions: '3.38 × 2.88 m',
    area: '9.7 m²',
    bounds: { x0: -2.62, x1: 0.98, y0: 2.52, y1: 5.38, z0: -6.14, z1: -2.62 },
  },
  {
    id: 'hab-3',
    level: 'nivel2',
    name: 'Habitación 3',
    position: [2.65, 4.15, -4.4],
    dimensions: '3.70 × 3.30 m',
    area: '12.2 m²',
    bounds: { x0: 0.78, x1: 4.68, y0: 2.52, y1: 5.38, z0: -6.14, z1: -2.62 },
  },

  // Nivel 3 — Terraza / Azotea
  {
    id: 'perg',
    level: 'terraza',
    name: 'Terraza con Pérgola',
    position: [-1.85, 6.75, 1.85],
    dimensions: '6.58 × 5.36 m',
    area: '35.3 m²',
    bounds: { x0: -5.24, x1: 1.65, y0: 5.4, y1: 8.1, z0: -0.95, z1: 5.05 },
  },
  {
    id: 'azotea',
    level: 'terraza',
    name: 'Terraza Social',
    position: [0.4, 6.55, -3.35],
    dimensions: '11.00 × 5.10 m',
    area: '56.1 m²',
    bounds: { x0: -5.24, x1: 6.12, y0: 5.4, y1: 6.75, z0: -6.04, z1: -0.75 },
  },
  {
    id: 'techada',
    level: 'terraza',
    name: 'Área Techada',
    position: [3.75, 6.75, 0.25],
    dimensions: '4.42 × 2.10 m',
    area: '9.3 m²',
    bounds: { x0: 1.32, x1: 6.14, y0: 5.4, y1: 8.15, z0: -0.98, z1: 4.82 },
  },
];

export function getDimensionsForLevel(level: FloorLevelId): SpaceDimensionItem[] {
  return FLOOR_DIMENSIONS.filter((item) => item.level === level);
}

export function getSpaceById(id: string | null): SpaceDimensionItem | null {
  if (!id) return null;
  return FLOOR_DIMENSIONS.find((item) => item.id === id) ?? null;
}

export function findSpaceAtPoint(
  hx: number,
  hy: number,
  hz: number,
  activeView: HouseViewMode
): SpaceDimensionItem | null {
  const candidates =
    activeView === 'fachada'
      ? FLOOR_DIMENSIONS
      : FLOOR_DIMENSIONS.filter((item) => item.level === activeView);

  const matches = candidates.filter((item) => {
    const b = item.bounds;
    const yPad = activeView === 'fachada' ? 0.15 : 0.45;
    return (
      hx >= b.x0 &&
      hx <= b.x1 &&
      hz >= b.z0 &&
      hz <= b.z1 &&
      hy >= b.y0 - yPad &&
      hy <= b.y1 + yPad
    );
  });

  if (matches.length === 0) return null;
  if (matches.length === 1) return matches[0];

  // Disambiguate shared wall seams by closest room center
  let best = matches[0];
  let bestDistSq = Infinity;
  for (const m of matches) {
    const dx = hx - m.position[0];
    const dy = hy - m.position[1];
    const dz = hz - m.position[2];
    const dSq = dx * dx + dy * dy + dz * dz;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      best = m;
    }
  }
  return best;
}
