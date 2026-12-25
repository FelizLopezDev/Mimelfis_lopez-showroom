import * as THREE from 'three';
import { ROOMS } from './floorPlanData';
import type { MaterialLibrary } from './materials';

function addBox(
  parent: THREE.Object3D,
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
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  return mesh;
}

/** Smooth rounded cushion / upholstered volume via beveled ExtrudeGeometry */
function makeRoundedBox(
  w: number,
  h: number,
  d: number,
  radius: number,
  bevel: number,
  mat: THREE.Material
): THREE.Mesh {
  const rw = Math.max(0.01, w - bevel * 2);
  const rh = Math.max(0.01, h - bevel * 2);
  const r = Math.min(radius, rw * 0.45, rh * 0.45);
  const shape = new THREE.Shape();
  const hw = rw / 2;
  const hh = rh / 2;
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const depth = Math.max(0.01, d - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 6,
  });
  geo.center();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Soft organic plump throw pillow */
function makePillow(w: number, h: number, d: number, mat: THREE.Material): THREE.Mesh {
  const geo = new THREE.SphereGeometry(0.5, 16, 12);
  geo.scale(w, h, d);
  // Subtle pillow puff pinch on edges
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const edgeFactor = Math.min(1, Math.hypot(x / (w * 0.5), y / (h * 0.5)));
    pos.setZ(i, z * (1 - 0.14 * edgeFactor * edgeFactor));
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Grounded contact shadow decal */
function addContactShadow(parent: THREE.Object3D, mats: MaterialLibrary, w: number, d: number, x: number, z: number) {
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mats.contactShadow);
  disc.rotation.x = -Math.PI / 2;
  disc.position.set(x, 0.004, z);
  parent.add(disc);
}

/** Organic lush potted plant (multiple curved leaves & Lathe ceramic pot) */
function buildPottedPlant(
  mats: MaterialLibrary,
  opts: {
    potMat: THREE.Material;
    potR?: number;
    potH?: number;
    style?: 'pothos' | 'bamboo' | 'snake' | 'croton' | 'herb';
    saucer?: THREE.Material;
    seed?: number;
  }
): THREE.Group {
  const g = new THREE.Group();
  const pr = opts.potR ?? 0.14;
  const ph = opts.potH ?? 0.18;

  if (opts.saucer) {
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(pr * 1.18, pr * 1.05, 0.022, 20), opts.saucer);
    saucer.position.y = 0.011;
    saucer.receiveShadow = true;
    g.add(saucer);
  }
  const baseY = opts.saucer ? 0.02 : 0;

  // Lathe ceramic pot profile
  const potPts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(pr * 0.72, 0),
    new THREE.Vector2(pr * 0.96, ph * 0.55),
    new THREE.Vector2(pr, ph * 0.92),
    new THREE.Vector2(pr * 0.92, ph),
    new THREE.Vector2(pr * 0.85, ph * 0.92),
  ];
  const potMesh = new THREE.Mesh(new THREE.LatheGeometry(potPts, 20), opts.potMat);
  potMesh.position.y = baseY;
  potMesh.castShadow = true;
  potMesh.receiveShadow = true;
  g.add(potMesh);

  // Soil disc
  const soilMesh = new THREE.Mesh(new THREE.CylinderGeometry(pr * 0.86, pr * 0.8, 0.02, 16), mats.soil);
  soilMesh.position.y = baseY + ph * 0.9;
  g.add(soilMesh);

  const style = opts.style ?? 'pothos';
  const leafTopY = baseY + ph * 0.94;
  const seed = opts.seed ?? 1;

  if (style === 'snake') {
    // Tall architectural vertical sword-shaped sansevieria blades
    const count = 9;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + seed * 0.4;
      const dist = pr * 0.25 + ((i * 37) % 10) * 0.008;
      const bh = 0.38 + ((i * 19) % 7) * 0.055;
      const bladeShape = new THREE.Shape();
      bladeShape.moveTo(-0.028, 0);
      bladeShape.quadraticCurveTo(-0.036, bh * 0.55, 0, bh);
      bladeShape.quadraticCurveTo(0.036, bh * 0.55, 0.028, 0);
      const blade = new THREE.Mesh(
        new THREE.ShapeGeometry(bladeShape, 6),
        i % 2 === 0 ? mats.plantLeafDark : mats.plantLeafLight
      );
      blade.position.set(Math.cos(a) * dist, leafTopY, Math.sin(a) * dist);
      blade.rotation.y = a + Math.PI / 2;
      blade.rotation.x = (i % 3 - 1) * 0.14;
      blade.castShadow = true;
      g.add(blade);
    }
  } else if (style === 'bamboo') {
    // Slender vertical stalks with airy arching leaves (Sala corner plant)
    const stalks = [
      [0, 0, 1.05, 0.06],
      [0.05, -0.04, 0.88, -0.1],
      [-0.04, 0.05, 0.72, 0.12],
    ];
    stalks.forEach(([sx, sz, sh, tilt], idx) => {
      const stalk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.011, 0.014, sh, 8),
        mats.plantLeafDark
      );
      stalk.position.set(sx, leafTopY + sh / 2, sz);
      stalk.rotation.z = tilt;
      stalk.castShadow = true;
      g.add(stalk);

      for (let k = 0; k < 7; k++) {
        const ly = leafTopY + sh * (0.45 + (k / 7) * 0.58);
        const la = k * 1.45 + idx * 1.1;
        const leaf = new THREE.Mesh(
          new THREE.PlaneGeometry(0.24, 0.055),
          k % 2 === 0 ? mats.plantLeafLight : mats.plantLeafDark
        );
        leaf.position.set(sx + Math.cos(la) * 0.11, ly, sz + Math.sin(la) * 0.11);
        leaf.rotation.y = -la;
        leaf.rotation.z = -0.38;
        leaf.castShadow = true;
        g.add(leaf);
      }
    });
  } else {
    // Lush bushy pothos / croton / herb leaves radiating organically
    const count = style === 'herb' ? 14 : 22;
    const scale = style === 'herb' ? 0.65 : style === 'croton' ? 1.25 : 1.0;
    const leafGeo = new THREE.SphereGeometry(0.058 * scale, 7, 5);
    leafGeo.scale(1.45, 0.16, 0.92);
    for (let i = 0; i < count; i++) {
      const a = (i * 2.39996 + seed) % (Math.PI * 2); // golden angle distribution
      const r = pr * (0.18 + (i / count) * 0.95);
      const lift = (1 - i / count) * 0.14 * scale + 0.04;
      const lm = new THREE.Mesh(
        leafGeo,
        i % 3 === 0 ? mats.plantLeafDark : mats.plantLeafLight
      );
      lm.position.set(Math.cos(a) * r, leafTopY + lift, Math.sin(a) * r);
      lm.rotation.y = -a;
      lm.rotation.z = -0.3 - (i / count) * 0.45;
      lm.castShadow = true;
      g.add(lm);
    }
  }

  return g;
}

