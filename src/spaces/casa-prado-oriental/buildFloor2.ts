import * as THREE from 'three';
import {
  createBathGreyTileTexture,
  createCarraraTilePBR,
  createContactShadowTexture,
  createGreyFacadeStonePBR,
  createPlasterNormalTexture,
  createStairMarbleTexture,
  createTerraceWoodPorcelainPBR,
  createTextileTextures,
  createWallArtTextures,
  createWoodTexture,
} from './pbrTextures';

export interface Floor2BuildResult {
  floor2Group: THREE.Group;
  floor2RoofGroup: THREE.Group;
  greyStoneMat: THREE.MeshStandardMaterial;
  terraceWoodMat: THREE.MeshPhysicalMaterial;
  dispose: () => void;
}

interface WallOpeningSpec {
  offset: number;
  width: number;
  bottomY: number;
  topY: number;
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

/** Smooth beveled rounded box in pure Three.js (replaces @react-three/drei RoundedBox) */
function makeRoundedBox(
  w: number,
  h: number,
  d: number,
  radius: number,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  castShadow = true,
  receiveShadow = true
): THREE.Mesh {
  const bevel = Math.min(radius, w * 0.25, h * 0.25, d * 0.25);
  if (bevel < 0.003) {
    return makeBox(w, h, d, mat, x, y, z, castShadow, receiveShadow);
  }
  const rw = Math.max(0.008, w - bevel * 2);
  const rh = Math.max(0.008, h - bevel * 2);
  const r = Math.min(radius, rw * 0.45, rh * 0.45);
  const hw = rw / 2;
  const hh = rh / 2;

  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.008, d - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 5,
  });
  geo.center();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  return mesh;
}

function makeSculptedPillow(
  size: [number, number, number],
  mat: THREE.Material,
  pos: [number, number, number],
  rot: [number, number, number] = [0, 0, 0]
): THREE.Mesh {
  const [w, h, d] = size;
  const g = new THREE.SphereGeometry(0.5, 16, 12);
  g.scale(w, h, d);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const px = p.getX(i);
    const py = p.getY(i);
    const pz = p.getZ(i);
    const edge = Math.min(1, Math.hypot(px / (w * 0.5), py / (h * 0.5)));
    p.setZ(i, pz * (1 - 0.22 * edge * edge));
  }
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, mat);
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.rotation.set(rot[0], rot[1], rot[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function addContactShadow(
  parent: THREE.Object3D,
  pos: [number, number, number],
  size: [number, number],
  tex: THREE.Texture,
  opacity = 0.56
) {
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(pos[0], pos[1] + 0.003, pos[2]);
  parent.add(m);
}

function addWallWithOpenings(
  parent: THREE.Object3D,
  opts: {
    start: [number, number];
    end: [number, number];
    height?: number;
    thickness?: number;
    material: THREE.Material;
    negSideMaterial?: THREE.Material;
    posSideMaterial?: THREE.Material;
    cutCapMaterial: THREE.Material;
    baseboardMaterial?: THREE.Material;
    showNegBaseboard?: boolean;
    showPosBaseboard?: boolean;
    openings?: WallOpeningSpec[];
  }
) {
  const {
    start,
    end,
    height = 2.7,
    thickness = 0.15,
    material,
    negSideMaterial,
    posSideMaterial,
    cutCapMaterial,
    baseboardMaterial,
    showNegBaseboard = true,
    showPosBaseboard = true,
    openings = [],
  } = opts;

  const dx = end[0] - start[0];
  const dz = end[1] - start[1];
  const isAlongX = Math.abs(dx) >= Math.abs(dz);
  const length = Math.hypot(dx, dz);
  const dir = isAlongX ? Math.sign(dx) || 1 : Math.sign(dz) || 1;

  const sorted = [...openings].sort((a, b) => a.offset - b.offset);
  const spans: Array<{ u0: number; u1: number; y0: number; y1: number }> = [];
  const bbSpans: Array<{ u0: number; u1: number }> = [];

  let cursor = 0;
  for (const op of sorted) {
    const opStart = Math.max(0, op.offset - op.width / 2);
    const opEnd = Math.min(length, op.offset + op.width / 2);
    if (opStart > cursor + 0.005) {
      spans.push({ u0: cursor, u1: opStart, y0: 0, y1: height });
      bbSpans.push({ u0: cursor, u1: opStart });
    }
    if (opEnd > opStart + 0.005) {
      if (op.bottomY > 0.01) {
        spans.push({ u0: opStart, u1: opEnd, y0: 0, y1: op.bottomY });
        bbSpans.push({ u0: opStart, u1: opEnd });
      }
      if (op.topY < height - 0.01) {
        spans.push({ u0: opStart, u1: opEnd, y0: op.topY, y1: height });
      }
    }
    cursor = Math.max(cursor, opEnd);
  }
  if (cursor < length - 0.005) {
    spans.push({ u0: cursor, u1: length, y0: 0, y1: height });
    bbSpans.push({ u0: cursor, u1: length });
  }

  const posM = posSideMaterial ?? material;
  const negM = negSideMaterial ?? material;
  const topMats = isAlongX
    ? [material, material, cutCapMaterial, material, posM, negM]
    : [posM, negM, cutCapMaterial, material, material, material];
  const midMats = isAlongX
    ? [material, material, material, material, posM, negM]
    : [posM, negM, material, material, material, material];

  const toPos = (uMid: number, normalOff = 0): [number, number] =>
    isAlongX
      ? [start[0] + dir * uMid, start[1] + normalOff]
      : [start[0] + normalOff, start[1] + dir * uMid];

  for (const s of spans) {
    const wLen = s.u1 - s.u0;
    const wH = s.y1 - s.y0;
    const [wx, wz] = toPos((s.u0 + s.u1) / 2, 0);
    const reachesTop = s.y1 >= height - 0.01;
    const mesh = makeBox(
      isAlongX ? wLen : thickness,
      wH,
      isAlongX ? thickness : wLen,
      reachesTop ? topMats : midMats,
      wx,
      s.y0 + wH / 2,
      wz
    );
    parent.add(mesh);
  }

  if (baseboardMaterial) {
    const bbH = 0.09;
    const bbD = 0.015;
    for (const b of bbSpans) {
      const bLen = b.u1 - b.u0;
      if (bLen < 0.04) continue;
      const uMid = (b.u0 + b.u1) / 2;
      if (showPosBaseboard) {
        const [bx, bz] = toPos(uMid, thickness / 2 + bbD / 2);
        parent.add(
          makeBox(
            isAlongX ? bLen : bbD,
            bbH,
            isAlongX ? bbD : bLen,
            baseboardMaterial,
            bx,
            bbH / 2,
            bz,
            false,
            true
          )
        );
      }
      if (showNegBaseboard) {
        const [bx, bz] = toPos(uMid, -(thickness / 2 + bbD / 2));
        parent.add(
          makeBox(
            isAlongX ? bLen : bbD,
            bbH,
            isAlongX ? bbD : bLen,
            baseboardMaterial,
            bx,
            bbH / 2,
            bz,
            false,
            true
          )
        );
      }
    }
  }
}

function addWoodenDoor(
  parent: THREE.Object3D,
  opts: {
    position: [number, number, number];
    rotationY?: number;
    width?: number;
    height?: number;
    wallThickness?: number;
    openAngle?: number;
    hingeSide?: 'left' | 'right';
    hasLouvers?: boolean;
    woodMaterial: THREE.Material;
    metalMaterial: THREE.Material;
  }
) {
  const {
    position,
    rotationY = 0,
    width = 0.86,
    height = 2.12,
    wallThickness = 0.15,
    openAngle = 0.95,
    hingeSide = 'left',
    hasLouvers = false,
    woodMaterial,
    metalMaterial,
  } = opts;

  const grp = new THREE.Group();
  grp.position.set(position[0], position[1], position[2]);
  grp.rotation.y = rotationY;

  const jambT = 0.036;
  const casingW = 0.072;
  const casingD = 0.018;
  const clearW = width - jambT * 2;
  const leafW = clearW - 0.008;
  const leafH = height - jambT - 0.012;
  const leafT = 0.044;

  grp.add(makeBox(jambT, height, wallThickness + 0.014, woodMaterial, -(width / 2 - jambT / 2), height / 2, 0));
  grp.add(makeBox(jambT, height, wallThickness + 0.014, woodMaterial, width / 2 - jambT / 2, height / 2, 0));
  grp.add(makeBox(width, jambT, wallThickness + 0.014, woodMaterial, 0, height - jambT / 2, 0));

  for (const side of [-1, 1]) {
    const cz = side * (wallThickness / 2 + casingD / 2);
    grp.add(makeBox(casingW, height + casingW, casingD, woodMaterial, -(width / 2 + casingW / 2 - 0.02), (height + casingW) / 2, cz, false));
    grp.add(makeBox(casingW, height + casingW, casingD, woodMaterial, width / 2 + casingW / 2 - 0.02, (height + casingW) / 2, cz, false));
    grp.add(makeBox(width + casingW * 2 - 0.04, casingW, casingD, woodMaterial, 0, height + casingW / 2 - 0.01, cz, false));
  }

  const hingeX = hingeSide === 'left' ? -clearW / 2 : clearW / 2;
  const leafOffsetX = hingeSide === 'left' ? leafW / 2 : -leafW / 2;
  const handleOffsetX = hingeSide === 'left' ? leafW - 0.075 : -(leafW - 0.075);

  const pivot = new THREE.Group();
  pivot.position.set(hingeX, 0.008, wallThickness * 0.22);
  pivot.rotation.y = openAngle;
  pivot.add(makeRoundedBox(leafW, leafH, leafT, 0.005, woodMaterial, leafOffsetX, leafH / 2, 0));

  if (hasLouvers) {
    for (let i = 0; i < 7; i++) {
      const slat = makeBox(leafW * 0.56, 0.014, leafT + 0.012, woodMaterial, leafOffsetX, 0.34 + i * 0.045, 0, false);
      slat.rotation.x = 0.35;
      pivot.add(slat);
    }
  }

  for (const s of [-1, 1]) {
    pivot.add(
      makeBox(
        0.115,
        0.016,
        0.016,
        metalMaterial,
        handleOffsetX + (hingeSide === 'left' ? -0.048 : 0.048),
        0.98,
        s * (leafT / 2 + 0.036),
        false
      )
    );
  }
  grp.add(pivot);
  parent.add(grp);
}

function addWindowAssembly(
  parent: THREE.Object3D,
  opts: {
    position: [number, number, number];
    rotationY?: number;
    width: number;
    height: number;
    frameMat: THREE.Material;
    glassMat: THREE.Material;
    barMat: THREE.Material;
    sillMat: THREE.Material;
    hasSecurityBars?: boolean;
    blindType?: 'none' | 'zebra' | 'rollerCream' | 'leopardDrape' | 'sheerCurtains';
    zebraTexture?: THREE.Texture;
    leopardTexture?: THREE.Texture;
  }
) {
  const {
    position,
    rotationY = 0,
    width,
    height,
    frameMat,
    glassMat,
    barMat,
    sillMat,
    hasSecurityBars = true,
    blindType = 'none',
    zebraTexture,
    leopardTexture,
  } = opts;

  const g = new THREE.Group();
  g.position.set(position[0], position[1], position[2]);
  g.rotation.y = rotationY;

  const frameT = 0.048;
  const frameD = 0.16;

  g.add(makeBox(width + 0.12, 0.04, frameD + 0.08, sillMat, 0, -height / 2 - 0.018, -0.03));
  g.add(makeBox(width, frameT, frameD, frameMat, 0, height / 2 - frameT / 2, 0));
  g.add(makeBox(width, frameT, frameD + 0.02, frameMat, 0, -height / 2 + frameT / 2, 0));
  g.add(makeBox(frameT, height, frameD, frameMat, -width / 2 + frameT / 2, 0, 0));
  g.add(makeBox(frameT, height, frameD, frameMat, width / 2 - frameT / 2, 0, 0));
  g.add(makeBox(0.034, height - frameT * 2, frameD * 0.65, frameMat, 0, 0, 0));

  const glass = new THREE.Mesh(new THREE.PlaneGeometry(width - frameT * 2, height - frameT * 2), glassMat);
  g.add(glass);

  if (hasSecurityBars) {
    const count = Math.max(3, Math.floor(height / 0.22));
    for (let i = 0; i < count; i++) {
      const y = -height / 2 + ((i + 1) / (count + 1)) * height;
      g.add(makeBox(width - frameT * 2, 0.015, 0.015, barMat, 0, y, -0.045));
    }
  }

  if (blindType === 'zebra' && zebraTexture) {
    const drop = height * 0.85;
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(width + 0.04, drop),
      new THREE.MeshStandardMaterial({
        map: zebraTexture,
        roughness: 0.65,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
      })
    );
    plane.position.set(0, height / 2 - drop / 2, 0.1);
    g.add(plane);
  } else if (blindType === 'rollerCream') {
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(width * 0.48, height * 0.62),
      new THREE.MeshStandardMaterial({
        color: '#EAD5B7',
        roughness: 0.75,
        side: THREE.DoubleSide,
        emissive: '#F5DEB8',
        emissiveIntensity: 0.16,
      })
    );
    plane.position.set(0, 0.16, 0.09);
    g.add(plane);
  } else if (blindType === 'leopardDrape' && leopardTexture) {
    const drapeMat = new THREE.MeshStandardMaterial({ map: leopardTexture, roughness: 0.82 });
    for (let i = 0; i < 10; i++) {
      const x = -width / 2 + ((i + 0.5) / 10) * width;
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(width / 20, width / 18, height * 0.72, 10), drapeMat);
      cyl.position.set(x, height * 0.12, 0.11 + (i % 2) * 0.014);
      g.add(cyl);
    }
  } else if (blindType === 'sheerCurtains') {
    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.013, 0.013, width + 0.28, 10),
      new THREE.MeshStandardMaterial({ color: '#8E8B84', metalness: 0.75, roughness: 0.25 })
    );
    rod.rotation.z = Math.PI / 2;
    rod.position.set(0, height / 2 + 0.06, 0.13);
    g.add(rod);
    const curtainMat = new THREE.MeshStandardMaterial({
      color: '#F5E6CC',
      roughness: 0.72,
      emissive: '#FFE4B5',
      emissiveIntensity: 0.18,
    });
    for (let i = 0; i < 16; i++) {
      const u = (i + 0.5) / 16;
      const x = -width / 2 - 0.05 + u * (width + 0.1);
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry((width + 0.18) / 28, (width + 0.22) / 24, height + 0.08, 10),
        curtainMat
      );
      cyl.position.set(x, 0, 0.13 + Math.sin(i * 1.65) * 0.03);
      g.add(cyl);
    }
  }

  parent.add(g);
}

