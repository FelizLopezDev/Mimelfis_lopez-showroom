import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  isColor = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 16;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Converts a grayscale heightmap canvas into a tangent-space RGB Normal Map via 3x3 Sobel filter,
 * producing crisp physical specular highlights on tile grout joints, wood grain pores, and fabric weaves.
 */
function heightCanvasToNormalTexture(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d')!;
  const src = hCtx.getImageData(0, 0, w, h).data;

  const [nCanvas, nCtx] = makeCanvas(w, h);
  const outImg = nCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(dX, dY, nz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round(((-dX * invLen) * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round(((-dY * invLen) * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round(((nz * invLen) * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  nCtx.putImageData(outImg, 0, 0);
  return finalizeTexture(nCanvas, repeatX, repeatY, false);
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface TilePBRSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

/**
 * High-definition 60x60cm White Calacatta/Carrara Glazed Porcelain Floor Tile (2x2 tile atlas = 1.20m x 1.20m)
 * With tangent-space Normal Map for rectified beveled grout joints and glossy clearcoat reflections.
 */
export function createCarraraTilePBR(repeatX: number, repeatY: number): TilePBRSet {
  const size = 512;
  const half = size / 2;
  const rand = mulberry32(202602);

  const [cCol, ctx] = makeCanvas(size, size);
  const [cHeight, htx] = makeCanvas(size, size);
  const [cRough, rtx] = makeCanvas(size, size);

  ctx.fillStyle = '#F5F4F0';
  ctx.fillRect(0, 0, size, size);

  htx.fillStyle = '#F2F2F2';
  htx.fillRect(0, 0, size, size);

  // Mirror-glazed porcelain face (very low roughness ~0.12)
  rtx.fillStyle = '#202020';
  rtx.fillRect(0, 0, size, size);

  for (let ty = 0; ty < 2; ty++) {
    for (let tx = 0; tx < 2; tx++) {
      const ox = tx * half;
      const oy = ty * half;
      const shade = Math.floor(243 + rand() * 7);
      ctx.fillStyle = `rgb(${shade}, ${shade - 1}, ${shade - 4})`;
      ctx.fillRect(ox + 2, oy + 2, half - 4, half - 4);

      ctx.save();
      ctx.beginPath();
      ctx.rect(ox + 2, oy + 2, half - 4, half - 4);
      ctx.clip();

      // Warm mineral clouding
      for (let w = 0; w < 5; w++) {
        const gx = ox + rand() * half;
        const gy = oy + rand() * half;
        const grad = ctx.createRadialGradient(gx, gy, 4, gx, gy, 108);
        grad.addColorStop(0, 'rgba(176, 173, 166, 0.16)');
        grad.addColorStop(0.55, 'rgba(198, 195, 189, 0.07)');
        grad.addColorStop(1, 'rgba(245, 244, 240, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(ox, oy, half, half);
      }

      // Multi-layered Carrara marble veins (broad soft wash + crisp mineral fissure)
      const veinCount = 3 + Math.floor(rand() * 3);
      for (let v = 0; v < veinCount; v++) {
        let px = ox - 20 + rand() * (half * 0.65);
        let py = oy + rand() * half;
        const angle = -0.58 + (rand() - 0.5) * 0.36;

        const pts: Array<[number, number]> = [[px, py]];
        for (let s = 1; s <= 15; s++) {
          px += Math.cos(angle) * 22 + (rand() - 0.5) * 13;
          py += Math.sin(angle) * 22 + (rand() - 0.5) * 13;
          pts.push([px, py]);
        }

        // Soft outer mineral halo
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let s = 1; s < pts.length; s++) ctx.lineTo(pts[s][0], pts[s][1]);
        ctx.strokeStyle = `rgba(164, 161, 155, ${0.14 + rand() * 0.12})`;
        ctx.lineWidth = 4.2 + rand() * 3.5;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Sharp graphite/taupe inner vein
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let s = 1; s < pts.length; s++) ctx.lineTo(pts[s][0], pts[s][1]);
        ctx.strokeStyle = `rgba(118, 116, 112, ${0.18 + rand() * 0.16})`;
        ctx.lineWidth = 1.1 + rand() * 1.3;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Beveled rectified tile edges & recessed grout lines
  const drawGrout = (target: CanvasRenderingContext2D, color: string, lw: number) => {
    target.strokeStyle = color;
    target.lineWidth = lw;
    for (const pos of [1, half, size - 1]) {
      target.beginPath();
      target.moveTo(pos, 0);
      target.lineTo(pos, size);
      target.stroke();

      target.beginPath();
      target.moveTo(0, pos);
      target.lineTo(size, pos);
      target.stroke();
    }
  };

  drawGrout(ctx, '#C5C2B9', 2.2);
  drawGrout(htx, '#9A9A9A', 5.0);
  drawGrout(htx, '#282828', 2.2);
  drawGrout(rtx, '#E2E2E2', 3.4);

  return {
    map: finalizeTexture(cCol, repeatX, repeatY, true),
    normalMap: heightCanvasToNormalTexture(cHeight, 2.2, repeatX, repeatY),
    roughnessMap: finalizeTexture(cRough, repeatX, repeatY, false),
  };
}

/**
 * Coralina / Travertine Cut-Stone Architectural Cladding PBR (for realistic Dominican 2-story exterior tower & portico accents)
 */
export function createCoralinaStonePBR(repeatX = 2, repeatY = 2): TilePBRSet {
  const size = 512;
  const rand = mulberry32(6161);
  const [cCol, ctx] = makeCanvas(size, size);
  const [cHeight, htx] = makeCanvas(size, size);
  const [cRough, rtx] = makeCanvas(size, size);

  ctx.fillStyle = '#EAE0CE';
  ctx.fillRect(0, 0, size, size);
  htx.fillStyle = '#DCDCDC';
  htx.fillRect(0, 0, size, size);
  rtx.fillStyle = '#B8B8B8';
  rtx.fillRect(0, 0, size, size);

  const rows = 4;
  const cols = 2;
  const rh = size / rows;
  const cw = size / cols;

  for (let r = 0; r < rows; r++) {
    const stagger = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const bx = c * cw + stagger;
      const by = r * rh;
      const v = Math.floor(226 + rand() * 16);
      ctx.fillStyle = `rgb(${v}, ${v - 11}, ${v - 27})`;
      ctx.fillRect(bx + 2, by + 2, cw - 4, rh - 4);

      // Natural travertine / coralina fossil pores
      for (let p = 0; p < 48; p++) {
        const px = bx + 6 + rand() * (cw - 12);
        const py = by + 6 + rand() * (rh - 12);
        const pw = 3 + rand() * 14;
        const ph = 1.5 + rand() * 3.5;
        ctx.fillStyle = 'rgba(168, 150, 124, 0.34)';
        ctx.fillRect(px, py, pw, ph);
        htx.fillStyle = '#787878';
        htx.fillRect(px, py, pw, ph);
      }

      // Ashlar stone mortar joints
      ctx.strokeStyle = '#C9BCAA';
      ctx.lineWidth = 3;
      ctx.strokeRect(bx + 1, by + 1, cw - 2, rh - 2);

      htx.strokeStyle = '#363636';
      htx.lineWidth = 3.5;
      htx.strokeRect(bx + 1, by + 1, cw - 2, rh - 2);
    }
  }

  return {
    map: finalizeTexture(cCol, repeatX, repeatY, true),
    normalMap: heightCanvasToNormalTexture(cHeight, 2.4, repeatX, repeatY),
    roughnessMap: finalizeTexture(cRough, repeatX, repeatY, false),
  };
}

/**
 * Staircase Grey-Taupe Wavy Marble Porcelain with 3 anti-slip nosing grooves
 */
export function createStairMarbleTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 256);
  const rand = mulberry32(9911);

  const baseGrad = ctx.createLinearGradient(0, 0, 0, 256);
  baseGrad.addColorStop(0, '#9E9B93');
  baseGrad.addColorStop(0.5, '#AFA9A0');
  baseGrad.addColorStop(1, '#8C8880');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 512, 256);

  for (let i = 0; i < 24; i++) {
    const y0 = (i / 24) * 256;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    for (let x = 0; x <= 512; x += 16) {
      const wave =
        Math.sin(x * 0.018 + i * 0.9) * 9 + Math.cos(x * 0.042 - i * 0.5) * 4 + (rand() - 0.5) * 2;
      ctx.lineTo(x, y0 + wave);
    }
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(236, 233, 226, 0.28)' : 'rgba(76, 72, 65, 0.25)';
    ctx.lineWidth = 2 + rand() * 4;
    ctx.stroke();
  }

  for (const gy of [218, 228, 238]) {
    ctx.fillStyle = 'rgba(54, 50, 44, 0.65)';
    ctx.fillRect(0, gy, 512, 3);
    ctx.fillStyle = 'rgba(238, 235, 228, 0.42)';
    ctx.fillRect(0, gy + 3, 512, 1.5);
  }

  return finalizeTexture(canvas, 1, 1, true);
}

/**
 * Bathroom Warm Grey Veined Marble Wall Tile (60x120cm)
 */
export function createBathGreyTileTexture(repeatX: number, repeatY: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  const rand = mulberry32(4455);

  ctx.fillStyle = '#9D9A95';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 20; i++) {
    let x = -30;
    let y = rand() * 512;
    ctx.beginPath();
    ctx.moveTo(x, y);
    while (x < 540) {
      x += 28;
      y += -14 + rand() * 26;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(236,234,230,0.25)' : 'rgba(104,101,96,0.26)';
    ctx.lineWidth = 1.5 + rand() * 3.5;
    ctx.stroke();
  }

  ctx.strokeStyle = '#C2BFBA';
  ctx.lineWidth = 2.2;
  ctx.strokeRect(1, 1, 510, 254);
  ctx.strokeRect(1, 257, 510, 254);

  return finalizeTexture(canvas, repeatX, repeatY, true);
}

export type WoodVariant = 'honeyTeak' | 'darkMahogany' | 'lightOak' | 'walnutPlinth';

export function createWoodTexture(
  variant: WoodVariant,
  repeatX = 1,
  repeatY = 1,
): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} {
  const [cCol, ctx] = makeCanvas(512, 512);
  const [cHeight, htx] = makeCanvas(512, 512);
  const rand = mulberry32(
    variant === 'honeyTeak' ? 101 : variant === 'darkMahogany' ? 202 : variant === 'lightOak' ? 303 : 404,
  );

  const palette =
    variant === 'honeyTeak'
      ? { base: '#A96534', dark: 'rgba(88, 42, 14, 0.28)', light: 'rgba(212, 148, 92, 0.22)' }
      : variant === 'darkMahogany'
        ? { base: '#4C2013', dark: 'rgba(26, 8, 3, 0.42)', light: 'rgba(122, 58, 36, 0.24)' }
        : variant === 'lightOak'
          ? { base: '#CFA67B', dark: 'rgba(155, 114, 72, 0.24)', light: 'rgba(238, 210, 176, 0.24)' }
          : { base: '#2B211B', dark: 'rgba(12, 8, 5, 0.45)', light: 'rgba(72, 54, 42, 0.22)' };

  ctx.fillStyle = palette.base;
  ctx.fillRect(0, 0, 512, 512);

  htx.fillStyle = '#808080';
  htx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 180; i++) {
    const x = rand() * 512;
    const w = 0.9 + rand() * 3.2;
    ctx.beginPath();
    htx.beginPath();
    ctx.moveTo(x, 0);
    htx.moveTo(x, 0);
    for (let y = 0; y <= 512; y += 24) {
      const dx = Math.sin(y * 0.016 + i * 0.35) * 6 + Math.cos(y * 0.045) * 2;
      ctx.lineTo(x + dx, y);
      htx.lineTo(x + dx, y);
    }
    ctx.strokeStyle = i % 3 === 0 ? palette.light : palette.dark;
    ctx.lineWidth = w;
    ctx.stroke();

    htx.strokeStyle = i % 2 === 0 ? 'rgba(165,165,165,0.32)' : 'rgba(85,85,85,0.32)';
    htx.lineWidth = 1.3;
    htx.stroke();
  }

  return {
    map: finalizeTexture(cCol, repeatX, repeatY, true),
    normalMap: heightCanvasToNormalTexture(cHeight, 1.5, repeatX, repeatY),
  };
}

export function createPlasterNormalTexture(repeatX = 6, repeatY = 2): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const rand = mulberry32(777);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3400; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const v = Math.floor(112 + rand() * 32);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2, 2);
  }
  return heightCanvasToNormalTexture(canvas, 0.85, repeatX, repeatY);
}

/**
 * Soft elliptical radial contact-shadow texture placed beneath beds, sofas, tables, and dressers
 * for instant grounded physical presence.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 124);
  grad.addColorStop(0, 'rgba(15, 18, 24, 0.44)');
  grad.addColorStop(0.55, 'rgba(15, 18, 24, 0.19)');
  grad.addColorStop(1, 'rgba(15, 18, 24, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  return finalizeTexture(canvas, 1, 1, true);
}

/**
 * Woven Upholstery, Quilted Bedspreads with Diamond Stitching Normals, Rugs & Blinds
 */
export function createTextileTextures() {
  // 1. Soft Beige Chenille/Linen Upholstery + Weave Normal Map
  const [cBeige, btx] = makeCanvas(256, 256);
  const [hBeige, hbtx] = makeCanvas(256, 256);
  btx.fillStyle = '#D2C9BD';
  btx.fillRect(0, 0, 256, 256);
  hbtx.fillStyle = '#808080';
  hbtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) {
    btx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(115,104,92,0.10)';
    btx.fillRect(0, y, 256, 2);
    hbtx.fillStyle = y % 8 === 0 ? '#A4A4A4' : '#646464';
    hbtx.fillRect(0, y, 256, 2);
  }
  for (let x = 0; x < 256; x += 4) {
    btx.fillStyle = 'rgba(130,118,105,0.08)';
    btx.fillRect(x, 0, 2, 256);
    hbtx.fillStyle = 'rgba(150,150,150,0.35)';
    hbtx.fillRect(x, 0, 2, 256);
  }
  const beigeLinen = finalizeTexture(cBeige, 5, 5, true);
  const beigeLinenNormal = heightCanvasToNormalTexture(hBeige, 1.35, 5, 5);

  // Shared Quilted Diamond Stitching Normal Map for realistic padded bedspreads
  const [hQuilt, qtx] = makeCanvas(256, 256);
  qtx.fillStyle = '#D8D8D8';
  qtx.fillRect(0, 0, 256, 256);
  qtx.strokeStyle = '#525252';
  qtx.lineWidth = 3;
  for (let offset = -256; offset <= 512; offset += 42) {
    qtx.beginPath();
    qtx.moveTo(offset, 0);
    qtx.lineTo(offset + 256, 256);
    qtx.stroke();

    qtx.beginPath();
    qtx.moveTo(offset + 256, 0);
    qtx.lineTo(offset, 256);
    qtx.stroke();
  }
  const quiltNormal = heightCanvasToNormalTexture(hQuilt, 1.8, 4, 4);

  // 2. Tropical Botanical Floral Throw Pillow (dense detailed petals & foliage for spherical UVs)
  const [cFloral, ftx] = makeCanvas(512, 512);
  const randFl = mulberry32(3344);
  ftx.fillStyle = '#F2EDE4';
  ftx.fillRect(0, 0, 512, 512);
  const floralPalette = ['#1E5B4F', '#2E7A66', '#D64527', '#E68A2E', '#9E2B22', '#F0BE48'];
  for (let i = 0; i < 95; i++) {
    const bx = randFl() * 512;
    const by = randFl() * 512;
    const rx = 14 + randFl() * 26;
    const ry = 8 + randFl() * 16;
    const rot = randFl() * Math.PI;
    ftx.fillStyle = floralPalette[i % floralPalette.length];
    ftx.beginPath();
    ftx.ellipse(bx, by, rx, ry, rot, 0, Math.PI * 2);
    ftx.fill();
  }
  const floralPillow = finalizeTexture(cFloral, 2, 1.5, true);

  // 3. Master Bed Pink & White Fine Pinstripe Quilt (Photo 2 & 4)
  const [cPink, ptx] = makeCanvas(256, 256);
  ptx.fillStyle = '#EED8D4';
  ptx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 6) {
    ptx.fillStyle = '#C79690';
    ptx.fillRect(x, 0, 2, 256);
  }
  const pinkStripedQuilt = finalizeTexture(cPink, 8, 8, true);

  // 4. Bedroom 2 Navy Blue Windowpane Plaid Quilt (Photo 8)
  const [cNavy, ntx] = makeCanvas(256, 256);
  ntx.fillStyle = '#19263C';
  ntx.fillRect(0, 0, 256, 256);
  ntx.strokeStyle = 'rgba(238, 242, 248, 0.76)';
  ntx.lineWidth = 2.2;
  for (let p = 16; p < 256; p += 32) {
    ntx.beginPath();
    ntx.moveTo(p, 0);
    ntx.lineTo(p, 256);
    ntx.stroke();

    ntx.beginPath();
    ntx.moveTo(0, p);
    ntx.lineTo(256, p);
    ntx.stroke();
  }
  const navyPlaidQuilt = finalizeTexture(cNavy, 5, 5, true);

  // 5. Bedroom 2 Geometric Black/White Pillow (Photo 8)
  const [cGeo, gtx] = makeCanvas(256, 256);
  gtx.fillStyle = '#ECEEF2';
  gtx.fillRect(0, 0, 256, 256);
  gtx.strokeStyle = '#28303D';
  gtx.lineWidth = 3;
  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 256; x += 32) {
      gtx.strokeRect(x, y, 32, 32);
      gtx.beginPath();
      gtx.moveTo(x, y);
      gtx.lineTo(x + 32, y + 32);
      gtx.moveTo(x + 32, y);
      gtx.lineTo(x, y + 32);
      gtx.stroke();
    }
  }
  const geoPillow = finalizeTexture(cGeo, 2, 1, true);

  // 6. Bedroom 3 Blue & White Botanical Toile Bedspread (Photo 7)
  const [cToile, ttx] = makeCanvas(256, 256);
  const rand = mulberry32(828);
  ttx.fillStyle = '#ECEEF1';
  ttx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 85; i++) {
    const cx = rand() * 256;
    const cy = rand() * 256;
    const r = 6 + rand() * 15;
    ttx.fillStyle = i % 2 === 0 ? 'rgba(52, 82, 126, 0.42)' : 'rgba(86, 114, 154, 0.30)';
    ttx.beginPath();
    ttx.arc(cx, cy, r, 0, Math.PI * 2);
    ttx.fill();
  }
  const blueToileQuilt = finalizeTexture(cToile, 4, 4, true);

  // 7. Bedroom 3 Amber/Brown Leopard Curtain Drape (Photo 7)
  const [cLeo, ltx] = makeCanvas(256, 256);
  const randL = mulberry32(515);
  ltx.fillStyle = '#B98548';
  ltx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 95; i++) {
    const cx = randL() * 256;
    const cy = randL() * 256;
    ltx.fillStyle = '#3B2312';
    ltx.beginPath();
    ltx.arc(cx, cy, 5 + randL() * 6, 0, Math.PI * 2);
    ltx.fill();
    ltx.fillStyle = '#8C5828';
    ltx.beginPath();
    ltx.arc(cx + 1, cy + 1, 2.5 + randL() * 3, 0, Math.PI * 2);
    ltx.fill();
  }
  const leopardDrape = finalizeTexture(cLeo, 2, 2, true);

  // 8. Zebra Roller Blind (Sheer Elegance)
  const [cZebra, ztx] = makeCanvas(256, 256);
  for (let y = 0; y < 256; y += 32) {
    ztx.fillStyle = '#CFD3D8';
    ztx.fillRect(0, y, 256, 18);
    ztx.fillStyle = '#F7FAFC';
    ztx.fillRect(0, y + 18, 256, 14);
  }
  const zebraBlind = finalizeTexture(cZebra, 1, 3, true);

  // 9. Woven Jute/Cream Low-Pile Area Rug Texture
  const [cRug, rtx] = makeCanvas(256, 256);
  rtx.fillStyle = '#DDD4C5';
  rtx.fillRect(0, 0, 256, 256);
  rtx.strokeStyle = '#C3B6A2';
  rtx.lineWidth = 8;
  rtx.strokeRect(12, 12, 232, 232);
  for (let y = 0; y < 256; y += 3) {
    rtx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(130,115,96,0.10)';
    rtx.fillRect(0, y, 256, 1.5);
  }
  const wovenRug = finalizeTexture(cRug, 1, 1, true);

  return {
    beigeLinen,
    beigeLinenNormal,
    quiltNormal,
    floralPillow,
    pinkStripedQuilt,
    navyPlaidQuilt,
    geoPillow,
    blueToileQuilt,
    leopardDrape,
    zebraBlind,
    wovenRug,
  };
}