/** Upholstered sculpted sofa or armchair (3-seater or 1-seater) */
function buildSofa(mats: MaterialLibrary, seats: 1 | 3): THREE.Group {
  const g = new THREE.Group();
  const seatW = seats === 3 ? 2.02 : 0.88;
  const depth = 0.86;
  const legH = 0.16;
  const baseH = 0.15;
  const armW = 0.12;
  const innerW = seatW - armW * 2;

  // Slender angled black metal legs
  const legGeo = new THREE.CylinderGeometry(0.012, 0.02, legH + 0.02, 10);
  const lxOff = seatW / 2 - 0.1;
  const lzOff = depth / 2 - 0.1;
  [
    [-lxOff, -lzOff, -0.09, -0.08],
    [lxOff, -lzOff, 0.09, -0.08],
    [-lxOff, lzOff, -0.09, 0.08],
    [lxOff, lzOff, 0.09, 0.08],
  ].forEach(([lx, lz, rz, rx]) => {
    const leg = new THREE.Mesh(legGeo, mats.metalBlackFrame);
    leg.position.set(lx, legH / 2, lz);
    leg.rotation.set(rx, 0, rz);
    leg.castShadow = true;
    g.add(leg);
  });

  // Lower deck chassis
  const deck = makeRoundedBox(seatW, baseH, depth, 0.03, 0.02, mats.sofaFabric);
  deck.position.set(0, legH + baseH / 2, 0);
  g.add(deck);

  // Left & Right rounded arms
  [-seatW / 2 + armW / 2, seatW / 2 - armW / 2].forEach((ax) => {
    const arm = makeRoundedBox(armW, 0.44, depth, 0.035, 0.022, mats.sofaFabric);
    arm.position.set(ax, legH + baseH + 0.19, 0);
    g.add(arm);
  });

  // Outer backrest frame
  const backFrame = makeRoundedBox(seatW, 0.56, 0.16, 0.04, 0.025, mats.sofaFabric);
  backFrame.position.set(0, legH + baseH + 0.28, -depth / 2 + 0.08);
  g.add(backFrame);

  // Plush sculpted seat cushions
  const cushionCount = seats === 3 ? 2 : 1;
  const cw = innerW / cushionCount - 0.015;
  for (let i = 0; i < cushionCount; i++) {
    const cx = -innerW / 2 + (i + 0.5) * (innerW / cushionCount);
    const sc = makeRoundedBox(cw, 0.14, depth - 0.18, 0.045, 0.035, mats.sofaFabric);
    sc.position.set(cx, legH + baseH + 0.06, 0.07);
    g.add(sc);
  }

  // Soft angled backrest cushions
  for (let i = 0; i < cushionCount; i++) {
    const cx = -innerW / 2 + (i + 0.5) * (innerW / cushionCount);
    const bc = makeRoundedBox(cw - 0.01, 0.44, 0.18, 0.055, 0.04, mats.sofaFabric);
    bc.position.set(cx, legH + baseH + 0.31, -depth / 2 + 0.23);
    bc.rotation.x = -0.18;
    g.add(bc);
  }

  // Accent throw pillows matching exact real photos!
  if (seats === 3) {
    const p1 = makePillow(0.42, 0.4, 0.14, mats.pillowNavy);
    p1.position.set(-0.74, 0.58, -0.06);
    p1.rotation.set(-0.22, 0.28, 0.12);
    g.add(p1);
    const p2 = makePillow(0.38, 0.36, 0.13, mats.pillowWhite);
    p2.position.set(-0.56, 0.56, 0.03);
    p2.rotation.set(-0.18, 0.38, -0.08);
    g.add(p2);
    const p3 = makePillow(0.4, 0.38, 0.14, mats.pillowNavy);
    p3.position.set(0.68, 0.58, -0.06);
    p3.rotation.set(-0.2, -0.35, -0.1);
    g.add(p3);
    const p4 = makePillow(0.36, 0.34, 0.12, mats.pillowWhite);
    p4.position.set(0.48, 0.55, 0.02);
    p4.rotation.set(-0.18, -0.45, 0.06);
    g.add(p4);
    const p5 = makePillow(0.4, 0.36, 0.14, mats.pillowNavy);
    p5.position.set(0.28, 0.55, 0.06);
    p5.rotation.set(-0.15, -0.32, 0.14);
    g.add(p5);

    // Draped taupe woven throw blanket over far arm
    const throwTop = makeRoundedBox(0.44, 0.045, 0.54, 0.03, 0.016, mats.throwBlanket);
    throwTop.position.set(-seatW / 2 + 0.12, legH + baseH + 0.42, 0.14);
    throwTop.rotation.z = 0.08;
    g.add(throwTop);
    const throwSide = makeRoundedBox(0.055, 0.48, 0.48, 0.03, 0.018, mats.throwBlanket);
    throwSide.position.set(-seatW / 2 - 0.01, legH + baseH + 0.18, 0.15);
    throwSide.rotation.z = 0.06;
    g.add(throwSide);
  } else {
    const p = makePillow(0.38, 0.32, 0.13, mats.pillowNavy);
    p.position.set(0.02, 0.53, -0.08);
    p.rotation.set(-0.24, 0.08, 0.05);
    g.add(p);
  }

  return g;
}

/** Stack of classic molded white monobloc plastic lawn chairs */
function buildWhiteChairStack(mats: MaterialLibrary, count: number): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const ch = new THREE.Group();
    const yOff = i * 0.135;
    ch.position.y = yOff;

    // 4 tapered legs
    [
      [-0.21, -0.19, 0.06, -0.06],
      [0.21, -0.19, 0.06, 0.06],
      [-0.21, 0.19, -0.05, -0.05],
      [0.21, 0.19, -0.05, 0.05],
    ].forEach(([lx, lz, rx, rz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.013, 0.44, 8), mats.plasticWhite);
      leg.position.set(lx, 0.22, lz);
      leg.rotation.set(rx, 0, rz);
      leg.castShadow = true;
      ch.add(leg);
    });
    // Seat pan
    const seat = makeRoundedBox(0.45, 0.032, 0.43, 0.05, 0.01, mats.plasticWhite);
    seat.position.set(0, 0.44, 0);
    ch.add(seat);
    // Curved armrests
    [-0.23, 0.23].forEach((ax) => {
      addBox(ch, 0.04, 0.028, 0.36, mats.plasticWhite, ax, 0.62, -0.01, true);
      addBox(ch, 0.03, 0.18, 0.035, mats.plasticWhite, ax, 0.53, 0.15, true);
    });
    // Curved slatted backrest posts + horizontal arch top
    [-0.2, 0.2].forEach((bx) => {
      const post = addBox(ch, 0.045, 0.42, 0.028, mats.plasticWhite, bx, 0.66, -0.2, true);
      post.rotation.x = -0.16;
    });
    const topArch = makeRoundedBox(0.45, 0.085, 0.028, 0.04, 0.01, mats.plasticWhite);
    topArch.position.set(0, 0.85, -0.235);
    topArch.rotation.x = -0.16;
    ch.add(topArch);
    // Vertical decorative backrest slats
    [-0.1, -0.033, 0.033, 0.1].forEach((sx) => {
      const slat = addBox(ch, 0.022, 0.34, 0.016, mats.plasticWhite, sx, 0.66, -0.205, false);
      slat.rotation.x = -0.16;
    });

    g.add(ch);
  }
  return g;
}