function addCeilingFanLamp(
  parent: THREE.Object3D,
  position: [number, number, number],
  variant: 'blackRing' | 'goldRing' | 'whiteFan' | 'whiteFlush'
) {
  const g = new THREE.Group();
  g.position.set(position[0], position[1], position[2]);

  const diffuserMat = new THREE.MeshStandardMaterial({
    color: '#FFFDF7',
    emissive: '#FFEAC4',
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });

  if (variant === 'whiteFlush') {
    const d = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 24), diffuserMat);
    d.position.y = -0.04;
    g.add(d);
    parent.add(g);
    return;
  }

  const ringColor = variant === 'goldRing' ? '#C99B3B' : variant === 'whiteFan' ? '#F4F4F4' : '#232528';
  const bodyMat = new THREE.MeshStandardMaterial({
    color: ringColor,
    metalness: variant === 'goldRing' ? 0.85 : 0.45,
    roughness: 0.24,
  });
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.18, 10), bodyMat);
  rod.position.y = -0.1;
  g.add(rod);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.1, 24), bodyMat);
  drum.position.y = -0.21;
  g.add(drum);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.19, 0.025, 24), diffuserMat);
  lamp.position.y = -0.265;
  g.add(lamp);
  parent.add(g);
}

/**
 * Pure Three.js Level 2 ("floor-2") spliced onto Piso 1 at `(2.40, 2.70, 0.88)` with `rotation.y = Math.PI`,
 * including all Piso 2 interior rooms + the real Prado Oriental Level 2 front balcony, mustard accents,
 * black railing, and 3-story tower middle section (grey veined stone + mustard band + floor-to-ceiling window).
 */
