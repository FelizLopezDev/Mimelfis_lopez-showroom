import * as THREE from 'three';

export interface Floor3TerraceBuildResult {
  floor3Group: THREE.Group;
  floor3RoofGroup: THREE.Group;
  level1TowerStonePatch: THREE.Group;
  dispose: () => void;
}

function makeBox(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material | THREE.Material[],
  x: number,
  y: number,
  z: number,
  castShadow = true,
  receiveShadow = true
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  return mesh;
}

function makeWoodTiledDeck(
  w: number,
  d: number,
  mat: THREE.Material,
  cx: number,
  y: number,
  cz: number,
  spanM = 2.1
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(w, d);
  geo.rotateX(-Math.PI / 2);
  const uvs = geo.attributes.uv;
  for (let i = 0; i < uvs.count; i++) {
    uvs.setXY(i, (uvs.getX(i) * w) / spanM, (uvs.getY(i) * d) / spanM);
  }
  uvs.needsUpdate = true;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(cx, y, cz);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Builds Level 3 / Rooftop Terrace ("floor-3" — Azotea, Y = 5.42 .. 8.52 m) in unified House World Space,
 * faithfully reproducing Photos 1, 2 & 3:
 * - Full warm wood-look porcelain plank floor + matching wood baseboards.
 * - Low white perimeter parapet walls with drainage scuppers.
 * - Covered roofed porch + stairwell penthouse with square column, medium-grey flush door & black-framed window.
 * - Dark graphite-grey metallic pergola across the front-left of the terrace (parallel rafters + horizontal side louvers).
 * - Top crown of the 3-story vertical front stairwell tower (grey stone cladding, mustard band, floor-to-ceiling window & dark-grey portal).
 */
export function buildFloor3Terrace(shared: {
  greyStoneMat: THREE.MeshStandardMaterial;
  terraceWoodMat: THREE.MeshPhysicalMaterial;
}): Floor3TerraceBuildResult {
  const mats: THREE.Material[] = [];
  const track = <M extends THREE.Material>(m: M): M => {
    mats.push(m);
    return m;
  };

  const whiteWallMat = track(
    new THREE.MeshStandardMaterial({ color: '#F5F4EF', roughness: 0.84 })
  );
  const graphiteMat = track(
    new THREE.MeshStandardMaterial({ color: '#454A52', roughness: 0.74, metalness: 0.14 })
  );
  const pergolaSteelMat = track(
    new THREE.MeshStandardMaterial({ color: '#3E434C', roughness: 0.42, metalness: 0.58 })
  );
  const mustardMat = track(
    new THREE.MeshStandardMaterial({ color: '#DBA024', roughness: 0.72, metalness: 0.04 })
  );
  const greyDoorMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#7A8088',
      roughness: 0.38,
      metalness: 0.08,
      clearcoat: 0.25,
    })
  );
  const blackFrameMat = track(
    new THREE.MeshStandardMaterial({ color: '#1B1E23', roughness: 0.3, metalness: 0.76 })
  );
  const glassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#D8ECFA',
      roughness: 0.06,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    })
  );
  const scupperMat = track(
    new THREE.MeshStandardMaterial({ color: '#23262B', roughness: 0.9 })
  );
  const downlightMat = track(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      emissive: '#FFE9BE',
      emissiveIntensity: 0.95,
      roughness: 0.25,
    })
  );

  // Level 1 stone cladding patch (Y = 0.58..2.70) attached to floor-1 so all 3 levels share the exact veined grey stone!
  const level1TowerStonePatch = new THREE.Group();
  level1TowerStonePatch.name = 'tower-stone-l1';
  level1TowerStonePatch.add(makeBox(0.76, 2.12, 0.16, whiteWallMat, 4.56, 1.64, 5.29, true, true));
  level1TowerStonePatch.add(makeBox(0.68, 2.12, 0.05, shared.greyStoneMat, 4.56, 1.64, 5.36, true, true));

  const floor3Group = new THREE.Group();
  floor3Group.name = 'floor-3';

  const Y3 = 5.54; // Terrace finished floor elevation (m)
  const parapetH = 1.06; // Low white perimeter parapet wall height (m)
  const penthouseH = 2.52; // Covered area & stairwell ceiling height (Y = 8.06 m)
  const bbH = 0.095; // Warm wood-porcelain baseboard height

  // Lopez Spaces navigation anchor on Terrace
  const terraceDest = new THREE.Group();
  terraceDest.name = 'dest-terrace';
  terraceDest.position.set(-1.15, Y3, -1.35);
  floor3Group.add(terraceDest);

  // ==================== 1. WARM WOOD-PORCELAIN TERRACE FLOOR SLAB ====================
  // Structural sub-slab under terrace (`X: -5.18 .. +6.00`, `Z: -6.02 .. +4.68`, leaving stairwell `X: +3.80..+5.96, Z: +1.68..+4.68` open!)
  floor3Group.add(makeBox(11.22, 0.14, 7.72, whiteWallMat, 0.41, Y3 - 0.09, -2.16, true, true)); // Rear + middle (`Z: -6.02 .. +1.70`)
  floor3Group.add(makeBox(9.02, 0.14, 3.0, whiteWallMat, -0.68, Y3 - 0.09, 3.18, true, true)); // Front-left + center (`X: -5.18 .. +3.84, Z: +1.68 .. +4.68`)

  // Finished wood-look porcelain plank floor planes (Photos 2 & 3!)
  floor3Group.add(makeWoodTiledDeck(11.02, 7.56, shared.terraceWoodMat, 0.41, Y3 + 0.012, -2.12));
  floor3Group.add(makeWoodTiledDeck(8.88, 2.94, shared.terraceWoodMat, -0.66, Y3 + 0.012, 3.13));

  // ==================== 2. LOW WHITE PERIMETER PARAPET WALLS & WOOD BASEBOARDS ====================
  const addParapet = (x1: number, z1: number, x2: number, z2: number, h = parapetH, bbSide: 1 | -1 = 1) => {
    const isX = Math.abs(x2 - x1) >= Math.abs(z2 - z1);
    const len = Math.hypot(x2 - x1, z2 - z1);
    const cx = (x1 + x2) / 2;
    const cz = (z1 + z2) / 2;
    const t = 0.18;
    floor3Group.add(
      makeBox(isX ? len : t, h, isX ? t : len, whiteWallMat, cx, Y3 + h / 2, cz, true, true)
    );
    // Warm wood-porcelain interior baseboard along wall foot (Photos 2 & 3!)
    const bbOff = bbSide * (t / 2 + 0.01);
    floor3Group.add(
      makeBox(
        isX ? len - 0.16 : 0.018,
        bbH,
        isX ? 0.018 : len - 0.16,
        shared.terraceWoodMat,
        isX ? cx : cx + bbOff,
        Y3 + bbH / 2,
        isX ? cz + bbOff : cz,
        false,
        true
      )
    );
  };

  // North rear low white parapet (`Z = -5.92, X: -5.12 .. +6.00`)
  addParapet(-5.12, -5.92, 6.0, -5.92, parapetH, 1);
  // West left low white parapet (`X = -5.12, Z: -5.92 .. +4.60`)
  addParapet(-5.12, -5.92, -5.12, 4.6, parapetH, 1);
  // East rear low white parapet (`X = +6.00, Z: -5.92 .. -0.78`)
  addParapet(6.0, -5.92, 6.0, -0.78, parapetH, -1);
  // South front low white parapet under pergola (`Z = +4.60, X: -5.12 .. +1.58`)
  addParapet(-5.12, 4.6, 1.58, 4.6, parapetH, -1);

  // Rainwater scupper drain holes (`imbornales`) visible along white parapet base in Photos 2 & 3
  for (const [sx, sz, rotY] of [
    [-2.4, 4.49, 0],
    [-5.01, 1.6, Math.PI / 2],
    [-5.01, -2.5, Math.PI / 2],
    [-1.5, -5.81, 0],
    [2.6, -5.81, 0],
  ] as Array<[number, number, number]>) {
    const hole = makeBox(0.11, 0.055, 0.03, scupperMat, sx, Y3 + 0.13, sz, false, false);
    hole.rotation.y = rotY;
    floor3Group.add(hole);
  }

  // ==================== 3. COVERED ROOFED AREA (COLUMN, GREY DOOR & BLACK-FRAMED WINDOW) ====================
  // Stairwell penthouse walls (`X: +1.58 .. +6.00, Z: +1.28 .. +4.68`) + East covered porch back wall (`X = +6.00, Z: -0.82 .. +4.68`)
  // East outer wall of penthouse + covered porch (`X = +6.00, Z: -0.82 .. +4.68`)
  floor3Group.add(makeBox(0.18, penthouseH, 5.5, whiteWallMat, 6.0, Y3 + penthouseH / 2, 1.93, true, true));
  floor3Group.add(makeBox(0.018, bbH, 2.05, shared.terraceWoodMat, 5.89, Y3 + bbH / 2, 0.22, false, true));

  // Front recessed wall of Level 3 above Estudio (`Z = +4.68, X: +1.58 .. +3.80`) with upper black-framed window (Photo 1!)
  floor3Group.add(makeBox(0.38, penthouseH, 0.18, whiteWallMat, 1.77, Y3 + penthouseH / 2, 4.68, true, true));
  floor3Group.add(makeBox(0.38, penthouseH, 0.18, whiteWallMat, 3.61, Y3 + penthouseH / 2, 4.68, true, true));
  floor3Group.add(makeBox(1.46, 0.72, 0.18, whiteWallMat, 2.69, Y3 + 0.36, 4.68, true, true));
  floor3Group.add(makeBox(1.46, 0.56, 0.18, whiteWallMat, 2.69, Y3 + penthouseH - 0.28, 4.68, true, true));
  // Upper front black-framed window (`X = 2.69, Y = Y3 + 1.34, Z = 4.68`)
  floor3Group.add(makeBox(1.46, 0.048, 0.14, blackFrameMat, 2.69, Y3 + 1.94, 4.68));
  floor3Group.add(makeBox(1.46, 0.048, 0.14, blackFrameMat, 2.69, Y3 + 0.74, 4.68));
  floor3Group.add(makeBox(0.048, 1.24, 0.14, blackFrameMat, 1.98, Y3 + 1.34, 4.68));
  floor3Group.add(makeBox(0.048, 1.24, 0.14, blackFrameMat, 3.4, Y3 + 1.34, 4.68));
  floor3Group.add(makeBox(0.036, 1.2, 0.1, blackFrameMat, 2.69, Y3 + 1.34, 4.68));
  floor3Group.add(makeBox(1.4, 0.036, 0.1, blackFrameMat, 2.69, Y3 + 1.34, 4.68));
  const frontP3Glass = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 1.16), glassMat);
  frontP3Glass.position.set(2.69, Y3 + 1.34, 4.68);
  floor3Group.add(frontP3Glass);

  // West exterior wall of Stairwell Penthouse (`X = +1.58, Z: +1.28 .. +4.68`)
  floor3Group.add(makeBox(0.18, penthouseH, 3.42, whiteWallMat, 1.58, Y3 + penthouseH / 2, 2.98, true, true));
  floor3Group.add(makeBox(0.018, bbH, 3.3, shared.terraceWoodMat, 1.47, Y3 + bbH / 2, 2.95, false, true));

  // Stairwell Penthouse Terrace Wall (`Z = +1.28, X: +1.58 .. +6.00`) opening onto Covered Porch:
  // Features the MEDIUM-GREY FLUSH DOOR (`puerta gris`, X: +2.25..+3.15) + BLACK-FRAMED WINDOW (`ventana de marco negro`, X: +3.85..+5.35) matching Photo 2!
  floor3Group.add(makeBox(0.68, penthouseH, 0.18, whiteWallMat, 1.92, Y3 + penthouseH / 2, 1.28, true, true));
  floor3Group.add(makeBox(0.92, 0.4, 0.18, whiteWallMat, 2.71, Y3 + penthouseH - 0.2, 1.28, true, true)); // door header
  floor3Group.add(makeBox(0.7, penthouseH, 0.18, whiteWallMat, 3.52, Y3 + penthouseH / 2, 1.28, true, true)); // pier between door & window
  floor3Group.add(makeBox(1.5, 0.88, 0.18, whiteWallMat, 4.62, Y3 + 0.44, 1.28, true, true)); // window sill wall
  floor3Group.add(makeBox(1.5, 0.4, 0.18, whiteWallMat, 4.62, Y3 + penthouseH - 0.2, 1.28, true, true)); // window header
  floor3Group.add(makeBox(0.64, penthouseH, 0.18, whiteWallMat, 5.68, Y3 + penthouseH / 2, 1.28, true, true));
  // Baseboards along covered porch wall
  floor3Group.add(makeBox(0.64, bbH, 0.018, shared.terraceWoodMat, 1.92, Y3 + bbH / 2, 1.18, false, true));
  floor3Group.add(makeBox(2.78, bbH, 0.018, shared.terraceWoodMat, 4.56, Y3 + bbH / 2, 1.18, false, true));

  // Medium-Grey Flush Exterior Door (`puerta gris` in Photo 2, slightly ajar with matte-black lever handle!)
  const doorGrp = new THREE.Group();
  doorGrp.position.set(2.71, Y3, 1.28);
  doorGrp.add(makeBox(0.05, 2.12, 0.2, blackFrameMat, -0.44, 1.06, 0));
  doorGrp.add(makeBox(0.05, 2.12, 0.2, blackFrameMat, 0.44, 1.06, 0));
  doorGrp.add(makeBox(0.93, 0.05, 0.2, blackFrameMat, 0, 2.12, 0));
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-0.41, 0, 0.02);
  doorPivot.rotation.y = 0.22; // slightly ajar like Photo 2!
  doorPivot.add(makeBox(0.82, 2.09, 0.048, greyDoorMat, 0.41, 1.045, 0, true, true));
  doorPivot.add(makeBox(0.11, 0.02, 0.06, blackFrameMat, 0.72, 1.0, -0.04));
  doorPivot.add(makeBox(0.11, 0.02, 0.06, blackFrameMat, 0.72, 1.0, 0.04));
  doorGrp.add(doorPivot);
  floor3Group.add(doorGrp);

  // Black-Framed Sliding Window (`ventana de marco negro` in Photo 2!)
  const winP3 = new THREE.Group();
  winP3.position.set(4.62, Y3 + 1.5, 1.28);
  winP3.add(makeBox(1.5, 0.05, 0.16, blackFrameMat, 0, 0.6, 0));
  winP3.add(makeBox(1.5, 0.05, 0.16, blackFrameMat, 0, -0.6, 0));
  winP3.add(makeBox(0.05, 1.24, 0.16, blackFrameMat, -0.725, 0, 0));
  winP3.add(makeBox(0.05, 1.24, 0.16, blackFrameMat, 0.725, 0, 0));
  winP3.add(makeBox(0.04, 1.18, 0.11, blackFrameMat, 0, 0, 0));
  winP3.add(makeBox(1.42, 0.036, 0.11, blackFrameMat, 0, 0, 0));
  winP3.add(new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.15), glassMat));
  floor3Group.add(winP3);

  // Covered Terrace Structural Column (`columna` at corner X = +1.58, Z = -0.82, supporting covered roof & connecting to pergola!)
  floor3Group.add(makeBox(0.32, penthouseH, 0.32, whiteWallMat, 1.58, Y3 + penthouseH / 2, -0.82, true, true));
  // Dark graphite-grey outer vertical pilaster strip on column rising up to meet pergola beam (Photo 2!)
  floor3Group.add(makeBox(0.11, penthouseH + 0.24, 0.14, graphiteMat, 1.4, Y3 + (penthouseH + 0.24) / 2, -0.9, true, true));
  // Warm wood-porcelain baseboard collar around column base (Photos 2 & 3!)
  floor3Group.add(makeBox(0.355, bbH, 0.355, shared.terraceWoodMat, 1.58, Y3 + bbH / 2, -0.82, false, true));

  // ==================== 4. DARK-GREY METALLIC PERGOLA OVER FRONT TERRACE ====================
  // Spans from covered porch column (`X = +1.42`) to West parapet (`X = -5.06`) across front terrace (`Z: -0.82 .. +4.56`)
  const pergGroup = new THREE.Group();
  pergGroup.name = 'terrace-metallic-pergola';
  const pergY = Y3 + 2.24; // Beam center height (~7.78 m)

  // Left vertical dark-grey steel support posts seated on West parapet (`X = -5.04`) & front-center post
  pergGroup.add(makeBox(0.16, 1.28, 0.16, pergolaSteelMat, -5.04, Y3 + parapetH + 0.64, 4.54, true, true));
  pergGroup.add(makeBox(0.16, 1.28, 0.16, pergolaSteelMat, -5.04, Y3 + parapetH + 0.64, -0.82, true, true));
  pergGroup.add(makeBox(0.14, 1.28, 0.14, pergolaSteelMat, -5.04, Y3 + parapetH + 0.64, 1.86, true, true));

  // Main dark-grey steel perimeter beams (`X: -5.12 .. +1.46`)
  const pergSpanX = 6.58;
  const pergCx = (-5.12 + 1.46) / 2; // -1.83
  pergGroup.add(makeBox(pergSpanX, 0.2, 0.16, pergolaSteelMat, pergCx, pergY, 4.54, true, true)); // Front beam
  pergGroup.add(makeBox(pergSpanX, 0.2, 0.16, pergolaSteelMat, pergCx, pergY, -0.82, true, true)); // Rear beam connecting directly to column!
  pergGroup.add(makeBox(0.16, 0.2, 5.52, pergolaSteelMat, -5.04, pergY, 1.86, true, true)); // West beam

  // 19 parallel North-South dark-grey metallic overhead rafters (projecting over front facade like Photo 1 & Photo 2!)
  for (let rx = -4.74; rx <= 1.22; rx += 0.33) {
    pergGroup.add(makeBox(0.062, 0.145, 5.88, pergolaSteelMat, rx, pergY + 0.14, 1.98, true, true));
  }

  // Horizontal dark-grey metallic side louver screen slats on West face (`X = -5.04`, matching Photo 2!)
  for (let sy = Y3 + parapetH + 0.12; sy <= pergY - 0.16; sy += 0.125) {
    pergGroup.add(makeBox(0.045, 0.052, 5.28, pergolaSteelMat, -5.04, sy, 1.86, true, true));
  }
  floor3Group.add(pergGroup);

  // ==================== 5. TOP CROWN OF 3-STORY VERTICAL STAIRWELL TOWER (PHOTO 1) ====================
  const towerTopH = 2.62; // Y3 (5.54) -> 8.16 m
  // Vertical mustard-yellow strip + top horizontal mustard header
  floor3Group.add(makeBox(0.46, towerTopH + 0.12, 0.18, mustardMat, 3.95, Y3 + (towerTopH - 0.12) / 2, 5.24, true, true));
  floor3Group.add(makeBox(2.14, 0.28, 0.18, mustardMat, 4.81, Y3 + towerTopH - 0.12, 5.24, true, true));
  // Vertical grey veined stone cladding upper section (`X: 4.18..4.94, Y: 5.42..7.90`) with crisp white trim
  floor3Group.add(makeBox(0.76, 2.48, 0.18, whiteWallMat, 4.56, 6.66, 5.29, true, true));
  floor3Group.add(makeBox(0.68, 2.44, 0.05, shared.greyStoneMat, 4.56, 6.64, 5.36, true, true));
  // Floor-to-ceiling black-framed window upper section (`X: 4.94..5.86, Y: 5.42..7.90`)
  floor3Group.add(makeBox(0.05, 2.48, 0.12, blackFrameMat, 4.965, 6.66, 5.28));
  floor3Group.add(makeBox(0.05, 2.48, 0.12, blackFrameMat, 5.835, 6.66, 5.28));
  floor3Group.add(makeBox(0.92, 0.05, 0.12, blackFrameMat, 5.4, 6.66, 5.28));
  floor3Group.add(makeBox(0.92, 0.055, 0.12, blackFrameMat, 5.4, 7.88, 5.28));
  const towerGlassL3 = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 2.42), glassMat);
  towerGlassL3.position.set(5.4, 6.66, 5.28);
  floor3Group.add(towerGlassL3);
  // Far-right monumental dark graphite-grey vertical tower column (`X: 5.88..6.16, Y: 5.42..8.52`)
  floor3Group.add(makeBox(0.28, 3.1, 0.88, graphiteMat, 6.02, 6.97, 5.08, true, true));
  // Stairwell front side cheek wall (`X = 3.80, Z: 4.68..5.26`)
  floor3Group.add(makeBox(0.16, towerTopH + 0.12, 0.62, whiteWallMat, 3.8, Y3 + (towerTopH - 0.12) / 2, 4.96, true, true));

  // ==================== 6. COVERED ROOF SLAB & MONUMENTAL DARK-GREY TOP PORTAL (`name="roof"`) ====================
  const floor3RoofGroup = new THREE.Group();
  floor3RoofGroup.name = 'roof';
  // White roof slab covering Covered Terrace Porch + Stairwell Penthouse (`X: +1.42 .. +6.08, Z: -0.96 .. +4.78`)
  floor3RoofGroup.add(makeBox(4.68, 0.24, 5.76, whiteWallMat, 3.76, Y3 + penthouseH + 0.12, 1.92, true, true));
  // Covered porch ceiling fascia beams matching Photo 2 & Photo 3
  floor3RoofGroup.add(makeBox(4.66, 0.28, 0.22, whiteWallMat, 3.76, Y3 + penthouseH - 0.1, -0.82, true, true));
  floor3RoofGroup.add(makeBox(0.22, 0.28, 2.2, whiteWallMat, 1.56, Y3 + penthouseH - 0.1, 0.24, true, true));
  // Monumental Dark Graphite-Grey Top Architectural Portal (`X: +1.42 .. +6.16, Y: 8.18 .. 8.52, Z: +4.56 .. +5.54`, Photo 1!)
  floor3RoofGroup.add(makeBox(4.74, 0.34, 0.98, graphiteMat, 3.79, 8.35, 5.05, true, true));
  // Recessed warm LED soffit downlights under top front portal (visible in Photo 1!)
  for (const lx of [2.45, 4.25, 5.35]) {
    const spot = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.016, 16), downlightMat);
    spot.position.set(lx, 8.175, 5.08);
    floor3RoofGroup.add(spot);
  }

  floor3Group.add(floor3RoofGroup);

  return {
    floor3Group,
    floor3RoofGroup,
    level1TowerStonePatch,
    dispose: () => {
      mats.forEach((m) => m.dispose());
    },
  };
}
