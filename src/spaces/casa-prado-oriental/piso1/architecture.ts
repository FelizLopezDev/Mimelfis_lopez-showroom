import * as THREE from 'three';
import {
  FLOOR_META,
  H,
  RAW_CAPTURE_VERTICES,
  ROOMS,
  SOFFIT_H,
  TILE,
} from './floorPlanData';
import type { MaterialLibrary } from './materials';

interface Opening {
  /** Start distance from segment start (m) */
  start: number;
  /** End distance from segment start (m) */
  end: number;
  /** Sill height (0 for doors/archways) */
  y0: number;
  /** Header height */
  y1: number;
  /** If true, camera cannot pass through this opening (e.g. windows, closed doors) */
  solid?: boolean;
}

export interface WallCollider {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

interface WallOptions {
  thickness?: number;
  height?: number;
  matPos?: THREE.Material; // Normal side (+perp)
  matNeg?: THREE.Material; // Opposite side (-perp)
  matEdge?: THREE.Material;
  baseboardPos?: boolean;
  baseboardNeg?: boolean;
  openings?: Opening[];
  castShadow?: boolean;
  colliders?: WallCollider[];
}

function makeBoxMesh(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  castShadow = true,
  receiveShadow = true
) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  return mesh;
}

/**
 * Tile-calibrated UV helper so 1 texture repeat = `tileSpanM` real meters
 * (Our porcelain texture contains 2×2 tiles, so 1 repeat = 2 × 0.72 m = 1.44 m)
 */
function makeTiledFloorMesh(
  w: number,
  d: number,
  mat: THREE.Material,
  cx: number,
  y: number,
  cz: number,
  repeatSpanX: number,
  repeatSpanZ: number,
  receiveShadow = true
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(w, d);
  geo.rotateX(-Math.PI / 2);
  const uvs = geo.attributes.uv;
  for (let i = 0; i < uvs.count; i++) {
    const u = uvs.getX(i);
    const v = uvs.getY(i);
    uvs.setXY(i, u * (w / repeatSpanX), v * (d / repeatSpanZ));
  }
  uvs.needsUpdate = true;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(cx, y, cz);
  mesh.receiveShadow = receiveShadow;
  mesh.castShadow = false;
  return mesh;
}

/** Builds an orthogonal wall segment with precise openings, two-sided face materials, baseboards & section cap */
function buildWallSegment(
  parent: THREE.Group,
  mats: MaterialLibrary,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  opts: WallOptions = {}
) {
  const thick = opts.thickness ?? FLOOR_META.wallThickM;
  const height = opts.height ?? H;
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  if (len < 0.001) return;

  const isX = Math.abs(dx) >= Math.abs(dz);
  const angle = Math.atan2(dz, dx);
  const grp = new THREE.Group();
  grp.position.set(x1, 0, z1);
  grp.rotation.y = -angle;

  const matPos = opts.matPos ?? mats.wallWhite; // local +Z face
  const matNeg = opts.matNeg ?? mats.wallWhite; // local -Z face
  const matEdge = opts.matEdge ?? mats.wallWhite;
  const castShadow = opts.castShadow ?? true;

  const ops = [...(opts.openings ?? [])].sort((a, b) => a.start - b.start);
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);

  const pushCollider = (s0: number, s1: number, y0: number, y1: number) => {
    if (!opts.colliders) return;
    if (s1 - s0 < 0.005 || y1 - y0 < 0.005) return;
    // Transform local segment [s0..s1] × [-thick/2..+thick/2] into world AABB
    const halfT = thick / 2;
    const p1x = x1 + s0 * cosA - halfT * sinA;
    const p1z = z1 + s0 * sinA + halfT * cosA;
    const p2x = x1 + s0 * cosA + halfT * sinA;
    const p2z = z1 + s0 * sinA - halfT * cosA;
    const p3x = x1 + s1 * cosA - halfT * sinA;
    const p3z = z1 + s1 * sinA + halfT * cosA;
    const p4x = x1 + s1 * cosA + halfT * sinA;
    const p4z = z1 + s1 * sinA - halfT * cosA;
    opts.colliders.push({
      minX: Math.min(p1x, p2x, p3x, p4x),
      maxX: Math.max(p1x, p2x, p3x, p4x),
      minY: y0,
      maxY: y1,
      minZ: Math.min(p1z, p2z, p3z, p4z),
      maxZ: Math.max(p1z, p2z, p3z, p4z),
    });
  };

  const addSolidBlock = (s0: number, s1: number, y0: number, y1: number) => {
    const bw = s1 - s0;
    const bh = y1 - y0;
    if (bw < 0.005 || bh < 0.005) return;
    const cx = (s0 + s1) / 2;
    const cy = (y0 + y1) / 2;
    pushCollider(s0, s1, y0, y1);

    // 6-face material array: [+x, -x, +y, -y, +z, -z]
    const faceMats = [
      matEdge,
      matEdge,
      y1 >= height - 0.01 ? mats.wallCutCap : matEdge,
      matEdge,
      matPos,
      matNeg,
    ];
    const geo = new THREE.BoxGeometry(bw, bh, thick);
    const mesh = new THREE.Mesh(geo, faceMats);
    mesh.position.set(cx, cy, 0);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    grp.add(mesh);

    // Baseboard / zócalo along bottom edges (skip inside openings)
    if (y0 < 0.01) {
      const bbH = FLOOR_META.baseboardH;
      const bbD = 0.014;
      if (opts.baseboardPos) {
        const bb = makeBoxMesh(bw, bbH, bbD, mats.baseboard, cx, bbH / 2, thick / 2 + bbD / 2, false, true);
        grp.add(bb);
      }
      if (opts.baseboardNeg) {
        const bb = makeBoxMesh(bw, bbH, bbD, mats.baseboard, cx, bbH / 2, -(thick / 2 + bbD / 2), false, true);
        grp.add(bb);
      }
    }
  };

  let cursor = 0;
  for (const op of ops) {
    const s0 = Math.max(cursor, op.start);
    const s1 = Math.min(len, op.end);
    if (s0 > cursor) addSolidBlock(cursor, s0, 0, height);
    if (op.y0 > 0) addSolidBlock(s0, s1, 0, op.y0);
    if (op.y1 < height) addSolidBlock(s0, s1, op.y1, height);
    if (op.solid) pushCollider(s0, s1, op.y0, op.y1);
    cursor = s1;
  }
  if (cursor < len) addSolidBlock(cursor, len, 0, height);

  // Store axis info unused lint guard
  void isX;
  parent.add(grp);
}

/** Black-framed sliding aluminum window with glass panes and exterior horizontal silver security louvers */
function buildBarredWindow(
  mats: MaterialLibrary,
  width: number,
  height: number,
  depth = 0.16,
  grilleBars = 7,
  grilleOutSide: 1 | -1 = 1
): THREE.Group {
  const g = new THREE.Group();
  const ft = 0.055; // outer frame thickness

  // Outer perimeter black aluminum frame
  g.add(makeBoxMesh(width, ft, depth, mats.metalBlackFrame, 0, height / 2 - ft / 2, 0));
  g.add(makeBoxMesh(width, ft, depth, mats.metalBlackFrame, 0, -height / 2 + ft / 2, 0));
  g.add(makeBoxMesh(ft, height - ft * 2, depth, mats.metalBlackFrame, -width / 2 + ft / 2, 0, 0));
  g.add(makeBoxMesh(ft, height - ft * 2, depth, mats.metalBlackFrame, width / 2 - ft / 2, 0, 0));

  // Sliding center vertical mullions (3-panel look matching real house)
  const innerW = width - ft * 2;
  const innerH = height - ft * 2;
  g.add(makeBoxMesh(0.036, innerH, depth * 0.65, mats.metalBlackFrame, -innerW * 0.17, 0, 0));
  g.add(makeBoxMesh(0.036, innerH, depth * 0.65, mats.metalBlackFrame, innerW * 0.17, 0, 0));

  // Glass panes
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(innerW, innerH), mats.glassWindow);
  glass.position.set(0, 0, 0);
  g.add(glass);

  // Small sliding latch handle
  g.add(makeBoxMesh(0.02, 0.1, 0.03, mats.metalBlackFrame, -innerW * 0.19, -0.05, -grilleOutSide * 0.03));

  // Exterior horizontal silver/light-gray security bars (rejas horizontales)
  const gz = grilleOutSide * (depth / 2 - 0.02);
  for (let i = 1; i <= grilleBars; i++) {
    const by = -innerH / 2 + (i / (grilleBars + 1)) * innerH;
    g.add(makeBoxMesh(innerW, 0.022, 0.018, mats.metalGrilleSilver, 0, by, gz, true, true));
  }
  // Vertical bar stiffeners
  [-innerW * 0.34, innerW * 0.34].forEach((bx) => {
    g.add(makeBoxMesh(0.022, innerH, 0.022, mats.metalGrilleSilver, bx, 0, gz, true, true));
  });

  return g;
}