/**
 * Custom Wall Art Textures ("God is my REFUGE", hallway succulents, Bedroom 3 script)
 */
export function createWallArtTextures() {
  const [cRef, rtx] = makeCanvas(1024, 440);
  rtx.fillStyle = '#EAE6DF';
  rtx.fillRect(0, 0, 1024, 440);
  rtx.strokeStyle = 'rgba(160, 152, 140, 0.28)';
  rtx.lineWidth = 2;
  for (const py of [110, 220, 330]) {
    rtx.beginPath();
    rtx.moveTo(0, py);
    rtx.lineTo(1024, py);
    rtx.stroke();
  }
  rtx.fillStyle = '#262422';
  rtx.font = 'italic 76px Georgia, serif';
  rtx.textAlign = 'center';
  rtx.fillText('God is my  REFUGE', 512, 215);
  rtx.font = '500 28px "Helvetica Neue", sans-serif';
  rtx.fillStyle = '#524E4A';
  rtx.fillText('P S A L M   4 6', 512, 305);
  const refugeSign = finalizeTexture(cRef, 1, 1, true);

  const [cSuc, stx] = makeCanvas(512, 320);
  stx.fillStyle = '#F0EFEA';
  stx.fillRect(0, 0, 512, 320);
  for (const px of [110, 256, 402]) {
    stx.fillStyle = '#DCDAD3';
    stx.fillRect(px - 36, 185, 72, 76);
    stx.fillStyle = '#4F7A4E';
    stx.beginPath();
    stx.arc(px, 160, 40, 0, Math.PI * 2);
    stx.fill();
    stx.fillStyle = '#739E6E';
    stx.beginPath();
    stx.arc(px - 8, 154, 24, 0, Math.PI * 2);
    stx.fill();
  }
  const succulentArt = finalizeTexture(cSuc, 1, 1, true);

  const [cB3, b3tx] = makeCanvas(768, 300);
  b3tx.fillStyle = '#F5F3EE';
  b3tx.fillRect(0, 0, 768, 300);
  b3tx.fillStyle = '#2A2827';
  b3tx.font = 'italic 54px Georgia, serif';
  b3tx.textAlign = 'center';
  b3tx.fillText('Blessed & Grateful Home', 384, 168);
  const bed3Sign = finalizeTexture(cB3, 1, 1, true);

  return {
    refugeSign,
    succulentArt,
    bed3Sign,
  };
}