/** Traditional curved-front dark wood TV credenza console */
function buildTVCredenza(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  // Feet
  [
    [-0.58, 0.18], [0.58, 0.18], [-0.58, -0.16], [0.58, -0.16],
  ].forEach(([fx, fz]) => {
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.026, 0.09, 10), mats.woodCredenza);
    foot.position.set(fx, 0.045, fz);
    g.add(foot);
  });
  // Main bow-front cabinet body
  const body = makeRoundedBox(1.26, 0.72, 0.44, 0.06, 0.016, mats.woodCredenza);
  body.position.set(0, 0.44, 0);
  g.add(body);
  // Subtle rounded top overhang
  const top = makeRoundedBox(1.34, 0.048, 0.5, 0.07, 0.016, mats.woodCredenza);
  top.position.set(0, 0.82, 0.01);
  g.add(top);
  // Raised cabinet door trims & brass pulls
  [-0.38, 0, 0.38].forEach((dx) => {
    addBox(g, 0.32, 0.46, 0.018, mats.woodCredenza, dx, 0.39, 0.225, false);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), mats.goldFrame);
    knob.position.set(dx === 0 ? 0.1 : dx * -0.16 + dx, 0.42, 0.245);
    g.add(knob);
  });
  // Top drawer
  addBox(g, 0.58, 0.12, 0.018, mats.woodCredenza, 0, 0.71, 0.225, false);
  const dKnob = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), mats.goldFrame);
  dKnob.position.set(0, 0.71, 0.245);
  g.add(dKnob);
  return g;
}

/** Ornate carved dark mahogany dining chair with scrollwork back & padded beige seat */
function buildCarvedDiningChair(mats: MaterialLibrary, withArms: boolean): THREE.Group {
  const g = new THREE.Group();
  // Legs (curved bottom vibe)
  [
    [-0.21, 0.19], [0.21, 0.19], [-0.21, -0.19], [0.21, -0.19],
  ].forEach(([lx, lz]) => {
    const leg = addBox(g, 0.046, 0.45, 0.046, mats.mahogany, lx, 0.225, lz);
    if (lz > 0) leg.rotation.x = 0.06;
  });
  // Wood seat apron frame
  addBox(g, 0.49, 0.06, 0.46, mats.mahogany, 0, 0.45, 0);
  // Padded beige upholstered seat cushion
  const cushion = makeRoundedBox(0.46, 0.055, 0.43, 0.04, 0.018, mats.chairSeatBeige);
  cushion.position.set(0, 0.495, 0.005);
  g.add(cushion);

  // Carved high arched backrest
  const backGroup = new THREE.Group();
  backGroup.position.set(0, 0.48, -0.2);
  backGroup.rotation.x = -0.1;
  // Side stiles
  [-0.2, 0.2].forEach((bx) => {
    addBox(backGroup, 0.044, 0.54, 0.036, mats.mahogany, bx, 0.27, 0);
  });
  // Sculpted crown crest rail
  const crest = makeRoundedBox(0.48, 0.11, 0.042, 0.06, 0.016, mats.mahogany);
  crest.position.set(0, 0.55, 0);
  backGroup.add(crest);
  // Ornate central splat medallion (open scrolled look)
  const splatOuter = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.024, 8, 18), mats.mahogany);
  splatOuter.position.set(0, 0.34, 0);
  splatOuter.scale.set(1.0, 1.35, 0.7);
  splatOuter.castShadow = true;
  backGroup.add(splatOuter);
  const splatMid = addBox(backGroup, 0.06, 0.42, 0.024, mats.mahogany, 0, 0.25, 0);
  void splatMid;
  g.add(backGroup);

  if (withArms) {
    [-0.24, 0.24].forEach((ax) => {
      addBox(g, 0.042, 0.036, 0.38, mats.mahogany, ax, 0.67, -0.02);
      addBox(g, 0.038, 0.21, 0.038, mats.mahogany, ax, 0.56, 0.15);
    });
  }

  return g;
}

/** Gray wrought-iron slatted outdoor patio bench with optional yellow striped cushions */
function buildPatioBench(mats: MaterialLibrary, cushionsStacked: boolean): THREE.Group {
  const g = new THREE.Group();
  const bw = 1.48;
  const bd = 0.54;

  // Slender scrolled side frames & legs
  [-bw / 2 + 0.03, bw / 2 - 0.03].forEach((sx) => {
    addBox(g, 0.026, 0.42, 0.026, mats.metalPatioGray, sx, 0.21, bd / 2 - 0.03);
    addBox(g, 0.026, 0.88, 0.026, mats.metalPatioGray, sx, 0.44, -bd / 2 + 0.03);
    // Curved armrest
    const arm = addBox(g, 0.03, 0.024, bd + 0.02, mats.metalPatioGray, sx, 0.64, 0);
    arm.rotation.x = 0.06;
    // Lower stretcher bar
    addBox(g, 0.022, 0.022, bd - 0.06, mats.metalPatioGray, sx, 0.18, 0);
  });
  // Horizontal seat frame bars + slatted seat
  addBox(g, bw, 0.028, 0.028, mats.metalPatioGray, 0, 0.41, bd / 2 - 0.03);
  addBox(g, bw, 0.028, 0.028, mats.metalPatioGray, 0, 0.41, -bd / 2 + 0.03);
  addBox(g, bw, 0.028, 0.028, mats.metalPatioGray, 0, 0.88, -bd / 2 + 0.03);

  const slatCount = 14;
  for (let i = 0; i < slatCount; i++) {
    const sx = -bw / 2 + 0.1 + (i / (slatCount - 1)) * (bw - 0.2);
    // Seat slat
    addBox(g, 0.028, 0.014, bd - 0.08, mats.metalPatioGray, sx, 0.42, 0, true);
    // Backrest slat
    const bslat = addBox(g, 0.028, 0.46, 0.014, mats.metalPatioGray, sx, 0.65, -bd / 2 + 0.02, true);
    bslat.rotation.x = -0.14;
  }

  // Yellow & gray striped outdoor seat cushions (authentic to photos 21–23!)
  if (cushionsStacked) {
    const c1 = makeRoundedBox(1.22, 0.075, 0.48, 0.03, 0.02, mats.patioCushion);
    c1.position.set(0.05, 0.72, -0.14);
    c1.rotation.set(1.18, 0, 0.04);
    g.add(c1);
    const c2 = makeRoundedBox(1.22, 0.075, 0.48, 0.03, 0.02, mats.patioCushion);
    c2.position.set(-0.08, 0.74, -0.04);
    c2.rotation.set(1.12, 0.05, -0.05);
    g.add(c2);
  } else {
    const c1 = makeRoundedBox(1.24, 0.08, 0.48, 0.035, 0.022, mats.patioCushion);
    c1.position.set(0, 0.47, 0.01);
    g.add(c1);
    const c2 = makeRoundedBox(1.24, 0.075, 0.44, 0.035, 0.022, mats.patioCushion);
    c2.position.set(0, 0.68, -0.18);
    c2.rotation.x = 1.35;
    g.add(c2);
  }

  return g;
}