/** Large black sliding patio glass door with dense horizontal security louvers (Comedor -> Patio 1) */
function buildPatioSlidingDoor(
  mats: MaterialLibrary,
  width: number,
  height: number,
  depth = 0.2
): THREE.Group {
  const g = new THREE.Group();
  const ft = 0.065;

  // Heavy outer frame
  g.add(makeBoxMesh(width, ft, depth, mats.metalBlackFrame, 0, height / 2 - ft / 2, 0));
  g.add(makeBoxMesh(width, 0.04, depth, mats.metalBlackFrame, 0, -height / 2 + 0.02, 0));
  g.add(makeBoxMesh(ft, height, depth, mats.metalBlackFrame, -width / 2 + ft / 2, 0, 0));
  g.add(makeBoxMesh(ft, height, depth, mats.metalBlackFrame, width / 2 - ft / 2, 0, 0));

  const innerW = width - ft * 2;
  const innerH = height - ft - 0.04;
  // 3 sliding track mullions
  [-innerW / 6, innerW / 6].forEach((mx) => {
    g.add(makeBoxMesh(0.055, innerH, depth * 0.72, mats.metalBlackFrame, mx, -0.01, 0));
  });

  // Door glass sheet
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(innerW, innerH), mats.glassWindow);
  glass.position.set(0, -0.01, -0.01);
  g.add(glass);

  // Pull handle (black rectangle loop)
  g.add(makeBoxMesh(0.028, 0.24, 0.045, mats.metalBlackFrame, innerW * 0.21, -0.1, -0.08));

  // Exterior dense horizontal silver-gray security grille slats (casts crisp stripe shadows!)
  const numBars = 14;
  const gz = depth / 2 + 0.015;
  for (let i = 1; i <= numBars; i++) {
    const by = -innerH / 2 + (i / (numBars + 1)) * innerH;
    g.add(makeBoxMesh(innerW, 0.028, 0.016, mats.metalGrilleSilver, 0, by, gz, true, true));
  }
  // Vertical grille frame posts
  [-innerW / 2 + 0.02, -innerW / 6, innerW / 6, innerW / 2 - 0.02].forEach((vx) => {
    g.add(makeBoxMesh(0.032, innerH, 0.026, mats.metalGrilleSilver, vx, -0.01, gz, true, true));
  });

  return g;
}

/** Hinged warm wood door with casing, black lever / pull handle & optional smart digital lock */
function buildWoodDoor(
  mats: MaterialLibrary,
  width: number,
  height: number,
  wallThick: number,
  opts: { swingAngle?: number; hingeSide?: 'left' | 'right'; isFrontDoor?: boolean } = {}
): THREE.Group {
  const g = new THREE.Group();
  const casingW = 0.075;
  const casingD = wallThick + 0.04;

  // Frame casing
  g.add(makeBoxMesh(casingW, height, casingD, mats.woodDoor, -width / 2 - casingW / 2 + 0.01, height / 2, 0));
  g.add(makeBoxMesh(casingW, height, casingD, mats.woodDoor, width / 2 + casingW / 2 - 0.01, height / 2, 0));
  g.add(makeBoxMesh(width + casingW * 2, casingW, casingD, mats.woodDoor, 0, height + casingW / 2 - 0.01, 0));

  // Door leaf pivot at hinge edge
  const hingeSide = opts.hingeSide ?? 'left';
  const pivot = new THREE.Group();
  const hingeX = hingeSide === 'left' ? -width / 2 : width / 2;
  pivot.position.set(hingeX, 0, 0);

  const leafThick = opts.isFrontDoor ? 0.058 : 0.044;
  const leafOffsetX = hingeSide === 'left' ? width / 2 : -width / 2;
  const leaf = makeBoxMesh(width - 0.01, height - 0.01, leafThick, mats.woodDoor, leafOffsetX, height / 2, 0);
  pivot.add(leaf);

  const handleX = hingeSide === 'left' ? width - 0.14 : -width + 0.14;
  if (opts.isFrontDoor) {
    // Tall black vertical pull bar (both sides) + smart keypad lock
    pivot.add(makeBoxMesh(0.026, 0.78, 0.026, mats.metalBlackFrame, handleX, 1.15, -0.075));
    pivot.add(makeBoxMesh(0.026, 0.78, 0.026, mats.metalBlackFrame, handleX, 1.15, 0.075));
    pivot.add(makeBoxMesh(0.024, 0.024, 0.06, mats.metalBlackFrame, handleX, 1.46, -0.045));
    pivot.add(makeBoxMesh(0.024, 0.024, 0.06, mats.metalBlackFrame, handleX, 0.84, -0.045));
    pivot.add(makeBoxMesh(0.024, 0.024, 0.06, mats.metalBlackFrame, handleX, 1.46, 0.045));
    pivot.add(makeBoxMesh(0.024, 0.024, 0.06, mats.metalBlackFrame, handleX, 0.84, 0.045));
    // Smart digital lock module
    pivot.add(makeBoxMesh(0.075, 0.24, 0.036, mats.applianceBlackGlass, handleX, 1.16, 0.045));
    pivot.add(makeBoxMesh(0.075, 0.26, 0.032, mats.applianceBlackGlass, handleX, 1.16, -0.045));
  } else {
    // Matte black horizontal door lever
    const sign = hingeSide === 'left' ? -1 : 1;
    pivot.add(makeBoxMesh(0.055, 0.055, 0.015, mats.metalBlackFrame, handleX, 0.98, 0.028));
    pivot.add(makeBoxMesh(0.12, 0.022, 0.022, mats.metalBlackFrame, handleX + sign * 0.04, 0.98, 0.05));
    pivot.add(makeBoxMesh(0.055, 0.055, 0.015, mats.metalBlackFrame, handleX, 0.98, -0.028));
    pivot.add(makeBoxMesh(0.12, 0.022, 0.022, mats.metalBlackFrame, handleX + sign * 0.04, 0.98, -0.05));
  }

  // Dark hinges
  [0.32, 1.05, 1.78].forEach((hy) => {
    pivot.add(makeBoxMesh(0.016, 0.09, 0.055, mats.metalBlackFrame, 0, hy, 0));
  });

  pivot.rotation.y = opts.swingAngle ?? 0;
  g.add(pivot);
  return g;
}

/** Subtle recessed wall outlet / light switch */
function addWallSwitch(parent: THREE.Group, mats: MaterialLibrary, x: number, y: number, z: number, rotY = 0, wide = false) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  g.add(makeBoxMesh(wide ? 0.12 : 0.078, wide ? 0.075 : 0.115, 0.014, mats.metalPatioGray, 0, 0, 0, false, false));
  g.add(makeBoxMesh(wide ? 0.08 : 0.04, wide ? 0.04 : 0.07, 0.018, mats.metalBlackFrame, 0, 0, 0.002, false, false));
  parent.add(g);
}