/**
 * Grey Veined Architectural Stone Cladding PBR (front stairwell tower vertical panel in Photo 1)
 */
export function createGreyFacadeStonePBR(repeatX = 1, repeatY = 3) {
  const [cCol, ctx] = makeCanvas(512, 512);
  const [cHgt, htx] = makeCanvas(512, 512);

  ctx.fillStyle = '#7E8288';
  ctx.fillRect(0, 0, 512, 512);
  htx.fillStyle = '#888888';
  htx.fillRect(0, 0, 512, 512);

  // Subtle horizontal stone slab joints
  for (let y = 0; y < 512; y += 128) {
    ctx.fillStyle = y % 256 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(30,32,36,0.05)';
    ctx.fillRect(0, y, 512, 128);
    ctx.fillStyle = 'rgba(42,45,50,0.45)';
    ctx.fillRect(0, y, 512, 2);
    htx.fillStyle = '#3A3A3A';
    htx.fillRect(0, y, 512, 3);
  }

  // Diagonal natural marble/slate light & dark veins (matching Photo 1 stone cladding)
  for (let i = 0; i < 26; i++) {
    const startX = ((i * 73) % 560) - 40;
    const startY = (i * 59) % 512;
    ctx.strokeStyle =
      i % 3 === 0
        ? 'rgba(232, 235, 240, 0.34)'
        : i % 2 === 0
          ? 'rgba(196, 200, 206, 0.24)'
          : 'rgba(58, 62, 68, 0.28)';
    ctx.lineWidth = 1.4 + (i % 4) * 1.1;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.bezierCurveTo(
      startX + 95,
      startY - 38 + (i % 5) * 12,
      startX + 210,
      startY - 92 + (i % 3) * 18,
      startX + 340,
      startY - 145,
    );
    ctx.stroke();

    htx.strokeStyle = i % 2 === 0 ? '#9C9C9C' : '#727272';
    htx.lineWidth = 2;
    htx.beginPath();
    htx.moveTo(startX, startY);
    htx.lineTo(startX + 280, startY - 120);
    htx.stroke();
  }

  return {
    map: finalizeTexture(cCol, repeatX, repeatY, true),
    normalMap: heightCanvasToNormalTexture(cHgt, 1.35, repeatX, repeatY),
  };
}