export function buildFloor2(): Floor2BuildResult {
  const H = 2.7;
  const disposableMats: THREE.Material[] = [];
  const disposableTex: THREE.Texture[] = [];
  const trackMat = <M extends THREE.Material>(m: M): M => {
    disposableMats.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    disposableTex.push(t);
    return t;
  };

  // Textures
  const carraraFront = createCarraraTilePBR(6.3 / 1.2, 3.0 / 1.2);
  const carraraMain = createCarraraTilePBR(8.5 / 1.2, 7.7 / 1.2);
  const greyStone = createGreyFacadeStonePBR(1, 3.2);
  const terraceWood = createTerraceWoodPorcelainPBR(5.5, 5.5);
  const stairTex = trackTex(createStairMarbleTexture());
  const bathGreyTex = trackTex(createBathGreyTileTexture(3, 2));
  const plasterNormal = trackTex(createPlasterNormalTexture(6, 2));
  const contactShadowTex = trackTex(createContactShadowTexture());
  const honeyWood = createWoodTexture('honeyTeak', 1, 2);
  const darkMahogany = createWoodTexture('darkMahogany', 1, 2);
  const lightOak = createWoodTexture('lightOak', 1, 2);
  const textiles = createTextileTextures();
  const wallArt = createWallArtTextures();

  [
    carraraFront.map,
    carraraFront.normalMap,
    carraraFront.roughnessMap,
    carraraMain.map,
    carraraMain.normalMap,
    carraraMain.roughnessMap,
    greyStone.map,
    greyStone.normalMap,
    terraceWood.map,
    terraceWood.normalMap,
    honeyWood.map,
    honeyWood.normalMap,
    darkMahogany.map,
    darkMahogany.normalMap,
    lightOak.map,
    lightOak.normalMap,
    ...Object.values(textiles),
    ...Object.values(wallArt),
  ].forEach((t) => trackTex(t));

  // Materials
  const floorFrontMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: carraraFront.map,
      normalMap: carraraFront.normalMap,
      normalScale: new THREE.Vector2(0.42, 0.42),
      roughnessMap: carraraFront.roughnessMap,
      roughness: 0.28,
      clearcoat: 0.76,
      clearcoatRoughness: 0.12,
    })
  );
  const floorMainMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: carraraMain.map,
      normalMap: carraraMain.normalMap,
      normalScale: new THREE.Vector2(0.42, 0.42),
      roughnessMap: carraraMain.roughnessMap,
      roughness: 0.28,
      clearcoat: 0.76,
      clearcoatRoughness: 0.12,
    })
  );
  const terraceWoodMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: terraceWood.map,
      normalMap: terraceWood.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.44,
      clearcoat: 0.34,
      clearcoatRoughness: 0.28,
    })
  );
  const greyStoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: greyStone.map,
      normalMap: greyStone.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.52,
      metalness: 0.06,
    })
  );
  const baseboardMat = trackMat(
    new THREE.MeshPhysicalMaterial({ color: '#EAE9E3', roughness: 0.24, clearcoat: 0.5 })
  );
  const wallCutCapMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#343941', roughness: 0.82 })
  );
  const whiteWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#F5F3ED',
      normalMap: plasterNormal,
      normalScale: new THREE.Vector2(0.24, 0.24),
      roughness: 0.84,
    })
  );
  const peachWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#DFB188',
      normalMap: plasterNormal,
      normalScale: new THREE.Vector2(0.24, 0.24),
      roughness: 0.82,
    })
  );
  const exteriorFacadeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#F4F3EF',
      normalMap: plasterNormal,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughness: 0.85,
    })
  );
  const facadeGraphiteMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#454A52', roughness: 0.76, metalness: 0.12 })
  );
  const facadeMustardMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#DBA024', roughness: 0.72, metalness: 0.04 })
  );
  const stairMarbleMat = trackMat(
    new THREE.MeshPhysicalMaterial({ map: stairTex, roughness: 0.26, clearcoat: 0.48 })
  );
  const bathGreyTileMat = trackMat(
    new THREE.MeshPhysicalMaterial({ map: bathGreyTex, roughness: 0.24, clearcoat: 0.55 })
  );
  const honeyWoodMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: honeyWood.map,
      normalMap: honeyWood.normalMap,
      roughness: 0.36,
      clearcoat: 0.38,
    })
  );
  const darkMahoganyMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: darkMahogany.map,
      normalMap: darkMahogany.normalMap,
      roughness: 0.3,
      clearcoat: 0.5,
    })
  );
  const lightOakMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: lightOak.map,
      normalMap: lightOak.normalMap,
      roughness: 0.42,
      clearcoat: 0.28,
    })
  );
  const darkHardwareMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#1D2024', roughness: 0.3, metalness: 0.76 })
  );
  const lightWindowFrameMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#E6EAEE', roughness: 0.34, metalness: 0.5 })
  );
  const windowGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#DCEEFF',
      roughness: 0.06,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    })
  );
  const barMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#E8ECEF', roughness: 0.36, metalness: 0.55 })
  );
  const sillMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#E5E1D8', roughness: 0.68 })
  );
  const stainlessMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#DDE3EB', roughness: 0.16, metalness: 0.9 })
  );
  const glassGuardMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#D9ECEF',
      roughness: 0.05,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    })
  );
  const sofaFabricMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textiles.beigeLinen,
      normalMap: textiles.beigeLinenNormal,
      roughness: 0.86,
    })
  );
  const floralPillowMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textiles.floralPillow, roughness: 0.78 })
  );
  const pinkQuiltMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textiles.pinkStripedQuilt,
      normalMap: textiles.quiltNormal,
      roughness: 0.8,
    })
  );
  const navyPlaidMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textiles.navyPlaidQuilt,
      normalMap: textiles.quiltNormal,
      roughness: 0.82,
    })
  );
  const geoPillowMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textiles.geoPillow, roughness: 0.78 })
  );
  const blueToileMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textiles.blueToileQuilt,
      normalMap: textiles.quiltNormal,
      roughness: 0.8,
    })
  );
  const wovenRugMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textiles.wovenRug, roughness: 0.92 })
  );
  const roofCeilingMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#F5F4EE', roughness: 0.86 })
  );
  const roofTraySoffitMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#ECE9E2', roughness: 0.84 })
  );
  const greyCabinetMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#AEB4BC', roughness: 0.42, metalness: 0.08 })
  );
  const chairFabricMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#8E939B', roughness: 0.78 })
  );
  const goldMetalMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#C89B3C', roughness: 0.22, metalness: 0.88 })
  );
  const porcelainWhiteMat = trackMat(
    new THREE.MeshPhysicalMaterial({ color: '#F9FAFB', roughness: 0.14, clearcoat: 0.82 })
  );
  const crispSheetMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#FAF8F5', roughness: 0.78 })
  );
  const darkVanityMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#383A3D', roughness: 0.35, metalness: 0.12 })
  );
  const mirrorMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#E8F0F8', roughness: 0.04, metalness: 0.94 })
  );

  // Root Piso 2 Group positioned in unified House World Space:
  // X_world = 2.40 - x_local, Y_world = 2.70 + y_local, Z_world = 0.88 - z_local
  const floor2Group = new THREE.Group();
  floor2Group.name = 'floor-2';
  floor2Group.position.set(2.4, 2.7, 0.88);
  floor2Group.rotation.y = Math.PI;

  // Mandatory Lopez Spaces anchors on Floor 2
  const entryAnchor = new THREE.Group();
  entryAnchor.name = 'entry';
  entryAnchor.position.set(-1.95, 0, -0.55);
  floor2Group.add(entryAnchor);

  const f2Dests: Array<[string, number, number]> = [
    ['dest-1', -1.45, 1.35], // Sala Familiar
    ['dest-2', -0.35, -2.15], // Estudio
    ['dest-3', 2.65, -1.45], // Habitación Principal
    ['dest-4', 1.65, 1.75], // Walk-in Closet
    ['dest-5', 3.45, 1.75], // Baño Principal
    ['dest-6', 3.65, 3.3], // Baño Secundario
    ['dest-7', 2.95, 5.45], // Habitación 2
    ['dest-8', -0.25, 5.25], // Habitación 3
  ];
  for (const [id, dx, dz] of f2Dests) {
    const d = new THREE.Group();
    d.name = id;
    d.position.set(dx, 0, dz);
    floor2Group.add(d);
  }

  // ==================== 1. FLOOR SLABS ====================
  const slabMatsFront = [
    exteriorFacadeMat,
    exteriorFacadeMat,
    floorFrontMat,
    exteriorFacadeMat,
    exteriorFacadeMat,
    exteriorFacadeMat,
  ];
  const slabMatsMain = [
    exteriorFacadeMat,
    exteriorFacadeMat,
    floorMainMat,
    exteriorFacadeMat,
    exteriorFacadeMat,
    exteriorFacadeMat,
  ];
  floor2Group.add(makeBox(6.3, 0.22, 3.0, slabMatsFront, 1.75, -0.11, -2.3));
  floor2Group.add(makeBox(8.5, 0.22, 7.7, slabMatsMain, 0.65, -0.11, 3.05));
  // West Wing structural deck slab over Marquesina + Kitchen (`x_local: 4.90..7.62` => `X_world: -2.50..-5.22`)
  floor2Group.add(makeBox(2.74, 0.22, 8.95, exteriorFacadeMat, 6.26, -0.11, 0.68));

  // ==================== 2. REAL PRADO ORIENTAL LEVEL 2 FRONT BALCONY & TOWER ====================
  // Front Cantilevered Balcony over Marquesina (`X_world: -5.22 .. +1.58` => `x_local: 0.82 .. 7.62`, `z_local: -3.80 .. -4.64`)
  const balcW = 6.8;
  const balcCx = 4.22; // (0.82 + 7.62) / 2
  // Balcony wood-porcelain floor & dark graphite-grey structural fascia
  floor2Group.add(makeBox(balcW, 0.04, 0.86, terraceWoodMat, balcCx, 0.0, -4.22, false, true));
  floor2Group.add(makeBox(balcW + 0.06, 0.26, 0.9, facadeGraphiteMat, balcCx, -0.12, -4.23, true, true));

  // Mustard-yellow (`#DBA024`) left & right balcony corner pilasters (Photo 1 signature detail!)
  floor2Group.add(makeBox(0.24, 1.02, 0.22, facadeMustardMat, 0.94, 0.52, -4.56, true, true));
  floor2Group.add(makeBox(0.26, 1.02, 0.22, facadeMustardMat, 7.49, 0.52, -4.56, true, true));

  // Black metallic balcony railing (`baranda negra`) + tempered glass panels
  const railSpan = balcW - 0.52;
  floor2Group.add(makeBox(railSpan, 0.045, 0.055, darkHardwareMat, balcCx, 1.0, -4.58));
  floor2Group.add(makeBox(railSpan, 0.035, 0.045, darkHardwareMat, balcCx, 0.14, -4.58));
  floor2Group.add(makeBox(railSpan, 0.82, 0.018, glassGuardMat, balcCx, 0.57, -4.58, false, false));
  for (let px = 1.12; px <= 7.34; px += 1.03) {
    floor2Group.add(makeBox(0.04, 0.96, 0.045, darkHardwareMat, px, 0.51, -4.58));
  }
  // Left & right side return railings of balcony
  floor2Group.add(makeBox(0.045, 0.045, 0.72, darkHardwareMat, 7.56, 1.0, -4.16));
  floor2Group.add(makeBox(0.018, 0.82, 0.72, glassGuardMat, 7.56, 0.57, -4.16, false, false));

  // Left architectural wing wall over Marquesina (`x_local: 4.90..7.62`, front face at `z_local = -3.80`)
  // Keeps Master Bedroom interior untouched while completing the full-width white & graphite facade of Photo 1!
  floor2Group.add(makeBox(2.34, H, 0.18, exteriorFacadeMat, 6.07, H / 2, -3.8, true, true));
  // Far-left stepped white & graphite side return walls (`x_local = 7.24..7.62` => `X_world = -4.84..-5.22`)
  floor2Group.add(makeBox(0.24, H, 1.45, exteriorFacadeMat, 7.18, H / 2, -3.12, true, true));
  floor2Group.add(makeBox(0.36, H + 0.35, 9.6, facadeGraphiteMat, 7.46, (H + 0.35) / 2, 0.38, true, true));

  // Level 2 Middle Section of Right 3-Story Stairwell Tower (`X_world: +3.74..+6.16` => `x_local: -1.34..-3.76`)
  // Stairwell East exterior wall (`x_local = -3.60`)
  floor2Group.add(makeBox(0.18, H, 3.6, exteriorFacadeMat, -3.6, H / 2, -2.55, true, true));
  floor2Group.add(makeBox(0.18, H, 0.65, exteriorFacadeMat, -1.4, H / 2, -4.08, true, true));
  // Far-right monumental dark graphite-grey vertical tower column (`X_world: +5.88..+6.16` => `x_local = -3.62`)
  floor2Group.add(makeBox(0.28, H, 0.84, facadeGraphiteMat, -3.62, H / 2, -4.2, true, true));
  // Vertical mustard-yellow accent strip (`X_world: +3.74..+4.18` => `x_local = -1.55`, `Z_world = +5.24` => `z_local = -4.36`)
  floor2Group.add(makeBox(0.46, H, 0.18, facadeMustardMat, -1.55, H / 2, -4.36, true, true));
  // Vertical grey veined stone cladding panel (`X_world: +4.18..+4.94` => `x_local = -2.16`, `Z_world = +5.33` => `z_local = -4.45`)
  floor2Group.add(makeBox(0.76, H, 0.18, exteriorFacadeMat, -2.16, H / 2, -4.41, true, true)); // crisp white trim backing
  floor2Group.add(makeBox(0.68, H, 0.05, greyStoneMat, -2.16, H / 2, -4.48, true, true));
  // Floor-to-ceiling black-framed window middle section (`X_world: +4.94..+5.86` => `x_local = -3.00`, `Z_world = +5.28` => `z_local = -4.40`)
  floor2Group.add(makeBox(0.05, H, 0.12, darkHardwareMat, -2.565, H / 2, -4.4));
  floor2Group.add(makeBox(0.05, H, 0.12, darkHardwareMat, -3.435, H / 2, -4.4));
  floor2Group.add(makeBox(0.92, 0.045, 0.12, darkHardwareMat, -3.0, 1.35, -4.4));
  floor2Group.add(makeBox(0.92, 0.045, 0.12, darkHardwareMat, -3.0, H - 0.025, -4.4));
  const towerGlassL2 = new THREE.Mesh(new THREE.PlaneGeometry(0.84, H), windowGlassMat);
  towerGlassL2.position.set(-3.0, H / 2, -4.4);
  floor2Group.add(towerGlassL2);

  // ==================== 3. EXTERIOR & INTERIOR WALLS OF PISO 2 ====================
  // Front Facade Wall (Estudio window + Master Bedroom black-framed sliding balcony door!)
  addWallWithOpenings(floor2Group, {
    start: [-1.4, -3.8],
    end: [4.9, -3.8],
    height: H,
    thickness: 0.18,
    material: whiteWallMat,
    negSideMaterial: exteriorFacadeMat,
    posSideMaterial: whiteWallMat,
    cutCapMaterial: wallCutCapMat,
    baseboardMaterial: baseboardMat,
    showNegBaseboard: false,
    showPosBaseboard: true,
    openings: [
      { offset: 1.08, width: 1.65, bottomY: 0.82, topY: 2.26 },
      { offset: 4.35, width: 2.55, bottomY: 0.06, topY: 2.34 },
    ],
  });
  addWindowAssembly(floor2Group, {
    position: [-0.32, 1.54, -3.8],
    rotationY: 0,
    width: 1.65,
    height: 1.44,
    frameMat: darkHardwareMat,
    glassMat: windowGlassMat,
    barMat,
    sillMat,
    hasSecurityBars: false,
    blindType: 'rollerCream',
  });
  // Master Bedroom Front Sliding Balcony Glass Door (visible directly behind the balcony in Photo 1!)
  addWindowAssembly(floor2Group, {
    position: [2.95, 1.2, -3.8],
    rotationY: 0,
    width: 2.55,
    height: 2.28,
    frameMat: darkHardwareMat,
    glassMat: windowGlassMat,
    barMat,
    sillMat,
    hasSecurityBars: false,
    blindType: 'sheerCurtains',
  });

  // Side Exterior Wall (Family Room Window)
  addWallWithOpenings(floor2Group, {
    start: [-3.6, -0.8],
    end: [-3.6, 6.9],
    height: H,
    thickness: 0.18,
    material: whiteWallMat,
    negSideMaterial: exteriorFacadeMat,
    posSideMaterial: whiteWallMat,
    cutCapMaterial: wallCutCapMat,
    baseboardMaterial: baseboardMat,
    showNegBaseboard: false,
    showPosBaseboard: true,
    openings: [{ offset: 1.78, width: 1.56, bottomY: 0.96, topY: 2.18 }],
  });
  addWindowAssembly(floor2Group, {
    position: [-3.6, 1.57, 0.98],
    rotationY: Math.PI / 2,
    width: 1.56,
    height: 1.22,
    frameMat: darkHardwareMat,
    glassMat: windowGlassMat,
    barMat,
    sillMat,
    hasSecurityBars: true,
    blindType: 'zebra',
    zebraTexture: textiles.zebraBlind,
  });

  // Master & Bathrooms West Plumbing Wall
  addWallWithOpenings(floor2Group, {
    start: [4.9, -3.8],
    end: [4.9, 4.02],
    height: H,
    thickness: 0.18,
    material: whiteWallMat,
    negSideMaterial: whiteWallMat,
    posSideMaterial: exteriorFacadeMat,
    cutCapMaterial: wallCutCapMat,
    baseboardMaterial: baseboardMat,
    showNegBaseboard: true,
    showPosBaseboard: false,
    openings: [
      { offset: 1.12, width: 0.62, bottomY: 0.96, topY: 2.16 },
      { offset: 3.66, width: 0.62, bottomY: 0.96, topY: 2.16 },
      { offset: 5.6, width: 0.64, bottomY: 1.72, topY: 2.24 },
      { offset: 7.12, width: 0.64, bottomY: 1.72, topY: 2.24 },
    ],
  });
  addWindowAssembly(floor2Group, {
    position: [4.9, 1.56, -2.68],
    rotationY: -Math.PI / 2,
    width: 0.62,
    height: 1.2,
    frameMat: darkHardwareMat,
    glassMat: windowGlassMat,
    barMat,
    sillMat,
    hasSecurityBars: true,
    blindType: 'sheerCurtains',
  });
  addWindowAssembly(floor2Group, {
    position: [4.9, 1.56, -0.14],
    rotationY: -Math.PI / 2,
    width: 0.62,
    height: 1.2,
    frameMat: darkHardwareMat,
    glassMat: windowGlassMat,
    barMat,
    sillMat,
    hasSecurityBars: true,
    blindType: 'sheerCurtains',
  });
  addWindowAssembly(floor2Group, {
    position: [4.9, 1.98, 1.8],
    rotationY: -Math.PI / 2,
    width: 0.64,
    height: 0.52,
    frameMat: lightWindowFrameMat,
    glassMat: windowGlassMat,
    barMat,
    sillMat,
    hasSecurityBars: true,
  });
  addWindowAssembly(floor2Group, {
    position: [4.9, 1.98, 3.32],
    rotationY: -Math.PI / 2,
    width: 0.64,
    height: 0.52,
    frameMat: lightWindowFrameMat,
    glassMat: windowGlassMat,
    barMat,
    sillMat,
    hasSecurityBars: true,
  });

  // Bedroom 2 Peach Exterior Wall & Rear Exterior Wall
  addWallWithOpenings(floor2Group, {
    start: [4.9, 4.02],
    end: [4.9, 6.9],
    height: H,
    thickness: 0.18,
    material: whiteWallMat,
    negSideMaterial: peachWallMat,
    posSideMaterial: exteriorFacadeMat,
    cutCapMaterial: wallCutCapMat,
    baseboardMaterial: baseboardMat,
    showNegBaseboard: true,
    showPosBaseboard: false,
    openings: [{ offset: 1.63, width: 1.38, bottomY: 1.02, topY: 2.16 }],
  });
  addWindowAssembly(floor2Group, {
    position: [4.9, 1.59, 5.65],
    rotationY: -Math.PI / 2,
    width: 1.38,
    height: 1.14,
    frameMat: lightWindowFrameMat,
    glassMat: windowGlassMat,
    barMat,
    sillMat,
    hasSecurityBars: true,
    blindType: 'zebra',
    zebraTexture: textiles.zebraBlind,
  });

  addWallWithOpenings(floor2Group, {
    start: [-3.6, 6.9],
    end: [4.9, 6.9],
    height: H,
    thickness: 0.18,
    material: whiteWallMat,
    negSideMaterial: whiteWallMat,
    posSideMaterial: exteriorFacadeMat,
    cutCapMaterial: wallCutCapMat,
    baseboardMaterial: baseboardMat,
    showNegBaseboard: true,
    showPosBaseboard: false,
    openings: [
      { offset: 3.72, width: 1.46, bottomY: 1.02, topY: 2.12 },
      { offset: 6.02, width: 1.38, bottomY: 1.04, topY: 2.16 },
    ],
  });
  addWindowAssembly(floor2Group, {
    position: [0.12, 1.57, 6.9],
    rotationY: Math.PI,
    width: 1.46,
    height: 1.1,
    frameMat: lightWindowFrameMat,
    glassMat: windowGlassMat,
    barMat,
    sillMat,
    hasSecurityBars: true,
    blindType: 'leopardDrape',
    leopardTexture: textiles.leopardDrape,
  });
  addWindowAssembly(floor2Group, {
    position: [2.42, 1.6, 6.9],
    rotationY: Math.PI,
    width: 1.38,
    height: 1.12,
    frameMat: lightWindowFrameMat,
    glassMat: windowGlassMat,
    barMat,
    sillMat,
    hasSecurityBars: true,
    blindType: 'zebra',
    zebraTexture: textiles.zebraBlind,
  });
  // Close West Wing rear & side exterior walls cleanly (`x_local: 4.9..7.62, z_local = 5.15`)
  floor2Group.add(makeBox(2.6, H, 0.18, exteriorFacadeMat, 6.2, H / 2, 5.1, true, true));

  // Interior Partitions & Honey-Teak Doors
  addWallWithOpenings(floor2Group, {
    start: [-1.4, -3.8],
    end: [-1.4, -0.8],
    height: H,
    thickness: 0.14,
    material: whiteWallMat,
    cutCapMaterial: wallCutCapMat,
    baseboardMaterial: baseboardMat,
  });
  addWallWithOpenings(floor2Group, {
    start: [0.76, -3.8],
    end: [0.76, 2.62],
    height: H,
    thickness: 0.15,
    material: whiteWallMat,
    cutCapMaterial: wallCutCapMat,
    baseboardMaterial: baseboardMat,
    openings: [{ offset: 3.52, width: 0.88, bottomY: 0, topY: 2.12 }],
  });
  addWoodenDoor(floor2Group, {
    position: [0.76, 0, -0.28],
    rotationY: Math.PI / 2,
    width: 0.88,
    wallThickness: 0.15,
    hingeSide: 'left',
    openAngle: 1.22,
    woodMaterial: honeyWoodMat,
    metalMaterial: darkHardwareMat,
  });

  addWallWithOpenings(floor2Group, {
    start: [0.76, 0.96],
    end: [4.9, 0.96],
    height: H,
    thickness: 0.14,
    material: whiteWallMat,
    cutCapMaterial: wallCutCapMat,
    baseboardMaterial: baseboardMat,
    showPosBaseboard: false,
    openings: [
      { offset: 0.88, width: 0.8, bottomY: 0, topY: 2.12 },
      { offset: 1.96, width: 0.8, bottomY: 0, topY: 2.12 },
    ],
  });
  addWoodenDoor(floor2Group, {
    position: [1.64, 0, 0.96],
    width: 0.8,
    wallThickness: 0.14,
    hingeSide: 'right',
    openAngle: -1.22,
    woodMaterial: honeyWoodMat,
    metalMaterial: darkHardwareMat,
  });
  addWoodenDoor(floor2Group, {
    position: [2.72, 0, 0.96],
    width: 0.8,
    wallThickness: 0.14,
    hingeSide: 'left',
    openAngle: 1.15,
    woodMaterial: honeyWoodMat,
    metalMaterial: darkHardwareMat,
  });

  addWallWithOpenings(floor2Group, {
    start: [2.36, 0.96],
    end: [2.36, 2.62],
    height: H,
    thickness: 0.13,
    material: whiteWallMat,
    cutCapMaterial: wallCutCapMat,
  });
  addWallWithOpenings(floor2Group, {
    start: [0.76, 2.62],
    end: [4.9, 2.62],
    height: H,
    thickness: 0.14,
    material: whiteWallMat,
    negSideMaterial: whiteWallMat,
    posSideMaterial: peachWallMat,
    cutCapMaterial: wallCutCapMat,
    baseboardMaterial: baseboardMat,
    showNegBaseboard: false,
    showPosBaseboard: true,
  });
  addWallWithOpenings(floor2Group, {
    start: [-3.6, 3.6],
    end: [2.92, 3.6],
    height: H,
    thickness: 0.15,
    material: whiteWallMat,
    negSideMaterial: peachWallMat,
    posSideMaterial: whiteWallMat,
    cutCapMaterial: wallCutCapMat,
    baseboardMaterial: baseboardMat,
    openings: [
      { offset: 4.78, width: 0.84, bottomY: 0, topY: 2.12 },
      { offset: 5.96, width: 0.84, bottomY: 0, topY: 2.12 },
    ],
  });
  addWoodenDoor(floor2Group, {
    position: [1.18, 0, 3.6],
    width: 0.84,
    wallThickness: 0.15,
    hingeSide: 'right',
    openAngle: -1.35,
    woodMaterial: honeyWoodMat,
    metalMaterial: darkHardwareMat,
  });
  addWoodenDoor(floor2Group, {
    position: [2.36, 0, 3.6],
    width: 0.84,
    wallThickness: 0.15,
    hingeSide: 'left',
    openAngle: 1.25,
    woodMaterial: honeyWoodMat,
    metalMaterial: darkHardwareMat,
  });

  addWallWithOpenings(floor2Group, {
    start: [2.92, 2.62],
    end: [2.92, 4.02],
    height: H,
    thickness: 0.14,
    material: whiteWallMat,
    negSideMaterial: peachWallMat,
    posSideMaterial: whiteWallMat,
    cutCapMaterial: wallCutCapMat,
    baseboardMaterial: baseboardMat,
    showPosBaseboard: false,
    openings: [{ offset: 0.5, width: 0.78, bottomY: 0, topY: 2.12 }],
  });
  addWoodenDoor(floor2Group, {
    position: [2.92, 0, 3.12],
    rotationY: Math.PI / 2,
    width: 0.78,
    wallThickness: 0.14,
    hingeSide: 'left',
    openAngle: 1.12,
    woodMaterial: honeyWoodMat,
    metalMaterial: darkHardwareMat,
  });

  addWallWithOpenings(floor2Group, {
    start: [2.92, 4.02],
    end: [4.9, 4.02],
    height: H,
    thickness: 0.14,
    material: whiteWallMat,
    cutCapMaterial: wallCutCapMat,
    baseboardMaterial: baseboardMat,
    showNegBaseboard: false,
    showPosBaseboard: true,
  });
  addWallWithOpenings(floor2Group, {
    start: [1.84, 3.6],
    end: [1.84, 4.12],
    height: H,
    thickness: 0.14,
    material: whiteWallMat,
    cutCapMaterial: wallCutCapMat,
    baseboardMaterial: baseboardMat,
  });
  addWallWithOpenings(floor2Group, {
    start: [1.52, 4.12],
    end: [1.84, 4.12],
    height: H,
    thickness: 0.14,
    material: whiteWallMat,
    cutCapMaterial: wallCutCapMat,
    baseboardMaterial: baseboardMat,
  });
  addWallWithOpenings(floor2Group, {
    start: [1.52, 4.12],
    end: [1.52, 6.9],
    height: H,
    thickness: 0.14,
    material: whiteWallMat,
    cutCapMaterial: wallCutCapMat,
    baseboardMaterial: baseboardMat,
  });
  addWallWithOpenings(floor2Group, {
    start: [-2.18, 3.6],
    end: [-2.18, 6.9],
    height: H,
    thickness: 0.14,
    material: whiteWallMat,
    cutCapMaterial: wallCutCapMat,
    baseboardMaterial: baseboardMat,
    showNegBaseboard: false,
    showPosBaseboard: true,
    openings: [{ offset: 1.58, width: 0.82, bottomY: 0, topY: 2.12 }],
  });
  addWoodenDoor(floor2Group, {
    position: [-2.18, 0, 5.18],
    rotationY: Math.PI / 2,
    width: 0.82,
    wallThickness: 0.14,
    hingeSide: 'left',
    openAngle: 0.05,
    hasLouvers: true,
    woodMaterial: honeyWoodMat,
    metalMaterial: darkHardwareMat,
  });

  // ==================== 4. STAIRWELL FLIGHT 2A & ESTUDIO FURNITURE ====================
  // Flight 2A ascending from Piso 2 toward Piso 3 half-landing (`x_local = -3.05, z_local: -1.02 .. -3.44`)
  for (let i = 0; i < 8; i++) {
    const z = -1.02 - i * 0.31;
    const yTop = (i + 1) * 0.175;
    floor2Group.add(makeBox(0.98, 0.175, 0.32, stairMarbleMat, -3.05, yTop - 0.088, z));
  }
  const soffit2A = makeBox(0.98, 0.12, 2.85, whiteWallMat, -3.05, 0.56, -2.1, false, true);
  soffit2A.rotation.x = 0.51;
  floor2Group.add(soffit2A);
  // Flight 2A half-landing at `y_local = +1.40, z_local = -3.88` + return Flight 2B up to Level 3 (`y_local = +2.82`)!
  floor2Group.add(makeBox(2.12, 0.16, 0.92, stairMarbleMat, -2.48, 1.32, -3.88));
  for (let i = 0; i < 8; i++) {
    const z = -3.42 + (i + 0.5) * 0.32;
    const yTop = 1.4 + (i + 1) * 0.178;
    floor2Group.add(makeBox(0.98, 0.19, 0.33, stairMarbleMat, -1.93, yTop - 0.095, z));
  }
  const soffit2B = makeBox(0.98, 0.12, 2.75, whiteWallMat, -1.93, 1.98, -2.14, false, true);
  soffit2B.rotation.x = -0.5;
  floor2Group.add(soffit2B);

  // Stainless handrail & frameless glass balustrade behind loveseat
  const rail2A = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 2.6, 12), stainlessMat);
  rail2A.position.set(-2.56, 1.22, -2.05);
  rail2A.rotation.x = 0.51;
  floor2Group.add(rail2A);
  floor2Group.add(makeBox(0.92, 0.96, 0.016, glassGuardMat, -3.06, 0.48, -0.8, false, false));

  // Estudio Desk, Shelving, Bookcase & Ergonomic Rolling Chair
  floor2Group.add(makeBox(0.6, 0.76, 0.045, honeyWoodMat, -1.02, 0.38, -0.94));
  floor2Group.add(makeRoundedBox(0.62, 0.042, 2.8, 0.006, honeyWoodMat, -1.01, 0.76, -2.32));
  floor2Group.add(makeBox(0.56, 0.15, 2.66, greyCabinetMat, -1.02, 0.66, -2.28));
  floor2Group.add(makeBox(1.08, 0.036, 0.44, honeyWoodMat, -0.22, 0.45, -3.5));
  floor2Group.add(makeBox(1.04, 0.42, 0.4, greyCabinetMat, -0.22, 0.22, -3.51));
  floor2Group.add(makeBox(0.19, 0.035, 2.65, honeyWoodMat, -1.2, 1.38, -2.24));
  floor2Group.add(makeBox(0.38, 0.56, 2.66, honeyWoodMat, -1.12, 2.1, -2.24));
  floor2Group.add(makeBox(0.02, 0.53, 1.72, greyCabinetMat, -0.925, 2.1, -2.62));
  // Bookcase on X = +0.54
  const bookcase = new THREE.Group();
  bookcase.position.set(0.54, 0, -2.28);
  bookcase.add(makeBox(0.38, 2.38, 0.04, honeyWoodMat, 0, 1.19, 1.38));
  bookcase.add(makeBox(0.38, 2.38, 0.04, honeyWoodMat, 0, 1.19, -1.38));
  bookcase.add(makeBox(0.03, 2.38, 2.76, honeyWoodMat, 0.17, 1.19, 0));
  for (const sy of [0.48, 0.94, 1.4, 1.88, 2.36]) {
    bookcase.add(makeBox(0.38, 0.032, 2.76, honeyWoodMat, 0, sy, 0));
  }
  bookcase.add(makeBox(0.02, 0.43, 2.7, greyCabinetMat, -0.185, 0.25, 0));
  const bookCols = ['#C84B31', '#2D4263', '#E0A96D', '#3E7C59', '#5C3D2E', '#3A6B88'];
  [0.51, 0.97, 1.43, 1.91].forEach((sy, si) => {
    [-1.08, -0.82, -0.4, 0.22, 0.48, 0.92].forEach((bz, bi) => {
      const bm = trackMat(
        new THREE.MeshStandardMaterial({ color: bookCols[(si + bi) % bookCols.length], roughness: 0.62 })
      );
      bookcase.add(makeBox(0.24, 0.24, 0.055, bm, -0.02, sy + 0.12, bz));
    });
  });
  floor2Group.add(bookcase);
  // Study Chair
  const chair = new THREE.Group();
  chair.position.set(-0.3, 0, -2.02);
  chair.rotation.y = -1.35;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.36, 10), darkHardwareMat);
  stem.position.y = 0.22;
  chair.add(stem);
  chair.add(makeRoundedBox(0.48, 0.075, 0.48, 0.025, chairFabricMat, 0, 0.44, 0));
  chair.add(makeRoundedBox(0.44, 0.56, 0.045, 0.02, chairFabricMat, 0, 0.76, -0.21));
  floor2Group.add(chair);

  // ==================== 5. SALA FAMILIAR & PASILLO ====================
  floor2Group.add(makeRoundedBox(1.82, 0.012, 1.32, 0.004, wovenRugMat, -1.72, 0.006, 1.62, false, true));
  // 3-seater Beige Sofa (+Z Peach Wall)
  addContactShadow(floor2Group, [-1.68, 0, 3.06], [2.35, 1.12], contactShadowTex, 0.6);
  const sofa3 = new THREE.Group();
  sofa3.position.set(-1.68, 0, 3.06);
  sofa3.rotation.y = Math.PI;
  sofa3.add(makeRoundedBox(2.16, 0.22, 0.92, 0.04, sofaFabricMat, 0, 0.22, 0));
  sofa3.add(makeRoundedBox(2.16, 0.68, 0.18, 0.045, sofaFabricMat, 0, 0.54, -0.37));
  sofa3.add(makeRoundedBox(0.2, 0.52, 0.9, 0.05, sofaFabricMat, -0.98, 0.44, 0.01));
  sofa3.add(makeRoundedBox(0.2, 0.52, 0.9, 0.05, sofaFabricMat, 0.98, 0.44, 0.01));
  for (const cx of [-0.59, 0, 0.59]) {
    sofa3.add(makeRoundedBox(0.58, 0.15, 0.7, 0.045, sofaFabricMat, cx, 0.39, 0.06));
    sofa3.add(makeRoundedBox(0.59, 0.42, 0.17, 0.055, sofaFabricMat, cx, 0.66, -0.22));
  }
  [
    { x: -0.76, ry: 0.4, floral: true },
    { x: -0.42, ry: 0.12, floral: false },
    { x: 0.0, ry: -0.15, floral: true },
    { x: 0.44, ry: -0.1, floral: false },
    { x: 0.74, ry: -0.35, floral: true },
  ].forEach((p) => {
    sofa3.add(
      makeSculptedPillow([0.38, 0.35, 0.15], p.floral ? floralPillowMat : sofaFabricMat, [p.x, 0.58, -0.04], [
        0.18,
        p.ry,
        0.08,
      ])
    );
  });
  floor2Group.add(sofa3);

  // "God is my REFUGE - PSALM 46" framed sign
  const signGrp = new THREE.Group();
  signGrp.position.set(-1.68, 1.82, 3.51);
  signGrp.rotation.y = Math.PI;
  signGrp.add(makeBox(1.18, 0.52, 0.034, darkHardwareMat, 0, 0, 0));
  const signPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 0.44),
    trackMat(new THREE.MeshStandardMaterial({ map: wallArt.refugeSign, roughness: 0.62 }))
  );
  signPlane.position.z = 0.019;
  signGrp.add(signPlane);
  floor2Group.add(signGrp);

  // 2-seater Loveseat (-X Window Wall)
  addContactShadow(floor2Group, [-3.04, 0, 0.72], [1.1, 1.85], contactShadowTex, 0.58);
  const sofa2 = new THREE.Group();
  sofa2.position.set(-3.04, 0, 0.72);
  sofa2.rotation.y = Math.PI / 2;
  sofa2.add(makeRoundedBox(1.66, 0.22, 0.9, 0.04, sofaFabricMat, 0, 0.22, 0));
  sofa2.add(makeRoundedBox(1.66, 0.68, 0.18, 0.045, sofaFabricMat, 0, 0.54, -0.36));
  sofa2.add(makeRoundedBox(0.2, 0.52, 0.88, 0.05, sofaFabricMat, -0.73, 0.44, 0.01));
  sofa2.add(makeRoundedBox(0.2, 0.52, 0.88, 0.05, sofaFabricMat, 0.73, 0.44, 0.01));
  for (const cx of [-0.31, 0.31]) {
    sofa2.add(makeRoundedBox(0.62, 0.15, 0.68, 0.045, sofaFabricMat, cx, 0.39, 0.05));
    sofa2.add(makeRoundedBox(0.62, 0.42, 0.17, 0.055, sofaFabricMat, cx, 0.66, -0.21));
  }
  [-0.44, 0.0, 0.44].forEach((px, i) => {
    sofa2.add(makeSculptedPillow([0.38, 0.35, 0.15], sofaFabricMat, [px, 0.58, -0.04], [0.2, (1 - i) * 0.25, 0.08]));
  });
  floor2Group.add(sofa2);

  // Solid Wood Coffee Table & Floral Vase + Keyboard Piano
  const cTable = new THREE.Group();
  cTable.position.set(-1.72, 0.01, 1.52);
  cTable.add(makeRoundedBox(0.96, 0.048, 0.62, 0.008, honeyWoodMat, 0, 0.44, 0));
  cTable.add(makeBox(0.88, 0.035, 0.54, honeyWoodMat, 0, 0.11, 0));
  for (const [lx, lz] of [
    [-0.42, -0.25],
    [0.42, -0.25],
    [-0.42, 0.25],
    [0.42, 0.25],
  ]) {
    cTable.add(makeBox(0.065, 0.44, 0.065, honeyWoodMat, lx, 0.22, lz));
  }
  const vase = new THREE.Mesh(
    new THREE.SphereGeometry(0.072, 14, 10),
    trackMat(new THREE.MeshPhysicalMaterial({ color: '#DCA392', roughness: 0.28, clearcoat: 0.6 }))
  );
  vase.position.set(-0.24, 0.53, 0.14);
  cTable.add(vase);
  const bouquet = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), crispSheetMat);
  bouquet.position.set(-0.24, 0.62, 0.14);
  cTable.add(bouquet);
  floor2Group.add(cTable);

  const piano = new THREE.Group();
  piano.position.set(-3.06, 0, 2.75);
  piano.rotation.y = 1.38;
  piano.add(makeBox(0.04, 0.7, 0.3, honeyWoodMat, -0.36, 0.35, 0));
  piano.add(makeBox(0.04, 0.7, 0.3, honeyWoodMat, 0.36, 0.35, 0));
  piano.add(makeRoundedBox(0.96, 0.085, 0.34, 0.014, darkHardwareMat, 0, 0.73, 0));
  piano.add(makeBox(0.82, 0.018, 0.13, crispSheetMat, 0, 0.776, 0.075));
  floor2Group.add(piano);

  // ==================== 6. MASTER SUITE (KING BED, VANITY, WALK-IN CLOSET, MASTER BATH) ====================
  addContactShadow(floor2Group, [3.82, 0, -1.42], [2.3, 2.15], contactShadowTex, 0.65);
  const kingBed = new THREE.Group();
  kingBed.position.set(3.82, 0, -1.42);
  kingBed.rotation.y = -Math.PI / 2;
  kingBed.add(makeBox(1.86, 0.22, 2.04, darkMahoganyMat, 0, 0.26, 0));
  kingBed.add(makeRoundedBox(1.92, 1.15, 0.085, 0.025, darkMahoganyMat, 0, 0.68, -1.0));
  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), darkMahoganyMat);
  crown.scale.set(1.5, 0.85, 0.24);
  crown.position.set(0, 1.3, -1.0);
  kingBed.add(crown);
  kingBed.add(makeRoundedBox(1.9, 0.56, 0.075, 0.025, darkMahoganyMat, 0, 0.33, 1.02));
  kingBed.add(makeRoundedBox(1.84, 0.26, 1.94, 0.05, crispSheetMat, 0, 0.43, 0));
  kingBed.add(makeRoundedBox(1.9, 0.29, 1.62, 0.065, pinkQuiltMat, 0, 0.49, 0.19));
  for (const px of [-0.46, 0.46]) {
    kingBed.add(makeSculptedPillow([0.66, 0.42, 0.15], pinkQuiltMat, [px, 0.66, -0.72], [Math.PI / 2 - 0.18, 0, 0]));
  }
  floor2Group.add(kingBed);

  // Nightstands & Vanity Dresser
  floor2Group.add(makeRoundedBox(0.48, 0.54, 0.46, 0.015, darkMahoganyMat, 4.54, 0.27, -2.72));
  floor2Group.add(makeRoundedBox(0.48, 0.54, 0.46, 0.015, darkMahoganyMat, 4.54, 0.27, -0.1));
  const dresser = new THREE.Group();
  dresser.position.set(1.22, 0, -2.02);
  dresser.rotation.y = Math.PI / 2;
  dresser.add(makeRoundedBox(1.46, 0.76, 0.48, 0.025, darkMahoganyMat, 0, 0.38, 0));
  dresser.add(makeRoundedBox(1.04, 0.88, 0.05, 0.02, darkMahoganyMat, 0, 1.22, -0.18));
  const mir = new THREE.Mesh(new THREE.CircleGeometry(0.4, 24), mirrorMat);
  mir.position.set(0, 1.24, -0.15);
  dresser.add(mir);
  floor2Group.add(dresser);

  // Walk-in Closet shelving & hanging clothes
  floor2Group.add(makeRoundedBox(0.56, 1.05, 0.46, 0.01, lightOakMat, 2.02, 0.525, 2.3));
  floor2Group.add(makeBox(1.38, 0.036, 0.46, lightOakMat, 1.62, 1.98, 2.3));
  floor2Group.add(makeBox(0.38, 1.94, 0.82, porcelainWhiteMat, 1.12, 0.98, 1.56));
  ['#E85D75', '#F5F3EE', '#282A2E', '#F2A65A', '#6B9AC4', '#D72638'].forEach((col, idx) => {
    const gm = trackMat(new THREE.MeshStandardMaterial({ color: col, roughness: 0.78 }));
    floor2Group.add(makeRoundedBox(0.06, 0.84, 0.38, 0.015, gm, 1.18 + idx * 0.09, 1.42, 2.28));
  });

  // Master Bathroom (Grey marble tiles, dark vanity, gold shower tower, glass screen)
  floor2Group.add(makeBox(0.02, 2.7, 1.48, bathGreyTileMat, 2.44, 1.35, 1.8));
  floor2Group.add(makeBox(2.46, 2.7, 0.02, bathGreyTileMat, 3.66, 1.35, 2.53));
  floor2Group.add(makeRoundedBox(0.52, 0.56, 0.64, 0.015, darkVanityMat, 2.72, 0.48, 1.38));
  floor2Group.add(makeRoundedBox(0.55, 0.07, 0.67, 0.01, porcelainWhiteMat, 2.73, 0.79, 1.38));
  floor2Group.add(makeBox(0.16, 0.68, 0.62, darkVanityMat, 2.54, 1.46, 1.38));
  floor2Group.add(makeRoundedBox(0.56, 0.41, 0.37, 0.025, porcelainWhiteMat, 2.82, 0.205, 2.04));
  floor2Group.add(makeRoundedBox(0.19, 0.42, 0.37, 0.02, porcelainWhiteMat, 2.58, 0.58, 2.04));
  floor2Group.add(makeBox(0.016, 2.04, 0.98, glassGuardMat, 3.62, 1.02, 2.02, false, false));
  floor2Group.add(makeBox(0.16, 1.06, 0.04, goldMetalMat, 3.88, 1.48, 2.46));
  floor2Group.add(makeBox(0.16, 0.03, 0.42, goldMetalMat, 3.88, 2.02, 2.28));

  // ==================== 7. SECONDARY BATHROOM + BEDROOM 2 + BEDROOM 3 ====================
  // Shared Bathroom
  floor2Group.add(makeBox(1.92, 2.7, 0.02, bathGreyTileMat, 3.92, 1.35, 2.68));
  floor2Group.add(makeBox(1.92, 2.7, 0.02, bathGreyTileMat, 3.92, 1.35, 3.96));
  floor2Group.add(makeRoundedBox(0.56, 0.56, 0.46, 0.015, darkVanityMat, 3.32, 0.46, 2.94));
  floor2Group.add(makeRoundedBox(0.58, 0.065, 0.48, 0.01, porcelainWhiteMat, 3.32, 0.77, 2.94));
  floor2Group.add(makeRoundedBox(0.36, 0.4, 0.54, 0.025, porcelainWhiteMat, 3.94, 0.2, 3.02));
  floor2Group.add(makeBox(0.016, 2.0, 0.88, glassGuardMat, 4.28, 1.0, 3.12, false, false));

  // Bedroom 2 (Honey-wood bed + navy plaid quilt + study desk)
  addContactShadow(floor2Group, [2.42, 0, 5.82], [1.65, 2.15], contactShadowTex, 0.6);
  const bed2 = new THREE.Group();
  bed2.position.set(2.42, 0, 5.82);
  bed2.add(makeBox(1.44, 0.22, 1.94, honeyWoodMat, 0, 0.24, 0));
  bed2.add(makeRoundedBox(1.48, 1.02, 0.065, 0.015, honeyWoodMat, 0, 0.54, 0.96));
  bed2.add(makeRoundedBox(1.38, 0.22, 1.84, 0.04, crispSheetMat, 0, 0.41, 0));
  bed2.add(makeRoundedBox(1.44, 0.25, 1.56, 0.055, navyPlaidMat, 0, 0.46, -0.15));
  for (const px of [-0.34, 0.34]) {
    bed2.add(makeSculptedPillow([0.56, 0.36, 0.14], geoPillowMat, [px, 0.62, 0.68], [Math.PI / 2 + 0.16, 0, 0]));
  }
  floor2Group.add(bed2);
  floor2Group.add(makeRoundedBox(0.56, 0.04, 1.48, 0.008, honeyWoodMat, 4.54, 0.75, 4.98));
  floor2Group.add(makeBox(0.54, 0.74, 0.04, honeyWoodMat, 4.54, 0.37, 4.28));
  floor2Group.add(makeBox(0.54, 0.74, 0.04, honeyWoodMat, 4.54, 0.37, 5.68));

  // Bedroom 3 (Mahogany bed + blue toile quilt + white desk + A/C)
  addContactShadow(floor2Group, [0.46, 0, 5.48], [2.15, 1.75], contactShadowTex, 0.6);
  const bed3 = new THREE.Group();
  bed3.position.set(0.46, 0, 5.48);
  bed3.rotation.y = -Math.PI / 2;
  bed3.add(makeBox(1.52, 0.22, 1.96, darkMahoganyMat, 0, 0.24, 0));
  bed3.add(makeRoundedBox(1.56, 0.96, 0.065, 0.015, darkMahoganyMat, 0, 0.5, -0.96));
  bed3.add(makeRoundedBox(1.46, 0.22, 1.86, 0.04, crispSheetMat, 0, 0.41, 0));
  bed3.add(makeRoundedBox(1.52, 0.26, 1.6, 0.055, blueToileMat, 0, 0.46, 0.16));
  bed3.add(makeSculptedPillow([0.62, 0.38, 0.14], crispSheetMat, [-0.34, 0.62, -0.68], [Math.PI / 2 - 0.16, 0, 0]));
  bed3.add(makeSculptedPillow([0.62, 0.38, 0.14], blueToileMat, [0.34, 0.62, -0.68], [Math.PI / 2 - 0.16, 0, 0]));
  floor2Group.add(bed3);
  floor2Group.add(makeRoundedBox(0.46, 0.56, 0.44, 0.012, darkMahoganyMat, 1.22, 0.28, 4.42));
  floor2Group.add(makeRoundedBox(0.68, 1.24, 0.48, 0.015, darkMahoganyMat, -1.76, 0.62, 6.52));
  floor2Group.add(makeRoundedBox(1.18, 0.035, 0.58, 0.006, porcelainWhiteMat, -0.86, 0.74, 4.04));
  floor2Group.add(makeRoundedBox(0.86, 0.27, 0.21, 0.03, porcelainWhiteMat, 0.12, 2.34, 6.75));

  // ==================== 8. MANDATORY LOPEZ SPACES CEILING: name="roof" ====================
  const floor2RoofGroup = new THREE.Group();
  floor2RoofGroup.name = 'roof';
  // Ceiling slabs leaving Stairwell shaft (`x_local: -3.60..-1.40, z_local: -0.80..-4.40`) open to Level 3!
  floor2RoofGroup.add(makeBox(6.52, 0.14, 3.22, roofCeilingMat, 1.75, H + 0.06, -2.3));
  floor2RoofGroup.add(makeBox(8.72, 0.14, 7.92, roofCeilingMat, 0.65, H + 0.06, 3.05));
  // Cantilevered Balcony Canopy / Visor over Front Balcony with Dark Graphite-Grey Fascia (Photo 1!)
  floor2RoofGroup.add(makeBox(6.78, 0.16, 0.96, roofCeilingMat, 4.21, H + 0.06, -4.22));
  floor2RoofGroup.add(makeBox(6.84, 0.26, 0.12, facadeGraphiteMat, 4.21, H + 0.1, -4.68));
  floor2RoofGroup.add(makeBox(0.12, 0.26, 0.98, facadeGraphiteMat, 0.84, H + 0.1, -4.22));
  floor2RoofGroup.add(makeBox(0.12, 0.26, 0.98, facadeGraphiteMat, 7.58, H + 0.1, -4.22));

  // Family Room Recessed Drywall Tray Ceiling & Ceiling Fan Lamps
  floor2RoofGroup.add(makeBox(4.36, 0.2, 0.54, roofTraySoffitMat, -1.42, H - 0.1, -0.52));
  floor2RoofGroup.add(makeBox(4.36, 0.2, 0.54, roofTraySoffitMat, -1.42, H - 0.1, 3.3));
  floor2RoofGroup.add(makeBox(0.54, 0.2, 3.28, roofTraySoffitMat, -3.3, H - 0.1, 1.39));
  floor2RoofGroup.add(makeBox(0.54, 0.2, 3.28, roofTraySoffitMat, 0.45, H - 0.1, 1.39));

  addCeilingFanLamp(floor2RoofGroup, [-1.52, H, 1.38], 'blackRing');
  addCeilingFanLamp(floor2RoofGroup, [-0.32, H, -2.28], 'whiteFan');
  addCeilingFanLamp(floor2RoofGroup, [2.86, H, -1.42], 'goldRing');
  addCeilingFanLamp(floor2RoofGroup, [3.18, H, 5.38], 'goldRing');
  addCeilingFanLamp(floor2RoofGroup, [-0.28, H, 5.28], 'whiteFlush');

  floor2Group.add(floor2RoofGroup);

  return {
    floor2Group,
    floor2RoofGroup,
    greyStoneMat,
    terraceWoodMat,
    dispose: () => {
      disposableMats.forEach((m) => m.dispose());
      disposableTex.forEach((t) => t.dispose());
    },
  };
}