/** Recessed ceiling tray soffit framing a room with LED downlights */
function buildTrayCeiling(
  roofGroup: THREE.Group,
  mats: MaterialLibrary,
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  border = 0.42
) {
  const w = x1 - x0;
  const d = z1 - z0;
  const dropH = H - SOFFIT_H; // 0.18 m
  const cy = SOFFIT_H + dropH / 2;

  // Perimeter dropped gypsum soffits (4 strips around central recess)
  roofGroup.add(makeBoxMesh(w, dropH, border, mats.wallCeiling, (x0 + x1) / 2, cy, z0 + border / 2, true, true));
  roofGroup.add(makeBoxMesh(w, dropH, border, mats.wallCeiling, (x0 + x1) / 2, cy, z1 - border / 2, true, true));
  roofGroup.add(makeBoxMesh(border, dropH, d - border * 2, mats.wallCeiling, x0 + border / 2, cy, (z0 + z1) / 2, true, true));
  roofGroup.add(makeBoxMesh(border, dropH, d - border * 2, mats.wallCeiling, x1 - border / 2, cy, (z0 + z1) / 2, true, true));

  // Recessed LED spot rings along soffit
  const spotPts: Array<[number, number]> = [
    [x0 + border / 2 + 0.35, z0 + border / 2],
    [x1 - border / 2 - 0.35, z0 + border / 2],
    [x0 + border / 2 + 0.35, z1 - border / 2],
    [x1 - border / 2 - 0.35, z1 - border / 2],
  ];
  spotPts.forEach(([sx, sz]) => {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.012, 16), mats.plasticWhite);
    ring.position.set(sx, SOFFIT_H - 0.002, sz);
    roofGroup.add(ring);
    const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.014, 16), mats.lampEmissive);
    bulb.position.set(sx, SOFFIT_H - 0.004, sz);
    roofGroup.add(bulb);
  });
}

/** Modern Sala black cylindrical retractable-blade ceiling fan with frosted LED light */
function buildModernCeilingFan(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  // Ceiling canopy
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.05, 24), mats.metalBlackFrame));
  // Downrod
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.24, 14), mats.metalBlackFrame);
  rod.position.y = -0.13;
  g.add(rod);
  // Motor drum with metallic accent rings
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 32), mats.metalBlackFrame);
  drum.position.y = -0.29;
  drum.castShadow = true;
  g.add(drum);
  const ringTop = new THREE.Mesh(new THREE.TorusGeometry(0.242, 0.007, 10, 32), mats.chrome);
  ringTop.rotation.x = Math.PI / 2;
  ringTop.position.y = -0.26;
  g.add(ringTop);
  const ringBot = ringTop.clone();
  ringBot.position.y = -0.32;
  g.add(ringBot);
  // Frosted circular LED diffuser
  const diffuser = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.19, 0.028, 32), mats.lampEmissive);
  diffuser.position.y = -0.365;
  g.add(diffuser);
  // Center chrome cap
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.032, 20), mats.chrome);
  cap.position.y = -0.368;
  g.add(cap);
  return g;
}

/** Bare white ceramic ceiling socket bulb (matching Comedor / Kitchen / Patio overhang) */
function buildSocketBulb(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.068, 0.032, 20), mats.plasticWhite);
  base.position.y = -0.016;
  g.add(base);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.055, 14), mats.plasticWhite);
  neck.position.y = -0.05;
  g.add(neck);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 12), mats.lampEmissive);
  bulb.position.y = -0.1;
  g.add(bulb);
  return g;
}

/**
 * Authentic U-shaped gray marble-tiled staircase connecting Piso 1 (Y=0.00m) ->
 * Sunlit Front Half-Landing (Y=1.34m, Z=4.32..5.36m with tall street window & Ficus lyrata) ->
 * Piso 2 Arrival Landing (Y=2.70m, Z=1.68m, X=3.82..4.84m).
 */
function buildStaircase(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  g.name = 'staircase-u-connector';

  const halfY = 1.34;
  const steps1 = 8;
  const zStart = 1.68;
  const zTurn = 4.32;
  const run1 = zTurn - zStart; // 2.64 m
  const tread1 = run1 / steps1; // 0.33 m
  const riser1 = halfY / steps1; // 0.1675 m

  // 1. Flight 1A: Piso 1 Sala (Y=0.00, Z=1.68) -> Half-Landing (Y=1.34, Z=4.32) along East wall (X: 4.92..5.91)
  for (let i = 0; i < steps1; i++) {
    const hTop = (i + 1) * riser1;
    const z = zStart + (i + 0.5) * tread1;
    g.add(makeBoxMesh(0.99, hTop, tread1 + 0.01, mats.stairPorcelain, 5.415, hTop / 2, z, true, true));
    g.add(makeBoxMesh(0.99, 0.024, 0.028, mats.stairPorcelain, 5.415, hTop - 0.012, z - tread1 / 2, false, true));
  }

  // Brushed stainless steel wall handrail along Flight 1A
  const railPts1 = [
    new THREE.Vector3(4.98, 0.9, zStart + 0.12),
    new THREE.Vector3(4.98, 0.9 + halfY, zTurn - 0.1),
  ];
  const railCurve1 = new THREE.LineCurve3(railPts1[0], railPts1[1]);
  const railMesh1 = new THREE.Mesh(new THREE.TubeGeometry(railCurve1, 10, 0.022, 12, false), mats.brushedSteel);
  railMesh1.castShadow = true;
  g.add(railMesh1);

  // 2. Half-Landing Bay projecting to Z=5.30m at Y=1.34m (X: 3.80..6.00)
  g.add(makeBoxMesh(2.14, 0.16, 0.98, mats.stairPorcelain, 4.88, halfY - 0.08, 4.81, true, true));
  // Side enclosure walls of Half-Landing bay (front face is closed by the 3-story architectural tower facade!)
  g.add(makeBoxMesh(0.18, 2.92, 1.02, mats.wallWhite, 6.0, 1.24, 4.83, true, true));
  g.add(makeBoxMesh(0.18, 2.92, 1.02, mats.wallWhite, 3.8, 1.24, 4.83, true, true));

  // Potted Fiddle Leaf Fig (Ficus lyrata) with white river pebbles in NE/SE Half-Landing corner (00:03–00:05)
  const plantGrp = new THREE.Group();
  plantGrp.position.set(5.54, halfY, 4.96);
  const planter = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.145, 0.36, 18), mats.potTerracotta);
  planter.position.y = 0.18;
  planter.castShadow = true;
  plantGrp.add(planter);
  [[-0.05, 0.04], [0.05, -0.03], [0.02, 0.06], [-0.04, -0.05]].forEach(([px, pz]) => {
    const pebble = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), mats.wallWhite);
    pebble.scale.set(1.2, 0.6, 1);
    pebble.position.set(px, 0.36, pz);
    plantGrp.add(pebble);
  });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.024, 0.66, 8), mats.walnutDark);
  stem.position.y = 0.65;
  plantGrp.add(stem);
  for (let i = 0; i < 12; i++) {
    const ang = i * 1.15;
    const lh = 0.54 + (i / 12) * 0.58;
    const lr = 0.11 + (i % 3) * 0.065;
    const leaf = new THREE.Mesh(
      new THREE.SphereGeometry(0.125, 10, 8),
      i % 2 === 0 ? mats.plantLeafDark : mats.plantLeafLight
    );
    leaf.scale.set(1.32, 0.16, 0.86);
    leaf.position.set(Math.cos(ang) * lr, lh, Math.sin(ang) * lr);
    leaf.rotation.set(0.36, -ang, 0.18);
    leaf.castShadow = true;
    plantGrp.add(leaf);
  }
  g.add(plantGrp);

  // 3. Flight 1B: Return flight from Half-Landing (Y=1.34, Z=4.32) -> Piso 2 Entry (Y=2.70, Z=1.68, X: 3.82..4.84)
  const steps2 = 8;
  const riser2 = (H - halfY) / steps2; // 0.17 m
  const tread2 = (zTurn - zStart) / steps2; // 0.33 m
  for (let i = 0; i < steps2; i++) {
    const yTop = halfY + (i + 1) * riser2;
    const z = zTurn - (i + 0.5) * tread2;
    const blockH = riser2 * 1.75;
    g.add(makeBoxMesh(1.01, blockH, tread2 + 0.025, mats.stairPorcelain, 4.33, yTop - blockH / 2, z, true, true));
  }
  // Sloped underside concrete waist slab beneath Flight 1B (tilted -0.475 rad as Z decreases while Y increases)
  const soffitSlope = makeBoxMesh(1.02, 0.13, 2.96, mats.wallWhite, 4.33, 1.84, 3.0, false, true);
  soffitSlope.rotation.x = -0.475;
  g.add(soffitSlope);

  // Brushed stainless steel handrail & posts on Flight 1B spine (X = 4.86)
  [
    { z: 4.22, y: 1.44 },
    { z: 3.05, y: 2.02 },
    { z: 1.82, y: 2.64 },
  ].forEach((p) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 12), mats.brushedSteel);
    post.position.set(4.86, p.y + 0.45, p.z);
    g.add(post);
  });
  const railCurve2 = new THREE.LineCurve3(
    new THREE.Vector3(4.86, 1.44 + 0.9, 4.26),
    new THREE.Vector3(4.86, 2.64 + 0.9, 1.74)
  );
  const railMesh2 = new THREE.Mesh(new THREE.TubeGeometry(railCurve2, 10, 0.024, 12, false), mats.brushedSteel);
  railMesh2.castShadow = true;
  g.add(railMesh2);

  return g;
}