/**
 * Warm Wood-Look Porcelain Plank Tile PBR (3rd-level rooftop terrace floor & baseboards in Photos 2 & 3)
 */
export function createTerraceWoodPorcelainPBR(repeatX = 5, repeatY = 5) {
  const [cCol, ctx] = makeCanvas(512, 512);
  const [cHgt, htx] = makeCanvas(512, 512);

  ctx.fillStyle = '#B89B7B';
  ctx.fillRect(0, 0, 512, 512);
  htx.fillStyle = '#DCDCDC';
  htx.fillRect(0, 0, 512, 512);

  const plankRows = 8;
  const rowH = 512 / plankRows; // 64px per plank width (~20 cm real plank)
  const tones = ['#BFA282', '#B39574', '#C5A98A', '#AD8E6D', '#BA9D7D', '#C2A687'];

  for (let r = 0; r < plankRows; r++) {
    const y0 = r * rowH;
    const offset = ((r * 173) % 256);
    for (let c = -1; c <= 2; c++) {
      const x0 = c * 256 + offset;
      const tone = tones[(r * 3 + c + 4) % tones.length];
      ctx.fillStyle = tone;
      ctx.fillRect(x0 + 1.5, y0 + 1.5, 253, rowH - 3);

      // Subtle warm oak/teak ceramic wood grain streaks
      for (let g = 0; g < 14; g++) {
        const gy = y0 + 4 + (g / 14) * (rowH - 8);
        ctx.strokeStyle =
          g % 2 === 0 ? 'rgba(92, 66, 42, 0.13)' : 'rgba(245, 228, 206, 0.11)';
        ctx.lineWidth = 1 + (g % 2) * 0.8;
        ctx.beginPath();
        ctx.moveTo(x0 + 2, gy);
        ctx.bezierCurveTo(
          x0 + 85,
          gy + ((g % 3) - 1) * 2.4,
          x0 + 170,
          gy - ((g % 3) - 1) * 2.4,
          x0 + 254,
          gy,
        );
        ctx.stroke();
      }

      // Grout joints between wood-porcelain planks
      ctx.fillStyle = '#8F7962';
      ctx.fillRect(x0, y0, 2.2, rowH);
      htx.fillStyle = '#555555';
      htx.fillRect(x0, y0, 3, rowH);
    }
    ctx.fillStyle = '#8F7962';
    ctx.fillRect(0, y0, 512, 2.2);
    htx.fillStyle = '#555555';
    htx.fillRect(0, y0, 512, 3);
  }

  return {
    map: finalizeTexture(cCol, repeatX, repeatY, true),
    normalMap: heightCanvasToNormalTexture(cHgt, 1.4, repeatX, repeatY),
  };
}