export interface FurnitureBuild {
  zones: {
    entry: THREE.Group;
    sala: THREE.Group;
    cocina: THREE.Group;
    comedor: THREE.Group;
    lavado: THREE.Group;
    patio: THREE.Group;
  };
}

export function buildFurniture(mats: MaterialLibrary): FurnitureBuild {
  // Mandatory Lopez Spaces zone group naming
  const entry = new THREE.Group();
  entry.name = 'entry';
  entry.position.set(ROOMS.entry.pos[0], 0, ROOMS.entry.pos[2]);

  const sala = new THREE.Group();
  sala.name = 'dest-1';

  const cocina = new THREE.Group();
  cocina.name = 'dest-2';

  const comedor = new THREE.Group();
  comedor.name = 'dest-3';

  const lavado = new THREE.Group();
  lavado.name = 'dest-4';

  const patio = new THREE.Group();
  patio.name = 'dest-5';

  // =========================================================================
  // DEST-1: SALA (Living Room)
  // =========================================================================
  // 3-seater sofa under East window (x = +6.00), facing West into coffee table
  const mainSofa = buildSofa(mats, 3);
  mainSofa.rotation.y = -Math.PI / 2;
  mainSofa.position.set(5.36, 0, 0.72);
  sala.add(mainSofa);
  addContactShadow(sala, mats, 1.35, 2.55, 5.36, 0.72);

  // Two matching 1-seater cream armchairs framing coffee table
  const chairNorth = buildSofa(mats, 1);
  chairNorth.rotation.y = Math.PI; // facing North-West / toward sofa
  chairNorth.position.set(3.45, 0, 1.92);
  sala.add(chairNorth);
  addContactShadow(sala, mats, 1.15, 1.15, 3.45, 1.92);

  const chairWest = buildSofa(mats, 1);
  chairWest.rotation.y = Math.PI / 2; // facing East toward 3-seater sofa
  chairWest.position.set(2.55, 0, 0.65);
  sala.add(chairWest);
  addContactShadow(sala, mats, 1.15, 1.15, 2.55, 0.65);

  // Two-tier interlocking walnut + glossy white coffee table
  const coffeeGrp = new THREE.Group();
  coffeeGrp.position.set(3.85, 0, 0.85);
  // Lower dark walnut square table
  addBox(coffeeGrp, 0.56, 0.34, 0.56, mats.walnutDark, -0.2, 0.17, 0.2);
  // Higher white glossy square top on tapered dark walnut pedestal
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.42, 4), mats.walnutDark);
  ped.rotation.y = Math.PI / 4;
  ped.position.set(0.16, 0.21, -0.14);
  ped.castShadow = true;
  coffeeGrp.add(ped);
  const wTop = makeRoundedBox(0.62, 0.04, 0.62, 0.04, 0.012, mats.cabinetWhiteGloss);
  wTop.position.set(0.16, 0.43, -0.14);
  coffeeGrp.add(wTop);
  // Green ceramic pothos bowl on blue saucer on coffee table
  const coffeePlant = buildPottedPlant(mats, {
    potMat: mats.potCeramicGreen,
    potR: 0.15,
    potH: 0.14,
    style: 'pothos',
    saucer: mats.saucerBlue,
    seed: 3,
  });
  coffeePlant.position.set(0.16, 0.45, -0.14);
  coffeeGrp.add(coffeePlant);
  // Small napkin holder on lower walnut table
  addBox(coffeeGrp, 0.14, 0.06, 0.14, mats.pillowWhite, -0.2, 0.37, 0.2, false);
  sala.add(coffeeGrp);
  addContactShadow(sala, mats, 1.4, 1.35, 3.85, 0.85);

  // Curved-front wooden TV credenza against Peach-tan North wall (`z = -0.72`)
  const credenza = buildTVCredenza(mats);
  credenza.position.set(3.92, 0, -0.32);
  sala.add(credenza);
  addContactShadow(sala, mats, 1.5, 0.72, 3.92, -0.32);

  // Flat-screen black TV on credenza
  const tvGrp = new THREE.Group();
  tvGrp.position.set(3.92, 0.85, -0.34);
  addBox(tvGrp, 0.24, 0.02, 0.16, mats.metalBlackFrame, 0, 0.01, 0, false);
  addBox(tvGrp, 0.06, 0.1, 0.04, mats.metalBlackFrame, 0, 0.06, 0, false);
  addBox(tvGrp, 0.94, 0.56, 0.036, mats.metalBlackFrame, 0, 0.34, 0, true);
  addBox(tvGrp, 0.9, 0.51, 0.008, mats.tvScreen, 0, 0.34, 0.02, false);
  sala.add(tvGrp);

  // Large gold-framed rural oxen cart landscape oil painting above TV
  const artGrp = new THREE.Group();
  artGrp.position.set(3.92, 1.88, -0.605);
  addBox(artGrp, 1.34, 0.94, 0.048, mats.goldFrame, 0, 0, 0, true);
  const canvasMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.78), mats.paintingArt);
  canvasMesh.position.z = 0.026;
  artGrp.add(canvasMesh);
  sala.add(artGrp);

  // Tall corner bamboo/dracaena plant in NE corner between TV wall & sofa window
  const cornerPlant = buildPottedPlant(mats, {
    potMat: mats.potWhite,
    potR: 0.14,
    potH: 0.24,
    style: 'bamboo',
    seed: 7,
  });
  cornerPlant.position.set(5.32, 0, -0.32);
  sala.add(cornerPlant);

  // 4 neat stacks of white molded plastic lawn chairs along West wall (`x = +0.24`)
  [
    [0.62, 0.35, 4, 0.05],
    [0.62, 1.12, 5, -0.04],
    [0.62, 1.92, 3, 0.08],
    [0.62, 2.72, 4, -0.06],
  ].forEach(([cx, cz, cnt, rot]) => {
    const stack = buildWhiteChairStack(mats, cnt);
    stack.position.set(cx, 0, cz);
    stack.rotation.y = Math.PI / 2 + rot;
    sala.add(stack);
  });

  // =========================================================================
  // DEST-3: COMEDOR (Dining Room)
  // =========================================================================
  const diningCenter = [1.05, -2.92] as const;
  const dtGrp = new THREE.Group();
  dtGrp.position.set(diningCenter[0], 0, diningCenter[1]);
  // Dark carved mahogany pedestal legs
  [-0.64, 0.64].forEach((lx) => {
    addBox(dtGrp, 0.12, 0.72, 0.12, mats.mahogany, lx, 0.36, 0);
    addBox(dtGrp, 0.12, 0.06, 0.78, mats.mahogany, lx, 0.04, 0);
  });
  addBox(dtGrp, 1.36, 0.06, 0.1, mats.mahogany, 0, 0.18, 0);
  // Table surface (top under cloth)
  addBox(dtGrp, 1.92, 0.05, 1.06, mats.mahogany, 0, 0.75, 0);
  // White draped tablecloth
  const clothTop = makeRoundedBox(1.98, 0.04, 1.12, 0.03, 0.015, mats.tableclothWhite);
  clothTop.position.set(0, 0.775, 0);
  dtGrp.add(clothTop);
  // Hanging cloth skirt edges
  addBox(dtGrp, 1.98, 0.22, 0.024, mats.tableclothWhite, 0, 0.66, 0.555, true);
  addBox(dtGrp, 1.98, 0.22, 0.024, mats.tableclothWhite, 0, 0.66, -0.555, true);
  addBox(dtGrp, 0.024, 0.22, 1.12, mats.tableclothWhite, 0.985, 0.66, 0, true);
  addBox(dtGrp, 0.024, 0.22, 1.12, mats.tableclothWhite, -0.985, 0.66, 0, true);
  // Mustard-yellow & white striped table runner across center
  addBox(dtGrp, 0.54, 0.008, 1.14, mats.tableRunner, 0.12, 0.799, 0, false);
  addBox(dtGrp, 0.54, 0.24, 0.008, mats.tableRunner, 0.12, 0.68, 0.571, false);
  addBox(dtGrp, 0.54, 0.24, 0.008, mats.tableRunner, 0.12, 0.68, -0.571, false);
  // Centerpiece bowl with green plant + insulated bottle + wooden napkin tray
  const centerPlant = buildPottedPlant(mats, {
    potMat: mats.potTerracotta,
    potR: 0.12,
    potH: 0.09,
    style: 'pothos',
    seed: 12,
  });
  centerPlant.position.set(0.12, 0.802, -0.04);
  dtGrp.add(centerPlant);
  const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.24, 14), mats.metalBlackFrame);
  bottle.position.set(0.32, 0.92, 0.14);
  bottle.castShadow = true;
  dtGrp.add(bottle);
  addBox(dtGrp, 0.18, 0.04, 0.16, mats.woodDoor, -0.28, 0.82, 0.08, false);
  comedor.add(dtGrp);
  addContactShadow(comedor, mats, 2.35, 1.55, diningCenter[0], diningCenter[1]);

  // 6 ornate carved dark-wood dining chairs
  const chairSpecs: Array<[number, number, number, boolean]> = [
    [-0.48, -0.74, 0, false],
    [0.48, -0.74, 0, false],
    [-0.48, 0.74, Math.PI, false],
    [0.48, 0.74, Math.PI, false],
    [-1.18, 0, Math.PI / 2, true],
    [1.18, 0, -Math.PI / 2, true],
  ];
  chairSpecs.forEach(([ox, oz, ry, arms]) => {
    const ch = buildCarvedDiningChair(mats, arms);
    ch.position.set(diningCenter[0] + ox, 0, diningCenter[1] + oz);
    ch.rotation.y = ry;
    comedor.add(ch);
  });

  // Small folding silver-top side table in NE corner near patio door & window
  const sideTable = new THREE.Group();
  sideTable.position.set(2.58, 0, -4.58);
  addBox(sideTable, 0.44, 0.028, 0.34, mats.brushedSteel, 0, 0.62, 0);
  [[-0.18, -0.14, 0.18, 0.14], [0.18, -0.14, -0.18, 0.14]].forEach(([x1, z1, x2, z2]) => {
    const curve = new THREE.LineCurve3(new THREE.Vector3(x1, 0, z1), new THREE.Vector3(x2, 0.62, z2));
    sideTable.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 6, 0.011, 8, false), mats.chrome));
    const curve2 = new THREE.LineCurve3(new THREE.Vector3(x2, 0, z1), new THREE.Vector3(x1, 0.62, z2));
    sideTable.add(new THREE.Mesh(new THREE.TubeGeometry(curve2, 6, 0.011, 8, false), mats.chrome));
  });
  comedor.add(sideTable);

  // Water dispenser base cabinet on South Kitchen/Comedor boundary (facing North)
  const waterGrp = new THREE.Group();
  waterGrp.position.set(-1.3, 0, -1.08);
  addBox(waterGrp, 0.78, 0.86, 0.56, mats.cabinetWhiteGloss, 0, 0.43, 0);
  addBox(waterGrp, 0.82, 0.04, 0.59, mats.calacattaQuartz, 0, 0.88, 0);
  // 2 black bar handles
  [-0.06, 0.06].forEach((hx) => {
    addBox(waterGrp, 0.016, 0.16, 0.032, mats.metalBlackFrame, hx, 0.6, -0.295, false);
  });
  // Translucent blue 5-gallon water jug dispenser
  const dispBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.24, 18), mats.plasticWhite);
  dispBase.position.set(0.08, 1.02, 0.02);
  waterGrp.add(dispBase);
  const jugPts = [
    new THREE.Vector2(0.04, 0.34),
    new THREE.Vector2(0.04, 0.28),
    new THREE.Vector2(0.145, 0.2),
    new THREE.Vector2(0.145, 0.02),
    new THREE.Vector2(0.125, 0),
    new THREE.Vector2(0.0, 0),
  ];
  const jug = new THREE.Mesh(new THREE.LatheGeometry(jugPts, 20), mats.glassWaterJug);
  jug.rotation.x = Math.PI;
  jug.position.set(0.08, 1.48, 0.02);
  jug.castShadow = true;
  waterGrp.add(jug);
  comedor.add(waterGrp);

  // Small round decorative floral wall clock above water dispenser
  const clockDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.032, 24), mats.potTerracotta);
  clockDisc.rotation.x = Math.PI / 2;
  clockDisc.position.set(-0.98, 1.72, -0.8);
  comedor.add(clockDisc);
  const clockFace = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.036, 20), mats.plasticWhite);
  clockFace.rotation.x = Math.PI / 2;
  clockFace.position.set(-0.98, 1.72, -0.802);
  comedor.add(clockFace);

  // =========================================================================
  // DEST-2: COCINA (U-Shaped Kitchen w/ Waterfall Peninsula)
  // =========================================================================
  // Tall white gloss pantry & French-door stainless fridge alcove (`z = -1.16`, facing North)
  const fridgeGrp = new THREE.Group();
  fridgeGrp.position.set(-2.9, 0, -1.16);
  // Left & Right tall pantry towers
  addBox(fridgeGrp, 0.56, 2.26, 0.7, mats.cabinetWhiteGloss, -0.82, 1.13, 0);
  addBox(fridgeGrp, 0.56, 2.26, 0.7, mats.cabinetWhiteGloss, 0.82, 1.13, 0);
  // Upper bridge cabinet over fridge
  addBox(fridgeGrp, 1.08, 0.44, 0.7, mats.cabinetWhiteGloss, 0, 2.04, 0);
  // Black bar handles on pantry & bridge
  [-0.59, 0.59].forEach((hx) => {
    addBox(fridgeGrp, 0.016, 0.22, 0.034, mats.metalBlackFrame, hx, 1.5, -0.365, false);
    addBox(fridgeGrp, 0.016, 0.22, 0.034, mats.metalBlackFrame, hx, 0.82, -0.365, false);
  });
  [-0.06, 0.06].forEach((hx) => {
    addBox(fridgeGrp, 0.016, 0.2, 0.034, mats.metalBlackFrame, hx, 1.98, -0.365, false);
  });
  // Brushed stainless-steel French-door refrigerator
  addBox(fridgeGrp, 0.92, 1.76, 0.72, mats.brushedSteel, 0, 0.88, -0.04);
  // French door upper seam + lower freezer drawer seam
  addBox(fridgeGrp, 0.012, 1.12, 0.01, mats.metalBlackFrame, 0, 1.18, -0.405, false);
  addBox(fridgeGrp, 0.92, 0.016, 0.01, mats.metalBlackFrame, 0, 0.62, -0.405, false);
  // Recessed handles & tiny colorful fridge magnet accents
  addBox(fridgeGrp, 0.025, 0.045, 0.01, mats.woodDoor, -0.28, 1.58, -0.41, false);
  addBox(fridgeGrp, 0.025, 0.04, 0.01, mats.saucerBlue, -0.21, 1.52, -0.41, false);
  // Neat appliance boxes resting cleanly on top of fridge tower
  addBox(fridgeGrp, 0.44, 0.34, 0.32, mats.pillowWhite, -0.38, 2.43, 0, true);
  addBox(fridgeGrp, 0.36, 0.38, 0.34, mats.potTerracotta, 0.14, 2.45, 0, true);
  addBox(fridgeGrp, 0.32, 0.3, 0.3, mats.pillowNavy, 0.56, 2.41, 0, true);
  cocina.add(fridgeGrp);

  // North Wall (`z = -5.04`): Calacatta backsplash + Gas Range + Curved Glass Hood + Upper Cabinets
  addBox(cocina, 3.84, 0.78, 0.024, mats.calacattaQuartz, -3.28, 1.28, -4.93, false, true);
  // Lower base cabinets flanking gas stove (`x = -3.30`)
  addBox(cocina, 1.48, 0.86, 0.62, mats.cabinetWhiteGloss, -4.42, 0.43, -4.64);
  addBox(cocina, 1.12, 0.86, 0.62, mats.cabinetWhiteGloss, -2.18, 0.43, -4.64);
  addBox(cocina, 1.48, 0.045, 0.65, mats.calacattaQuartz, -4.42, 0.88, -4.62);
  addBox(cocina, 1.12, 0.045, 0.65, mats.calacattaQuartz, -2.18, 0.88, -4.62);
  // Drawer handles on North wall
  [-4.02, -3.9, -2.55, -2.43].forEach((hx) => {
    addBox(cocina, 0.18, 0.016, 0.032, mats.metalBlackFrame, hx, 0.72, -4.32, false);
    addBox(cocina, 0.18, 0.016, 0.032, mats.metalBlackFrame, hx, 0.48, -4.32, false);
  });

  // Freestanding stainless-steel & black-glass 5-burner gas range/oven (`x = -3.22, z = -4.62`)
  const stoveGrp = new THREE.Group();
  stoveGrp.position.set(-3.22, 0, -4.62);
  addBox(stoveGrp, 0.78, 0.9, 0.68, mats.brushedSteel, 0, 0.45, 0);
  addBox(stoveGrp, 0.66, 0.48, 0.03, mats.applianceBlackGlass, 0, 0.4, 0.345);
  addBox(stoveGrp, 0.56, 0.025, 0.045, mats.chrome, 0, 0.66, 0.38); // oven handle
  addBox(stoveGrp, 0.78, 0.12, 0.06, mats.brushedSteel, 0, 0.96, -0.3); // rear control backsplash
  addBox(stoveGrp, 0.74, 0.04, 0.56, mats.metalBlackFrame, 0, 0.91, 0.02); // cast-iron burner grates
  // Stainless pots on burners
  const pot1 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 18), mats.chrome);
  pot1.position.set(-0.18, 0.98, 0.08);
  stoveGrp.add(pot1);
  const pot2 = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.09, 18), mats.chrome);
  pot2.position.set(0.16, 0.96, -0.05);
  stoveGrp.add(pot2);
  cocina.add(stoveGrp);

  // Curved glass & brushed stainless chimney range hood above stove
  const hoodGrp = new THREE.Group();
  hoodGrp.position.set(-3.22, 1.66, -4.72);
  addBox(hoodGrp, 0.3, 0.9, 0.28, mats.brushedSteel, 0, 0.52, -0.08);
  addBox(hoodGrp, 0.76, 0.08, 0.46, mats.brushedSteel, 0, 0.04, 0.05);
  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.54, 0.025, 24, 1, false, -0.9, 1.8), mats.glassTable);
  canopy.position.set(0, 0.02, 0.06);
  canopy.rotation.z = Math.PI / 2;
  canopy.rotation.y = Math.PI / 2;
  void canopy;
  addBox(hoodGrp, 0.8, 0.018, 0.52, mats.glassTable, 0, 0.01, 0.08, false);
  cocina.add(hoodGrp);

  // Upper high-gloss white wall cabinets (North wall flanking hood)
  addBox(cocina, 0.96, 0.76, 0.36, mats.cabinetWhiteGloss, -4.18, 2.02, -4.76);
  addBox(cocina, 0.96, 0.76, 0.36, mats.cabinetWhiteGloss, -2.14, 2.02, -4.76);
  [-3.82, -3.72, -2.5, -2.4].forEach((hx) => {
    addBox(cocina, 0.016, 0.18, 0.03, mats.metalBlackFrame, hx, 1.78, -4.565, false);
  });

  // Black matte air fryer next to stove
  const fryer = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.3, 18), mats.applianceBlackGlass);
  fryer.position.set(-2.38, 1.05, -4.55);
  fryer.castShadow = true;
  cocina.add(fryer);

  // West Wall (`x = -5.22`): Sink + Chrome Gooseneck Faucet + Window + Floating Shelves
  addBox(cocina, 0.64, 0.86, 2.95, mats.cabinetWhiteGloss, -4.82, 0.43, -3.3);
  addBox(cocina, 0.66, 0.045, 2.95, mats.calacattaQuartz, -4.81, 0.88, -3.3);
  // Stainless steel undermount sink basin & tall curved chrome faucet
  addBox(cocina, 0.44, 0.02, 0.72, mats.brushedSteel, -4.84, 0.896, -3.3, false);
  const faucetCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-5.02, 0.9, -3.3),
    new THREE.Vector3(-5.02, 1.24, -3.3),
    new THREE.Vector3(-4.88, 1.32, -3.3),
    new THREE.Vector3(-4.82, 1.18, -3.3),
  ]);
  const faucetMesh = new THREE.Mesh(new THREE.TubeGeometry(faucetCurve, 16, 0.014, 10, false), mats.chrome);
  cocina.add(faucetMesh);

  // Upper floating white cubby shelves over sink window with 2 small herbs
  addBox(cocina, 0.34, 0.035, 1.48, mats.cabinetWhiteGloss, -4.96, 2.18, -3.3);
  addBox(cocina, 0.34, 0.035, 1.48, mats.cabinetWhiteGloss, -4.96, 2.52, -3.3);
  addBox(cocina, 0.34, 0.34, 0.03, mats.cabinetWhiteGloss, -4.96, 2.35, -3.3);
  [-3.68, -2.92].forEach((hz) => {
    const herb = buildPottedPlant(mats, {
      potMat: mats.potWhite,
      potR: 0.06,
      potH: 0.08,
      style: 'herb',
      seed: Math.abs(hz * 10),
    });
    herb.position.set(-4.95, 2.2, hz);
    cocina.add(herb);
  });

  // East Peninsula with Calacatta Quartz WATERFALL slab separating Cocina & Comedor (`x = -1.62`, `z: -4.60..-2.36`)
  addBox(cocina, 0.68, 0.86, 2.18, mats.cabinetWhiteGloss, -1.62, 0.43, -3.52);
  addBox(cocina, 0.72, 0.048, 2.24, mats.calacattaQuartz, -1.62, 0.884, -3.52);
  // Dramatic waterfall vertical quartz drop on South end of peninsula!
  addBox(cocina, 0.72, 0.9, 0.052, mats.calacattaQuartz, -1.62, 0.45, -2.4);
  // Peninsula countertop props: food processor, aloe potted plant, white casserole
  const procBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.14, 16), mats.brushedSteel);
  procBase.position.set(-1.62, 0.98, -3.65);
  cocina.add(procBase);
  const procBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.18, 16), mats.glassTable);
  procBowl.position.set(-1.62, 1.14, -3.65);
  cocina.add(procBowl);
  const penPlant = buildPottedPlant(mats, {
    potMat: mats.potCeramicGreen,
    potR: 0.1,
    potH: 0.11,
    style: 'snake',
    seed: 19,
  });
  penPlant.position.set(-1.58, 0.91, -3.12);
  cocina.add(penPlant);
  const casserole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.1, 18), mats.plasticWhite);
  casserole.position.set(-1.62, 0.96, -2.68);
  cocina.add(casserole);

  // =========================================================================
  // DEST-4: SALÓN DE LAVADO (Laundry + Peach Dryer Room + Service Bath)
  // =========================================================================
  // White top-load washing machine against hydraulic tile backsplash (`z = 1.80`)
  const washer = new THREE.Group();
  washer.position.set(-3.88, 0, 1.32);
  addBox(washer, 0.66, 0.96, 0.66, mats.applianceWhite, 0, 0.48, 0);
  addBox(washer, 0.56, 0.02, 0.44, mats.applianceBlackGlass, 0, 0.965, -0.04, false); // dark glass lid
  addBox(washer, 0.66, 0.14, 0.12, mats.applianceWhite, 0, 1.03, 0.27); // rear control console
  const wDial = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.03, 16), mats.brushedSteel);
  wDial.rotation.x = Math.PI / 2;
  wDial.position.set(0, 1.03, 0.2);
  washer.add(wDial);
  lavado.add(washer);

  // Wall-mounted white utility sink (`pila`) next to washer
  const utilSink = new THREE.Group();
  utilSink.position.set(-4.64, 0.84, 1.48);
  addBox(utilSink, 0.62, 0.24, 0.46, mats.plasticWhite, 0, 0, 0);
  addBox(utilSink, 0.5, 0.16, 0.34, mats.wallCutCap, 0, 0.06, -0.01, false);
  lavado.add(utilSink);

  // Electrical breaker panel, inverter & wall battery rack overhead on backsplash wall
  addBox(lavado, 0.42, 0.52, 0.1, mats.plasticWhite, -4.38, 1.56, 1.68, false); // breaker box
  addBox(lavado, 0.46, 0.32, 0.22, mats.applianceWhite, -4.32, 2.18, 1.58, false); // inverter
  addBox(lavado, 0.52, 0.38, 0.32, mats.metalPatioGray, -4.92, 2.14, 1.52, false); // battery rack
  addBox(lavado, 0.44, 0.3, 0.26, mats.metalBlackFrame, -4.92, 2.14, 1.52, false); // black batteries

  // Subtle gray floor mat & leaning mop in light-well
  addBox(lavado, 0.72, 0.016, 1.15, mats.metalPatioGray, -4.42, 0.008, 0.35, false, true);
  const mopStick = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.4, 8), mats.woodDoor);
  mopStick.position.set(-5.34, 0.68, 0.82);
  mopStick.rotation.z = -0.22;
  lavado.add(mopStick);

  // Peach-tan Dryer Room (`x: -3.24..-1.26`): white front-load dryer under South barred window
  const dryer = new THREE.Group();
  dryer.position.set(-2.12, 0, 1.28);
  addBox(dryer, 0.68, 0.96, 0.68, mats.applianceWhite, 0, 0.48, 0);
  addBox(dryer, 0.68, 0.14, 0.12, mats.applianceWhite, 0, 1.03, 0.28);
  const dDial = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.03, 16), mats.brushedSteel);
  dDial.rotation.x = Math.PI / 2;
  dDial.position.set(0, 1.03, 0.21);
  dryer.add(dDial);
  lavado.add(dryer);

  // Flexible metallic exhaust duct behind dryer
  const ductCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.72, 0.28, 1.52),
    new THREE.Vector3(-1.58, 0.42, 1.58),
    new THREE.Vector3(-1.56, 0.76, 1.66),
  ]);
  lavado.add(new THREE.Mesh(new THREE.TubeGeometry(ductCurve, 12, 0.055, 10, false), mats.brushedSteel));

  // Folding step ladder on North wall of Dryer Room
  const ladder = new THREE.Group();
  ladder.position.set(-2.65, 0, -0.45);
  ladder.rotation.y = 0.08;
  [-0.18, 0.18].forEach((lx) => {
    const leg = addBox(ladder, 0.032, 1.38, 0.045, mats.metalBlackFrame, lx, 0.68, 0);
    leg.rotation.x = -0.14;
  });
  [0.32, 0.62, 0.92].forEach((ly, i) => {
    addBox(ladder, 0.36, 0.025, 0.14, mats.metalPatioGray, 0, ly, -0.05 + i * 0.04, false);
  });
  lavado.add(ladder);

  // Service Bathroom (`x: -1.26..+0.24`): wall-mounted white ceramic sink + mirror + shower riser
  const bathSink = new THREE.Group();
  bathSink.position.set(-0.46, 0.84, -0.34);
  addBox(bathSink, 0.52, 0.18, 0.42, mats.plasticWhite, 0, 0, 0);
  addBox(bathSink, 0.035, 0.14, 0.035, mats.chrome, 0, 0.16, -0.14, false);
  lavado.add(bathSink);
  // Rectangular wall mirror above sink
  addBox(lavado, 0.56, 0.44, 0.028, mats.brushedSteel, -0.46, 1.48, -0.62, false);
  addBox(lavado, 0.5, 0.38, 0.03, mats.glassTable, -0.46, 1.48, -0.615, false);
  // Stainless shower riser pipe & head on East wall
  const showerPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.15, 10), mats.chrome);
  showerPipe.position.set(0.06, 1.56, 0.35);
  lavado.add(showerPipe);
  const showerHead = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.04, 0.03, 16), mats.chrome);
  showerHead.position.set(-0.08, 2.08, 0.35);
  showerHead.rotation.z = 0.25;
  lavado.add(showerHead);

  // =========================================================================
  // DEST-5: PATIO 1 (Semi-Covered Terrace & Tropical Garden Strip)
  // =========================================================================
  // Two matching gray wrought-iron slatted benches facing each other
  const benchNorth = buildPatioBench(mats, true);
  benchNorth.position.set(4.12, -0.02, -4.42);
  benchNorth.rotation.y = 0;
  patio.add(benchNorth);

  const benchSouth = buildPatioBench(mats, false);
  benchSouth.position.set(4.12, -0.02, -1.32);
  benchSouth.rotation.y = Math.PI;
  patio.add(benchSouth);

  // Round glass-top metal patio side table against sliding patio door
  const pTable = new THREE.Group();
  pTable.position.set(3.48, -0.02, -2.86);
  const pTop = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.018, 28), mats.glassTable);
  pTop.position.y = 0.46;
  pTable.add(pTop);
  const pRim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.014, 10, 28), mats.metalPatioGray);
  pRim.rotation.x = Math.PI / 2;
  pRim.position.y = 0.46;
  pTable.add(pRim);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.012, 0.46, 8), mats.metalPatioGray);
    leg.position.set(Math.cos(a) * 0.24, 0.23, Math.sin(a) * 0.24);
    leg.castShadow = true;
    pTable.add(leg);
  }
  const pTablePlant = buildPottedPlant(mats, {
    potMat: mats.potWhite,
    potR: 0.11,
    potH: 0.15,
    style: 'pothos',
    seed: 22,
  });
  pTablePlant.position.set(0, 0.47, 0);
  pTable.add(pTablePlant);
  patio.add(pTable);

  // Single white molded plastic chair at far North-East corner of Patio deck
  const patioPlasticChair = buildWhiteChairStack(mats, 1);
  patioPlasticChair.position.set(4.82, -0.02, -4.18);
  patioPlasticChair.rotation.y = -Math.PI / 2 - 0.22;
  patio.add(patioPlasticChair);

  // Lush potted tropical plants along raw concrete planter strip (`x: 5.10..6.12`)
  const plantSpecs: Array<[number, number, 'snake' | 'croton' | 'pothos', 'terra' | 'green' | 'dark', number]> = [
    [5.52, -4.48, 'snake', 'dark', 0.18],
    [5.58, -3.72, 'croton', 'terra', 0.16],
    [5.46, -2.92, 'pothos', 'terra', 0.13],
    [5.56, -2.18, 'croton', 'green', 0.17],
    [5.48, -1.42, 'snake', 'dark', 0.19],
    [5.35, -3.32, 'pothos', 'green', 0.12],
  ];
  plantSpecs.forEach(([px, pz, st, potKind, pr], idx) => {
    const potMat = potKind === 'terra' ? mats.potTerracotta : potKind === 'green' ? mats.potCeramicGreen : mats.metalBlackFrame;
    const pl = buildPottedPlant(mats, {
      potMat,
      potR: pr,
      potH: pr * 1.15,
      style: st,
      seed: idx * 5 + 1,
    });
    pl.position.set(px, -0.04, pz);
    patio.add(pl);
  });

  // Cute small colorful parrot plaque on white Patio North garden wall
  const parrot = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.27), mats.parrotPlaque);
  parrot.position.set(5.32, 1.56, -4.94);
  patio.add(parrot);

  return {
    zones: { entry, sala, cocina, comedor, lavado, patio },
  };
}