export interface ArchitectureBuild {
  floorGroup: THREE.Group;
  roofGroup: THREE.Group;
  rawTraceGroup: THREE.Group;
  exteriorGroup: THREE.Group;
  wallColliders: WallCollider[];
}

export function buildArchitecture(mats: MaterialLibrary): ArchitectureBuild {
  const floorGroup = new THREE.Group();
  floorGroup.name = FLOOR_META.floorId; // "floor-1"

  const wallColliders: WallCollider[] = [];

  const wallsGroup = new THREE.Group();
  wallsGroup.name = 'walls-structure';
  floorGroup.add(wallsGroup);

  const floorsMeshGroup = new THREE.Group();
  floorsMeshGroup.name = 'floors';
  floorGroup.add(floorsMeshGroup);

  const roofGroup = new THREE.Group();
  roofGroup.name = 'roof'; // MANDATORY Lopez Spaces label!

  const extT = FLOOR_META.extWallThickM;
  const intT = FLOOR_META.wallThickM;
  const repeat2x2 = TILE * 2; // 1.44 m per 2×2 tile texture repeat

  // -------------------------------------------------------------------------
  // 1. FLOORS (Continuous 0.72 m porcelain tile grid inside + Patio deck)
  // -------------------------------------------------------------------------
  // Sala floor (incl. entry & closet)
  floorsMeshGroup.add(
    makeTiledFloorMesh(
      ROOMS.sala.x1 - ROOMS.sala.x0,
      ROOMS.sala.z1 - ROOMS.sala.z0,
      mats.floorPorcelain,
      (ROOMS.sala.x0 + ROOMS.sala.x1) / 2,
      0,
      (ROOMS.sala.z0 + ROOMS.sala.z1) / 2,
      repeat2x2,
      repeat2x2
    )
  );
  // Comedor floor
  floorsMeshGroup.add(
    makeTiledFloorMesh(
      ROOMS.comedor.x1 - ROOMS.comedor.x0,
      ROOMS.comedor.z1 - ROOMS.comedor.z0,
      mats.floorPorcelain,
      (ROOMS.comedor.x0 + ROOMS.comedor.x1) / 2,
      0,
      (ROOMS.comedor.z0 + ROOMS.comedor.z1) / 2,
      repeat2x2,
      repeat2x2
    )
  );
  // Cocina floor
  floorsMeshGroup.add(
    makeTiledFloorMesh(
      ROOMS.cocina.x1 - ROOMS.cocina.x0,
      ROOMS.cocina.z1 - ROOMS.cocina.z0,
      mats.floorPorcelain,
      (ROOMS.cocina.x0 + ROOMS.cocina.x1) / 2,
      0,
      (ROOMS.cocina.z0 + ROOMS.cocina.z1) / 2,
      repeat2x2,
      repeat2x2
    )
  );
  // Salón de lavado (main + dryer + bathroom)
  floorsMeshGroup.add(
    makeTiledFloorMesh(
      ROOMS.lavadoBath.x1 - ROOMS.lavadoMain.x0,
      ROOMS.lavadoMain.z1 - ROOMS.lavadoMain.z0,
      mats.floorPorcelain,
      (ROOMS.lavadoMain.x0 + ROOMS.lavadoBath.x1) / 2,
      0,
      (ROOMS.lavadoMain.z0 + ROOMS.lavadoMain.z1) / 2,
      repeat2x2,
      repeat2x2
    )
  );
  // Light-well concrete floor (slightly dropped by 0.025m)
  floorsMeshGroup.add(
    makeTiledFloorMesh(
      ROOMS.lavadoLightwell.x1 - ROOMS.lavadoLightwell.x0,
      ROOMS.lavadoLightwell.z1 - ROOMS.lavadoLightwell.z0,
      mats.floorConcrete,
      (ROOMS.lavadoLightwell.x0 + ROOMS.lavadoLightwell.x1) / 2,
      -0.025,
      (ROOMS.lavadoLightwell.z0 + ROOMS.lavadoLightwell.z1) / 2,
      1.6,
      1.6
    )
  );
  // Patio 1 wood-look porcelain plank terrace
  floorsMeshGroup.add(
    makeTiledFloorMesh(
      ROOMS.patio.deckX1 - ROOMS.patio.x0,
      ROOMS.patio.z1 - ROOMS.patio.z0,
      mats.floorPatioWood,
      (ROOMS.patio.x0 + ROOMS.patio.deckX1) / 2,
      -0.02,
      (ROOMS.patio.z0 + ROOMS.patio.z1) / 2,
      1.2,
      1.2
    )
  );
  // Patio 1 raw concrete planter strip
  floorsMeshGroup.add(
    makeTiledFloorMesh(
      ROOMS.patio.x1 - ROOMS.patio.deckX1,
      ROOMS.patio.z1 - ROOMS.patio.z0,
      mats.floorConcrete,
      (ROOMS.patio.deckX1 + ROOMS.patio.x1) / 2,
      -0.04,
      (ROOMS.patio.z0 + ROOMS.patio.z1) / 2,
      1.8,
      1.8
    )
  );
  // Entry stoop / exterior concrete doorstep
  floorsMeshGroup.add(makeBoxMesh(2.2, 0.08, 1.05, mats.floorConcrete, 1.02, -0.06, 4.86, false, true));

  // Sub-floor architectural foundation plinth (keeps underside clean in isometric view)
  const plinthSala = makeBoxMesh(5.96, 0.22, 5.22, mats.exteriorGround, 3.12, -0.115, 1.8, false, true);
  const plinthNorth = makeBoxMesh(11.54, 0.22, 4.5, mats.exteriorGround, 0.45, -0.115, -2.88, false, true);
  const plinthLav = makeBoxMesh(6.54, 0.22, 2.7, mats.exteriorGround, -2.94, -0.115, 0.54, false, true);
  floorsMeshGroup.add(plinthSala, plinthNorth, plinthLav);

  // -------------------------------------------------------------------------
  // 2. EXTERIOR & INTERIOR WALLS (Exact Openings, Two-Sided Peach/White, Zócalos)
  // -------------------------------------------------------------------------
  // A. North exterior wall of Cocina + Comedor (`z = -5.04`, from `-5.22` to `+3.06`)
  buildWallSegment(wallsGroup, mats, -5.22, -5.04, 3.06, -5.04, {
    thickness: extT,
    matPos: mats.wallWhite, // interior (South)
    matNeg: mats.wallWhite, // exterior (North)
    baseboardPos: true,
    colliders: wallColliders,
    openings: [
      // Comedor horizontal sliding window (`x: 0.30..2.22`, centered over dining zone)
      { start: 5.52, end: 7.44, y0: 0.94, y1: 2.18, solid: true },
    ],
  });
  const comedorWin = buildBarredWindow(mats, 1.92, 1.24, extT + 0.02, 7, -1);
  comedorWin.position.set(1.26, 1.56, -5.04);
  wallsGroup.add(comedorWin);

  // B. West exterior wall of Cocina (`x = -5.22`, from `-5.04` to `-0.72`)
  buildWallSegment(wallsGroup, mats, -5.22, -5.04, -5.22, -0.72, {
    thickness: extT,
    matPos: mats.wallWhite, // exterior (West)
    matNeg: mats.wallWhite, // interior (East)
    baseboardNeg: true,
    colliders: wallColliders,
    openings: [
      // Sink window (`z: -3.98..-2.62`)
      { start: 1.06, end: 2.42, y0: 1.08, y1: 2.16, solid: true },
    ],
  });
  const kitchenWin = buildBarredWindow(mats, 1.36, 1.08, extT + 0.02, 6, 1);
  kitchenWin.rotation.y = -Math.PI / 2;
  kitchenWin.position.set(-5.22, 1.62, -3.3);
  wallsGroup.add(kitchenWin);

  // C. Comedor <-> Patio 1 East Wall (`x = +3.06`, `z: -5.04..-0.72`) — PEACH inside Comedor!
  buildWallSegment(wallsGroup, mats, 3.06, -5.04, 3.06, -0.72, {
    thickness: extT,
    matPos: mats.wallWhite, // Patio 1 exterior (East)
    matNeg: mats.wallPeach, // Comedor interior (West)
    baseboardNeg: true,
    colliders: wallColliders,
    openings: [
      // Large sliding patio glass door (`z: -4.18..-1.54`) — solid closed glass/louver door
      { start: 0.86, end: 3.5, y0: 0, y1: 2.24, solid: true },
    ],
  });
  const patioDoor = buildPatioSlidingDoor(mats, 2.64, 2.24, extT + 0.03);
  patioDoor.rotation.y = Math.PI / 2;
  patioDoor.position.set(3.06, 1.12, -2.86);
  wallsGroup.add(patioDoor);

  // D. Sala North Accent Wall (`z = -0.72`, `x: +3.06..+6.00`) — PEACH inside Sala, WHITE in Patio 1!
  buildWallSegment(wallsGroup, mats, 3.06, -0.72, 6.0, -0.72, {
    thickness: extT,
    matPos: mats.wallPeach, // Sala interior (South)
    matNeg: mats.wallWhite, // Patio 1 exterior (North)
    baseboardPos: true,
    colliders: wallColliders,
  });

  // Archway Header Beam spanning from Sala West wall (`+0.24`) to Peach corner (`+3.06`)
  buildWallSegment(wallsGroup, mats, 0.24, -0.72, 3.06, -0.72, {
    thickness: intT + 0.02,
    matPos: mats.wallWhite,
    matNeg: mats.wallWhite,
    colliders: wallColliders,
    openings: [
      // Wide clean cased opening (`x: 0.24..2.88`)
      { start: 0, end: 2.64, y0: 0, y1: 2.34 },
    ],
  });
  // Slight peach wrap on archway inner jamb right side
  const archWrap = makeBoxMesh(0.18, 2.34, 0.16, mats.wallPeach, 2.97, 1.17, -0.72);
  wallsGroup.add(archWrap);
  wallColliders.push({ minX: 2.88, maxX: 3.06, minY: 0, maxY: 2.34, minZ: -0.8, maxZ: -0.64 });

  // E. Sala East Exterior Wall (`x = +6.00`, `z: -0.72..+4.32`)
  buildWallSegment(wallsGroup, mats, 6.0, -0.72, 6.0, 4.32, {
    thickness: extT,
    matPos: mats.wallWhite, // exterior (East)
    matNeg: mats.wallWhite, // interior (West)
    baseboardNeg: true,
    colliders: wallColliders,
    openings: [
      // Wide Sala horizontal barred window (`z: -0.02..+1.78`)
      { start: 0.7, end: 2.5, y0: 0.88, y1: 2.18, solid: true },
    ],
  });
  const salaWin = buildBarredWindow(mats, 1.8, 1.3, extT + 0.02, 7, 1);
  salaWin.rotation.y = Math.PI / 2;
  salaWin.position.set(6.0, 1.53, 0.88);
  wallsGroup.add(salaWin);

  // F. Sala South Exterior Wall (`z = +4.32`, `x: +0.24..+6.00`) — Front Entry Door (`entry`) + Stairwell Half-Landing Pass-Through!
  buildWallSegment(wallsGroup, mats, 0.24, 4.32, 6.0, 4.32, {
    thickness: extT,
    matPos: mats.wallWhite, // exterior (South)
    matNeg: mats.wallWhite, // interior (North)
    baseboardNeg: true,
    colliders: wallColliders,
    openings: [
      // Main Entry Front Door (`x: 0.48..1.56`) — passable (ajar)
      { start: 0.24, end: 1.32, y0: 0, y1: 2.16 },
      // U-Staircase Half-Landing Bay Opening (`x: 3.82..5.91`, `y: 1.34..2.70`)
      { start: 3.58, end: 5.67, y0: 1.34, y1: H },
    ],
  });
  const frontDoor = buildWoodDoor(mats, 1.08, 2.16, extT, {
    hingeSide: 'left',
    swingAngle: 0.52, // slightly ajar inward welcoming the viewer like video 00:00
    isFrontDoor: true,
  });
  frontDoor.position.set(1.02, 0, 4.32);
  frontDoor.rotation.y = Math.PI; // swings inward (-Z)
  wallsGroup.add(frontDoor);

  // G. Sala West Interior Wall (long wall w/ 4 stacks of plastic chairs!) (`x = +0.24`, `z: -0.72..+4.32`)
  buildWallSegment(wallsGroup, mats, 0.24, -0.72, 0.24, 4.32, {
    thickness: intT,
    matPos: mats.wallWhite, // Service bathroom interior (West)
    matNeg: mats.wallWhite, // Sala interior (East)
    baseboardNeg: true,
    colliders: wallColliders,
  });

  // H. Under-stairs Closet & Staircase Separation Walls
  buildWallSegment(wallsGroup, mats, 2.4, 2.45, 2.4, 4.32, {
    thickness: intT,
    matPos: mats.wallWhite,
    matNeg: mats.wallWhite,
    baseboardPos: true,
    baseboardNeg: true,
    colliders: wallColliders,
    openings: [
      // Closed wooden interior door inside entry foyer right side (`z: 2.90..3.76`)
      { start: 0.45, end: 1.31, y0: 0, y1: 2.1, solid: true },
    ],
  });
  const closetDoor = buildWoodDoor(mats, 0.86, 2.1, intT, { hingeSide: 'right', swingAngle: 0 });
  closetDoor.rotation.y = -Math.PI / 2;
  closetDoor.position.set(2.4, 0, 3.33);
  wallsGroup.add(closetDoor);

  buildWallSegment(wallsGroup, mats, 2.4, 2.45, 3.8, 2.45, {
    thickness: intT,
    matPos: mats.wallWhite,
    matNeg: mats.wallWhite,
    baseboardPos: true,
    baseboardNeg: true,
    colliders: wallColliders,
  });
  // West enclosure wall of upper stair flight (`x = 3.80`, aligns 1:1 with Piso 2 Estudio/Stairwell wall!)
  buildWallSegment(wallsGroup, mats, 3.8, 1.68, 3.8, 4.32, {
    thickness: intT,
    matPos: mats.wallWhite,
    matNeg: mats.wallWhite,
    baseboardPos: true,
    baseboardNeg: true,
    colliders: wallColliders,
  });
  // Front return wall hiding upper Flight 1B from Sala floor (`z = 1.68, x: 3.80..4.88`, matching photo piso-1-04!)
  buildWallSegment(wallsGroup, mats, 3.8, 1.68, 4.88, 1.68, {
    thickness: intT,
    matPos: mats.wallWhite,
    matNeg: mats.wallWhite,
    baseboardNeg: true,
    colliders: wallColliders,
  });
  // Central stairwell spine cheek wall (`x = 4.88, z: 1.68..4.18`) between Flight 1A & Flight 1B
  buildWallSegment(wallsGroup, mats, 4.88, 1.68, 4.88, 4.18, {
    thickness: 0.12,
    height: 1.65,
    matPos: mats.wallWhite,
    matNeg: mats.wallWhite,
    baseboardPos: true,
    colliders: wallColliders,
  });

  // Add Staircase
  const stairs = buildStaircase(mats);
  floorGroup.add(stairs);

  // I. Kitchen South Wall (`z = -0.72`, `x: -5.22..+0.24`) — backs Fridge, Water Dispenser & Laundry!
  buildWallSegment(wallsGroup, mats, -5.22, -0.72, 0.24, -0.72, {
    thickness: intT,
    matPos: mats.wallWhite, // Laundry / Dryer / Bath interior (South)
    matNeg: mats.wallWhite, // Kitchen / Comedor (North)
    baseboardPos: true,
    baseboardNeg: true,
    colliders: wallColliders,
    openings: [
      // Kitchen -> Laundry wooden doorway (`x: -4.98..-4.10`) — passable
      { start: 0.24, end: 1.12, y0: 0, y1: 2.1 },
    ],
  });
  const laundryDoor = buildWoodDoor(mats, 0.88, 2.1, intT, {
    hingeSide: 'right',
    swingAngle: -1.18, // open inward toward fridge wall matching photo 09/10
  });
  laundryDoor.position.set(-4.54, 0, -0.72);
  wallsGroup.add(laundryDoor);

  // J. Salón de lavado Exterior South Wall (`z = +1.80`, `x: -6.12..+0.24`)
  buildWallSegment(wallsGroup, mats, -5.22, 1.8, 0.24, 1.8, {
    thickness: extT,
    matPos: mats.wallWhite, // exterior (South)
    matNeg: mats.wallWhite, // Laundry / Dryer / Bath interior (North)
    baseboardNeg: true,
    colliders: wallColliders,
    openings: [
      // Dryer room barred window (`x: -2.92..-1.72`)
      { start: 2.3, end: 3.5, y0: 1.02, y1: 2.08, solid: true },
      // Service bathroom high small barred window (`x: -0.94..-0.22`)
      { start: 4.28, end: 5.0, y0: 1.48, y1: 2.14, solid: true },
    ],
  });
  const dryerWin = buildBarredWindow(mats, 0.92, 0.86, extT + 0.02, 0, 1);
  dryerWin.position.set(-2.32, 1.48, 1.8);
  wallsGroup.add(dryerWin);

  const bathWin = buildBarredWindow(mats, 0.56, 0.54, extT + 0.02, 0, 1);
  bathWin.position.set(-0.58, 1.76, 1.8);
  wallsGroup.add(bathWin);

  // K. Laundry <-> Exterior Light-well opening (`x = -5.22`, `z: -0.72..+1.80`)
  buildWallSegment(wallsGroup, mats, -5.22, -0.72, -5.22, 1.8, {
    thickness: extT,
    matPos: mats.wallWhite, // Light-well (West)
    matNeg: mats.wallWhite, // Laundry (East)
    baseboardNeg: true,
    colliders: wallColliders,
    openings: [
      // Wide open aluminum doorway to service light-well — passable
      { start: 0.35, end: 1.65, y0: 0, y1: 2.15 },
    ],
  });
  // Slim black aluminum frame edge on light-well opening
  wallsGroup.add(makeBoxMesh(0.06, 2.15, 0.06, mats.metalBlackFrame, -5.22, 1.075, -0.37));
  wallsGroup.add(makeBoxMesh(0.06, 2.15, 0.06, mats.metalBlackFrame, -5.22, 1.075, 0.93));
  wallsGroup.add(makeBoxMesh(0.06, 0.05, 1.36, mats.metalBlackFrame, -5.22, 2.15, 0.28));

  // Light-well exterior West & South perimeter low walls
  buildWallSegment(wallsGroup, mats, -6.12, -0.72, -6.12, 1.8, {
    thickness: 0.14,
    height: 2.55,
    matPos: mats.wallWhite,
    matNeg: mats.wallWhite,
    colliders: wallColliders,
  });
  buildWallSegment(wallsGroup, mats, -6.12, -0.72, -5.22, -0.72, {
    thickness: 0.14,
    height: 2.55,
    matPos: mats.wallWhite,
    matNeg: mats.wallWhite,
    colliders: wallColliders,
  });
  buildWallSegment(wallsGroup, mats, -6.12, 1.8, -5.22, 1.8, {
    thickness: 0.14,
    height: 2.55,
    matPos: mats.wallWhite,
    matNeg: mats.wallWhite,
    colliders: wallColliders,
  });

  // L. Laundry <-> Peach Dryer Room partition (`x = -3.24`, `z: -0.72..+1.80`)
  buildWallSegment(wallsGroup, mats, -3.24, -0.72, -3.24, 1.8, {
    thickness: intT,
    matPos: mats.wallPeach, // Dryer room interior (East)
    matNeg: mats.wallWhite, // Laundry interior (West)
    baseboardPos: true,
    baseboardNeg: true,
    colliders: wallColliders,
    openings: [
      { start: 0.72, end: 1.62, y0: 0, y1: 2.1 },
    ],
  });
  // Warm wood jamb casing around Dryer room doorway
  const dryerCasing = buildWoodDoor(mats, 0.9, 2.1, intT, { hingeSide: 'left', swingAngle: 1.32 });
  dryerCasing.rotation.y = Math.PI / 2;
  dryerCasing.position.set(-3.24, 0, 0.45);
  wallsGroup.add(dryerCasing);

  // Paint Dryer Room North & South interior liners peach-tan!
  wallsGroup.add(makeBoxMesh(1.86, H - 0.02, 0.022, mats.wallPeach, -2.25, H / 2, -0.635, false, true));
  wallsGroup.add(makeBoxMesh(0.32, H - 0.02, 0.022, mats.wallPeach, -3.02, H / 2, 1.7, false, true));
  wallsGroup.add(makeBoxMesh(0.46, H - 0.02, 0.022, mats.wallPeach, -1.5, H / 2, 1.7, false, true));
  wallsGroup.add(makeBoxMesh(1.2, 1.01, 0.022, mats.wallPeach, -2.32, 0.505, 1.7, false, true));
  wallsGroup.add(makeBoxMesh(1.2, H - 2.08, 0.022, mats.wallPeach, -2.32, 2.08 + (H - 2.08) / 2, 1.7, false, true));

  // M. Dryer Room <-> Service Bathroom partition (`x = -1.26`, `z: -0.72..+1.80`)
  buildWallSegment(wallsGroup, mats, -1.26, -0.72, -1.26, 1.8, {
    thickness: intT,
    matPos: mats.bathSlateTile, // Bath interior (East)
    matNeg: mats.wallPeach, // Dryer room interior (West)
    baseboardNeg: true,
    colliders: wallColliders,
    openings: [
      // Plain rectangular opening (`z: 0.42..1.20`) — passable
      { start: 1.14, end: 1.92, y0: 0, y1: 2.08 },
    ],
  });

  // Service Bathroom Slate Gray Tile + Horizontal Hexagonal Mosaic Band liners!
  const bx0 = ROOMS.lavadoBath.x0 + 0.075;
  const bx1 = ROOMS.lavadoBath.x1 - 0.075;
  const bz0 = ROOMS.lavadoBath.z0 + 0.075;
  const bz1 = ROOMS.lavadoBath.z1 - 0.095;
  const bw = bx1 - bx0;
  const bd = bz1 - bz0;
  // North, East, South tile walls + mosaic band at y=0.72..1.26
  const addBathTileLiner = (w: number, cx: number, cz: number, rotY: number) => {
    const grp = new THREE.Group();
    grp.position.set(cx, 0, cz);
    grp.rotation.y = rotY;
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(w, H - 0.02), mats.bathSlateTile);
    wall.position.set(0, H / 2, 0);
    wall.receiveShadow = true;
    grp.add(wall);
    const band = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.56), mats.bathHexBand);
    band.position.set(0, 1.0, 0.004);
    grp.add(band);
    wallsGroup.add(grp);
  };
  addBathTileLiner(bw, (bx0 + bx1) / 2, bz0 + 0.01, 0);
  addBathTileLiner(bd, bx1 - 0.01, (bz0 + bz1) / 2, -Math.PI / 2);

  // Laundry Patterned Hydraulic Tile Backsplash (on South wall behind washer & sink)
  const splashW = 1.9;
  const splashH = 1.24;
  const splash = makeBoxMesh(splashW, splashH, 0.018, mats.hydraulicTile, -4.22, 1.18, 1.695, false, true);
  wallsGroup.add(splash);

  // N. Patio 1 Exterior Perimeter Garden Walls (`2.35 m` tall sunlit white stucco)
  buildWallSegment(wallsGroup, mats, 3.06, -5.04, 6.12, -5.04, {
    thickness: 0.16,
    height: 2.38,
    matPos: mats.wallWhite,
    matNeg: mats.wallWhite,
    colliders: wallColliders,
  });
  buildWallSegment(wallsGroup, mats, 6.12, -5.04, 6.12, -0.72, {
    thickness: 0.16,
    height: 2.38,
    matPos: mats.wallWhite,
    matNeg: mats.wallWhite,
    colliders: wallColliders,
  });

  // Switches & Outlets (subtle real-world detail)
  addWallSwitch(wallsGroup, mats, 2.95, 1.22, -1.16, -Math.PI / 2); // Comedor patio switch
  addWallSwitch(wallsGroup, mats, 2.48, 1.22, 2.42, 0); // Sala wall switch
  addWallSwitch(wallsGroup, mats, 3.25, 0.42, 2.38, 0, true); // Sala outlet
  addWallSwitch(wallsGroup, mats, 2.6, 0.42, -4.93, 0, true); // Comedor NE outlet

  // -------------------------------------------------------------------------
  // 3. ROOF / CEILING GROUP — EXACTLY NAMED name="roof" (LOPEZ SPACES)
  // -------------------------------------------------------------------------
  // Main interior flat ceiling slabs (`y = 2.70 m`), leaving Stairwell shaft (X: 3.80..6.00, Z: 1.68..4.38) 100% open to Piso 2!
  roofGroup.add(makeBoxMesh(3.62, 0.12, 5.16, mats.wallCeiling, 1.99, H + 0.06, 1.8, true, true)); // Entry Foyer + West Sala
  roofGroup.add(makeBoxMesh(2.26, 0.12, 2.46, mats.wallCeiling, 4.93, H + 0.06, 0.45, true, true)); // East Sala (South of Comedor, North of Stairs)
  roofGroup.add(makeBoxMesh(8.46, 0.12, 4.44, mats.wallCeiling, -1.08, H + 0.06, -2.88, true, true)); // Comedor + Cocina
  roofGroup.add(makeBoxMesh(5.6, 0.12, 2.66, mats.wallCeiling, -2.48, H + 0.06, 0.54, true, true)); // Laundry wing (leaves light-well open!)

  // Patio 1 overhanging concrete eave covering wood-plank terrace only (sky open over concrete bed!)
  roofGroup.add(makeBoxMesh(ROOMS.patio.deckX1 - ROOMS.patio.x0 + 0.1, 0.18, ROOMS.patio.z1 - ROOMS.patio.z0 + 0.08, mats.wallCeiling, (ROOMS.patio.x0 + ROOMS.patio.deckX1) / 2, H + 0.09, (ROOMS.patio.z0 + ROOMS.patio.z1) / 2, true, true));

  // Recessed gypsum tray ceilings (Sala framed cleanly in front of Stairwell opening & Comedor)
  buildTrayCeiling(roofGroup, mats, 1.2, 5.65, -0.58, 1.68, 0.38); // Sala tray
  buildTrayCeiling(roofGroup, mats, -1.16, 2.94, -4.94, -0.86, 0.38); // Comedor tray

  // Kitchen ceiling crown molding perimeter
  roofGroup.add(makeBoxMesh(3.86, 0.09, 0.09, mats.wallCeiling, -3.24, H - 0.045, -4.94, false, true));
  roofGroup.add(makeBoxMesh(0.09, 0.09, 4.24, mats.wallCeiling, -5.12, H - 0.045, -2.88, false, true));

  // Ceiling fixtures
  const salaFan = buildModernCeilingFan(mats);
  salaFan.position.set(3.45, H, 0.85);
  roofGroup.add(salaFan);

  const comedorBulb = buildSocketBulb(mats);
  comedorBulb.position.set(0.95, H, -2.95);
  roofGroup.add(comedorBulb);

  const kitchenBulb = buildSocketBulb(mats);
  kitchenBulb.position.set(-3.35, H, -2.95);
  roofGroup.add(kitchenBulb);

  const patioBulb = buildSocketBulb(mats);
  patioBulb.position.set(4.1, H, -2.95);
  roofGroup.add(patioBulb);

  const laundryBulb = buildSocketBulb(mats);
  laundryBulb.position.set(-4.2, H, 0.55);
  roofGroup.add(laundryBulb);

  // -------------------------------------------------------------------------
  // 3B. REAL PRADO ORIENTAL FRONT FACADE — LEVEL 1 (Marquesina, Portal, Verja, Tower Base)
  // -------------------------------------------------------------------------
  const facadeGraphiteMat = new THREE.MeshStandardMaterial({
    color: 0x454a52,
    roughness: 0.78,
    metalness: 0.12,
  });
  const facadeMustardMat = new THREE.MeshStandardMaterial({
    color: 0xdba024,
    roughness: 0.74,
    metalness: 0.04,
  });
  const fenceMetalMat = new THREE.MeshStandardMaterial({
    color: 0x3c4149,
    roughness: 0.42,
    metalness: 0.62,
  });

  // 1) Open Double Marquesina on the Left (`X: -5.22 .. +0.24`, `Z: +1.80 .. +5.48`)
  floorsMeshGroup.add(makeBoxMesh(5.52, 0.2, 3.74, mats.floorConcrete, -2.48, -0.1, 3.65, false, true));
  // Scored concrete expansion joint strips & central dark metal drain grate (Photo 1)
  floorsMeshGroup.add(makeBoxMesh(5.46, 0.008, 0.025, facadeGraphiteMat, -2.48, 0.003, 3.55, false, true));
  floorsMeshGroup.add(makeBoxMesh(0.025, 0.008, 3.66, facadeGraphiteMat, -2.48, 0.003, 3.65, false, true));
  floorsMeshGroup.add(makeBoxMesh(0.42, 0.014, 0.28, mats.metalBlackFrame, -2.48, 0.006, 3.55, false, true));
  // Left boundary white wall of Marquesina (`X = -5.22, Z: 1.80 .. 5.42`) + stepped front-left white wing pier
  wallsGroup.add(makeBoxMesh(0.18, H, 3.66, mats.wallWhite, -5.22, H / 2, 3.63, true, true));
  wallsGroup.add(makeBoxMesh(0.52, 1.48, 0.22, mats.wallWhite, -5.48, 0.74, 5.42, true, true));
  // Clean horizontal white lintel beam spanning top of Marquesina opening (`Z = 4.68`)
  wallsGroup.add(makeBoxMesh(5.54, 0.34, 0.22, mats.wallWhite, -2.48, H - 0.17, 4.68, true, true));
  // Marquesina ceiling soffit (inside roofGroup so cutaway of Piso 1 stays open!)
  roofGroup.add(makeBoxMesh(5.5, 0.12, 2.95, mats.wallCeiling, -2.48, H + 0.06, 3.28, true, true));

  // 2) Center Pedestrian Entrance Portal (`X: +0.24 .. +2.06`, `Z: +4.32 .. +5.48`)
  floorsMeshGroup.add(makeBoxMesh(1.88, 0.2, 1.24, mats.floorConcrete, 1.15, -0.09, 4.92, false, true));
  // Dark graphite-grey rectangular portal frame (`#454A52`) at street line `Z = 5.46`
  wallsGroup.add(makeBoxMesh(0.22, 2.54, 0.26, facadeGraphiteMat, 0.32, 1.27, 5.44, true, true));
  wallsGroup.add(makeBoxMesh(0.22, 2.54, 0.26, facadeGraphiteMat, 2.04, 1.27, 5.44, true, true));
  wallsGroup.add(makeBoxMesh(1.96, 0.24, 0.28, facadeGraphiteMat, 1.18, 2.42, 5.44, true, true));
  // Mustard-yellow interior right cheek wall inside pedestrian entry (`X = 2.04, Z: 4.32..5.34`)
  wallsGroup.add(makeBoxMesh(0.16, 2.54, 1.04, facadeMustardMat, 2.04, 1.27, 4.84, true, true));
  // Entry porch ceiling slab
  roofGroup.add(makeBoxMesh(1.86, 0.12, 1.16, mats.wallCeiling, 1.16, H + 0.06, 4.88, true, true));

  // 3) Right Dark-Grey Metallic Fence / Gate (`verja/portón metálico en gris oscuro`, `X: +2.06 .. +6.06, Z = 5.46`)
  floorsMeshGroup.add(makeBoxMesh(4.02, 0.2, 1.2, mats.floorConcrete, 4.06, -0.1, 4.9, false, true));
  // Low dark-grey base wall (`Y: 0..0.44m`) & right gate pillar
  wallsGroup.add(makeBoxMesh(3.96, 0.46, 0.18, facadeGraphiteMat, 4.06, 0.23, 5.46, true, true));
  wallsGroup.add(makeBoxMesh(0.22, 2.24, 0.22, facadeGraphiteMat, 6.02, 1.12, 5.46, true, true));
  // Top & bottom horizontal metal rails + 25 vertical dark-grey steel bars
  wallsGroup.add(makeBoxMesh(3.84, 0.045, 0.055, fenceMetalMat, 4.04, 0.5, 5.46, true, true));
  wallsGroup.add(makeBoxMesh(3.84, 0.05, 0.06, fenceMetalMat, 4.04, 2.06, 5.46, true, true));
  for (let bx = 2.24; bx <= 5.84; bx += 0.144) {
    wallsGroup.add(makeBoxMesh(0.036, 1.56, 0.048, fenceMetalMat, bx, 1.28, 5.46, true, true));
  }

  // 4) Level 1 Base of Right 3-Story Stairwell Tower (`X: +3.72 .. +6.14, Y: 0..2.70, Z = 5.26..5.34`)
  // Mustard-yellow vertical accent strip (`X: 3.74..4.18`) + lower base beneath stone panel
  wallsGroup.add(makeBoxMesh(0.46, H, 0.18, facadeMustardMat, 3.95, H / 2, 5.24, true, true));
  wallsGroup.add(makeBoxMesh(1.72, 0.58, 0.18, facadeMustardMat, 5.02, 0.29, 5.24, true, true));
  // Far-right monumental dark-grey outer vertical tower column (`X: 5.88..6.16`)
  wallsGroup.add(makeBoxMesh(0.28, H, 0.84, facadeGraphiteMat, 6.02, H / 2, 5.08, true, true));
  // Lower section of floor-to-ceiling black-framed window (`X: 4.94..5.86, Y: 0.58..2.70, Z = 5.28`)
  wallsGroup.add(makeBoxMesh(0.92, 0.05, 0.12, mats.metalBlackFrame, 5.4, 0.605, 5.28));
  wallsGroup.add(makeBoxMesh(0.92, 0.045, 0.12, mats.metalBlackFrame, 5.4, 1.36, 5.28));
  wallsGroup.add(makeBoxMesh(0.92, 0.045, 0.12, mats.metalBlackFrame, 5.4, 2.675, 5.28));
  wallsGroup.add(makeBoxMesh(0.05, 2.12, 0.12, mats.metalBlackFrame, 4.965, 1.64, 5.28));
  wallsGroup.add(makeBoxMesh(0.05, 2.12, 0.12, mats.metalBlackFrame, 5.835, 1.64, 5.28));
  const towerGlassL1 = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 2.08), mats.glassWindow);
  towerGlassL1.position.set(5.4, 1.64, 5.28);
  wallsGroup.add(towerGlassL1);

  // -------------------------------------------------------------------------
  // 4. EXTERIOR STREET & LOT SURROUND (Added outside houseGroup so Box3 stays centered on house!)
  // -------------------------------------------------------------------------
  const exteriorGroup = new THREE.Group();
  exteriorGroup.name = 'exterior-surround';
  const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x676b70, roughness: 0.94 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xc8ccd0, roughness: 0.88 });
  // Compact lot pad + front sidewalk (acera) + street asphalt strip (matching Photo 1 foreground)
  exteriorGroup.add(makeBoxMesh(14.6, 0.08, 12.8, mats.exteriorGround, 0.15, -0.22, 0.2, false, true));
  exteriorGroup.add(makeBoxMesh(14.6, 0.12, 1.35, curbMat, 0.15, -0.15, 6.22, false, true));
  exteriorGroup.add(makeBoxMesh(14.6, 0.08, 3.4, asphaltMat, 0.15, -0.21, 8.55, false, true));

  // -------------------------------------------------------------------------
  // 5. OPTIONAL RAW `piso-1.json` 38-VERTEX CAD WIREFRAME TRACE
  // -------------------------------------------------------------------------
  const rawTraceGroup = new THREE.Group();
  rawTraceGroup.name = 'lopez-capture-raw-trace';
  const tracePts: THREE.Vector3[] = RAW_CAPTURE_VERTICES.map(
    ([vx, vy]) => new THREE.Vector3(vx - 6.12, 0.04, vy - 5.76)
  );
  // Close loop back to A
  tracePts.push(tracePts[0].clone());
  const traceGeo = new THREE.BufferGeometry().setFromPoints(tracePts);
  const traceMat = new THREE.LineBasicMaterial({ color: 0x0f766e, linewidth: 2 });
  const traceLine = new THREE.Line(traceGeo, traceMat);
  rawTraceGroup.add(traceLine);

  // Small vertex pins along raw polygon
  const dotGeo = new THREE.SphereGeometry(0.055, 10, 8);
  const dotMat = new THREE.MeshBasicMaterial({ color: 0x0f766e });
  const startDotMat = new THREE.MeshBasicMaterial({ color: 0x16a34a });
  RAW_CAPTURE_VERTICES.forEach(([vx, vy], idx) => {
    const dot = new THREE.Mesh(dotGeo, idx === 0 ? startDotMat : dotMat);
    dot.position.set(vx - 6.12, 0.05, vy - 5.76);
    rawTraceGroup.add(dot);
  });
  rawTraceGroup.visible = false;

  return { floorGroup, roofGroup, rawTraceGroup, exteriorGroup, wallColliders };
}
