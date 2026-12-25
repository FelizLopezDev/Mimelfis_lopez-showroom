import * as THREE from 'three';

/** Deterministic PRNG so textures look identical across renders */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  wrap: THREE.Wrapping = THREE.RepeatWrapping
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/** Smooth 1D/2D marble vein helper */
function drawMarbleVeins(
  ctx: CanvasRenderingContext2D,
  size: number,
  count: number,
  color: string,
  widthMin: number,
  widthMax: number,
  alphaMin: number,
  alphaMax: number,
  seed: number,
  diagonalBias = 0.65
) {
  const rnd = mulberry32(seed);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let i = 0; i < count; i++) {
    let x = rnd() * size;
    let y = rnd() * size;
    let angle = (rnd() * 0.6 - 0.3) + diagonalBias;
    const steps = 18 + Math.floor(rnd() * 28);
    const baseW = widthMin + rnd() * (widthMax - widthMin);
    const alpha = alphaMin + rnd() * (alphaMax - alphaMin);

    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha;

    let prevX = x;
    let prevY = y;
    for (let s = 0; s < steps; s++) {
      angle += (rnd() - 0.5) * 0.55;
      const len = (size / 26) * (0.6 + rnd() * 0.8);
      x += Math.cos(angle) * len;
      y += Math.sin(angle) * len;

      const t = 1 - Math.abs((s / steps) * 2 - 1);
      ctx.lineWidth = Math.max(0.6, baseW * (0.35 + t * 0.9));
      ctx.beginPath();
      ctx.moveTo(prevX, prevY);
      ctx.lineTo(x, y);
      ctx.stroke();

      // Occasional delicate secondary fork
      if (rnd() > 0.72) {
        ctx.save();
        ctx.globalAlpha = alpha * 0.55;
        ctx.lineWidth = Math.max(0.5, baseW * 0.38);
        const fa = angle + (rnd() > 0.5 ? 0.55 : -0.55);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(fa) * len * 1.3, y + Math.sin(fa) * len * 1.3);
        ctx.stroke();
        ctx.restore();
      }
      prevX = x;
      prevY = y;
    }
  }
  ctx.globalAlpha = 1;
}

export interface TextureLibrary {
  floorTileColor: THREE.CanvasTexture;
  floorTileRough: THREE.CanvasTexture;
  floorTileBump: THREE.CanvasTexture;
  calacattaColor: THREE.CanvasTexture;
  calacattaBump: THREE.CanvasTexture;
  patioPlankColor: THREE.CanvasTexture;
  patioPlankBump: THREE.CanvasTexture;
  stairTileColor: THREE.CanvasTexture;
  stairTileBump: THREE.CanvasTexture;
  plasterBump: THREE.CanvasTexture;
  woodDoorColor: THREE.CanvasTexture;
  woodDoorBump: THREE.CanvasTexture;
  mahoganyColor: THREE.CanvasTexture;
  hydraulicColor: THREE.CanvasTexture;
  hydraulicBump: THREE.CanvasTexture;
  bathTileColor: THREE.CanvasTexture;
  bathHexBandColor: THREE.CanvasTexture;
  brushedSteelColor: THREE.CanvasTexture;
  brushedSteelRough: THREE.CanvasTexture;
  fabricLightColor: THREE.CanvasTexture;
  fabricBump: THREE.CanvasTexture;
  throwBlanketColor: THREE.CanvasTexture;
  tableRunnerColor: THREE.CanvasTexture;
  patioCushionColor: THREE.CanvasTexture;
  concreteColor: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  paintingColor: THREE.CanvasTexture;
  parrotPlaqueColor: THREE.CanvasTexture;
  contactShadowTex: THREE.CanvasTexture;
  dispose: () => void;
}

export function createTextureLibrary(maxAnisotropy: number): TextureLibrary {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));
  const created: THREE.CanvasTexture[] = [];
  const track = (t: THREE.CanvasTexture) => {
    created.push(t);
    return t;
  };

  // 1. Glossy White Marble-Veined Porcelain Floor Tile (2x2 tiles per repeat = 1.44m)
  const [ftC, ftCtx] = makeCanvas(1024, 1024);
  const [ftR, ftRCtx] = makeCanvas(512, 512);
  const [ftB, ftBCtx] = makeCanvas(512, 512);
  const rndFloor = mulberry32(101);

  ftCtx.fillStyle = '#f2f2ef';
  ftCtx.fillRect(0, 0, 1024, 1024);
  // Subtle per-tile tonal variation (2x2 tiles)
  for (let ty = 0; ty < 2; ty++) {
    for (let tx = 0; tx < 2; tx++) {
      const shade = 238 + Math.floor(rndFloor() * 10);
      ftCtx.fillStyle = `rgb(${shade},${shade},${shade - 2})`;
      ftCtx.fillRect(tx * 512, ty * 512, 512, 512);
      ftCtx.save();
      ftCtx.beginPath();
      ftCtx.rect(tx * 512, ty * 512, 512, 512);
      ftCtx.clip();
      ftCtx.translate(tx * 512, ty * 512);
      // Soft cloudy grey undertone
      for (let c = 0; c < 6; c++) {
        const g = ftCtx.createRadialGradient(
          rndFloor() * 512, rndFloor() * 512, 10,
          rndFloor() * 512, rndFloor() * 512, 220
        );
        g.addColorStop(0, 'rgba(182,186,188,0.16)');
        g.addColorStop(1, 'rgba(240,240,238,0)');
        ftCtx.fillStyle = g;
        ftCtx.fillRect(0, 0, 512, 512);
      }
      drawMarbleVeins(ftCtx, 512, 5, '#8b9196', 2.0, 6.5, 0.14, 0.36, 200 + tx * 17 + ty * 31, 0.55 + rndFloor() * 0.4);
      drawMarbleVeins(ftCtx, 512, 9, '#697075', 0.8, 2.4, 0.1, 0.28, 300 + tx * 13 + ty * 29, 0.65);
      ftCtx.restore();
    }
  }
  // Thin delicate grout seams
  ftCtx.strokeStyle = '#c8cbc9';
  ftCtx.lineWidth = 4;
  ftCtx.strokeRect(2, 2, 1020, 1020);
  ftCtx.beginPath();
  ftCtx.moveTo(512, 0); ftCtx.lineTo(512, 1024);
  ftCtx.moveTo(0, 512); ftCtx.lineTo(1024, 512);
  ftCtx.stroke();

  // Roughness: very glossy tile body (~0.08–0.14), matte grout (~0.75)
  ftRCtx.fillStyle = '#1b1b1b';
  ftRCtx.fillRect(0, 0, 512, 512);
  drawMarbleVeins(ftRCtx, 512, 12, '#3a3a3a', 1, 4, 0.22, 0.45, 222, 0.6);
  ftRCtx.strokeStyle = '#c8c8c8';
  ftRCtx.lineWidth = 3;
  ftRCtx.strokeRect(1.5, 1.5, 509, 509);
  ftRCtx.beginPath();
  ftRCtx.moveTo(256, 0); ftRCtx.lineTo(256, 512);
  ftRCtx.moveTo(0, 256); ftRCtx.lineTo(512, 256);
  ftRCtx.stroke();

  // Bump: flat tile, recessed grout
  ftBCtx.fillStyle = '#e8e8e8';
  ftBCtx.fillRect(0, 0, 512, 512);
  ftBCtx.strokeStyle = '#404040';
  ftBCtx.lineWidth = 4;
  ftBCtx.strokeRect(1.5, 1.5, 509, 509);
  ftBCtx.beginPath();
  ftBCtx.moveTo(256, 0); ftBCtx.lineTo(256, 512);
  ftBCtx.moveTo(0, 256); ftBCtx.lineTo(512, 256);
  ftBCtx.stroke();

  // 2. Calacatta Warm Cream Quartz (kitchen waterfall peninsula & backsplash)
  const [cqC, cqCtx] = makeCanvas(512, 512);
  const [cqB, cqBCtx] = makeCanvas(512, 512);
  cqCtx.fillStyle = '#eee8dd';
  cqCtx.fillRect(0, 0, 512, 512);
  drawMarbleVeins(cqCtx, 512, 7, '#a5a096', 5.0, 14.0, 0.22, 0.46, 405, 0.78);
  drawMarbleVeins(cqCtx, 512, 10, '#7d7a73', 1.2, 4.0, 0.16, 0.38, 406, 0.82);
  drawMarbleVeins(cqCtx, 512, 6, '#c2b39c', 1.0, 3.0, 0.14, 0.28, 407, 0.72);
  cqBCtx.fillStyle = '#dddddd';
  cqBCtx.fillRect(0, 0, 512, 512);
  drawMarbleVeins(cqBCtx, 512, 10, '#b0b0b0', 1.5, 5.0, 0.25, 0.45, 405, 0.78);

  // 3. Patio 1 Wood-Look Ceramic Planks
  const [ppC, ppCtx] = makeCanvas(512, 512);
  const [ppB, ppBCtx] = makeCanvas(512, 512);
  const rndWoodP = mulberry32(512);
  const plankRows = 4;
  const rowH = 512 / plankRows;
  ppCtx.fillStyle = '#c4a684';
  ppCtx.fillRect(0, 0, 512, 512);
  ppBCtx.fillStyle = '#dcdcdc';
  ppBCtx.fillRect(0, 0, 512, 512);

  for (let r = 0; r < plankRows; r++) {
    const offset = r % 2 === 0 ? 0 : 256;
    for (let k = -1; k < 2; k++) {
      const px = k * 512 + offset;
      const py = r * rowH;
      const tone = 180 + Math.floor(rndWoodP() * 24);
      const red = Math.min(230, tone + 16);
      const grn = Math.min(210, tone - 8);
      const blu = Math.min(180, tone - 40);
      ppCtx.fillStyle = `rgb(${red},${grn},${blu})`;
      ppCtx.fillRect(px, py, 512, rowH);

      // Fine wood grain lines
      for (let g = 0; g < 26; g++) {
        const gy = py + (g / 26) * rowH + (rndWoodP() - 0.5) * 3;
        ppCtx.strokeStyle = rndWoodP() > 0.5 ? 'rgba(115,82,52,0.18)' : 'rgba(225,202,175,0.16)';
        ppCtx.lineWidth = 1 + rndWoodP() * 2.2;
        ppCtx.beginPath();
        ppCtx.moveTo(px, gy);
        ppCtx.bezierCurveTo(px + 170, gy + (rndWoodP() - 0.5) * 8, px + 340, gy + (rndWoodP() - 0.5) * 8, px + 512, gy);
        ppCtx.stroke();
      }
      // Subtle knot
      if (rndWoodP() > 0.45) {
        const kx = px + 80 + rndWoodP() * 340;
        const ky = py + 24 + rndWoodP() * (rowH - 48);
        const kg = ppCtx.createRadialGradient(kx, ky, 1, kx, ky, 16);
        kg.addColorStop(0, 'rgba(90,60,38,0.45)');
        kg.addColorStop(1, 'rgba(90,60,38,0)');
        ppCtx.fillStyle = kg;
        ppCtx.fillRect(kx - 20, ky - 20, 40, 40);
      }
      // Grout seams
      ppCtx.strokeStyle = 'rgba(92,76,60,0.42)';
      ppCtx.lineWidth = 2.5;
      ppCtx.strokeRect(px + 1, py + 1, 510, rowH - 2);
      ppBCtx.strokeStyle = '#404040';
      ppBCtx.lineWidth = 3;
      ppBCtx.strokeRect(px + 1, py + 1, 510, rowH - 2);
    }
  }

  // 4. Gray Veined Stair Porcelain
  const [stC, stCtx] = makeCanvas(512, 512);
  const [stB, stBCtx] = makeCanvas(512, 512);
  stCtx.fillStyle = '#6f7478';
  stCtx.fillRect(0, 0, 512, 512);
  drawMarbleVeins(stCtx, 512, 8, '#b4b9bc', 2, 7, 0.25, 0.5, 610, 0.22);
  drawMarbleVeins(stCtx, 512, 10, '#44484b', 1.2, 4, 0.22, 0.4, 611, 0.28);
  stBCtx.fillStyle = '#d8d8d8';
  stBCtx.fillRect(0, 0, 512, 512);
  drawMarbleVeins(stBCtx, 512, 8, '#9e9e9e', 1, 3, 0.25, 0.45, 610, 0.22);

  // 5. Subtle Plaster Wall Micro-Bump
  const [plB, plBCtx] = makeCanvas(256, 256);
  const rndPl = mulberry32(701);
  plBCtx.fillStyle = '#808080';
  plBCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4500; i++) {
    const v = 114 + Math.floor(rndPl() * 28);
    plBCtx.fillStyle = `rgb(${v},${v},${v})`;
    plBCtx.fillRect(rndPl() * 256, rndPl() * 256, 2, 2);
  }

  // 6. Warm Cedar / Honey Wood Doors
  const [wdC, wdCtx] = makeCanvas(512, 512);
  const [wdB, wdBCtx] = makeCanvas(512, 512);
  const rndWd = mulberry32(802);
  wdCtx.fillStyle = '#a86c3b';
  wdCtx.fillRect(0, 0, 512, 512);
  wdBCtx.fillStyle = '#909090';
  wdBCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 120; i++) {
    const x = rndWd() * 512;
    const w = 2 + rndWd() * 14;
    wdCtx.fillStyle = rndWd() > 0.5 ? `rgba(125,74,34,${0.12 + rndWd() * 0.16})` : `rgba(196,138,82,${0.1 + rndWd() * 0.14})`;
    wdCtx.fillRect(x, 0, w, 512);
    wdBCtx.fillStyle = rndWd() > 0.5 ? 'rgba(60,60,60,0.18)' : 'rgba(200,200,200,0.14)';
    wdBCtx.fillRect(x, 0, w * 0.6, 512);
  }
  // Subtle horizontal modern panel grooves
  wdCtx.strokeStyle = 'rgba(72,40,16,0.45)';
  wdCtx.lineWidth = 3;
  [128, 256, 384].forEach((gy) => {
    wdCtx.beginPath();
    wdCtx.moveTo(0, gy);
    wdCtx.lineTo(512, gy);
    wdCtx.stroke();
  });

  // 7. Dark Carved Mahogany (dining table & 6 chairs + TV credenza variant)
  const [mhC, mhCtx] = makeCanvas(512, 512);
  const rndMh = mulberry32(850);
  mhCtx.fillStyle = '#4a2315';
  mhCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 130; i++) {
    mhCtx.fillStyle = rndMh() > 0.5 ? 'rgba(34,12,6,0.28)' : 'rgba(112,56,30,0.18)';
    mhCtx.fillRect(rndMh() * 512, 0, 2 + rndMh() * 10, 512);
  }

  // 8. Patterned Hydraulic Ceramic Tile (Laundry Backsplash)
  const [hyC, hyCtx] = makeCanvas(512, 512);
  const [hyB, hyBCtx] = makeCanvas(512, 512);
  const motifs = ['#8b8e8d', '#a69888', '#6b757d', '#c7c1b8'];
  const rndHy = mulberry32(905);
  hyCtx.fillStyle = '#d9d5ce';
  hyCtx.fillRect(0, 0, 512, 512);
  hyBCtx.fillStyle = '#e0e0e0';
  hyBCtx.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const ox = col * 128;
      const oy = row * 128;
      const bg = motifs[Math.floor(rndHy() * motifs.length)];
      hyCtx.fillStyle = bg;
      hyCtx.fillRect(ox + 2, oy + 2, 124, 124);
      hyCtx.strokeStyle = '#ece9e2';
      hyCtx.fillStyle = '#ece9e2';
      hyCtx.lineWidth = 3;
      const cx = ox + 64;
      const cy = oy + 64;
      const kind = (row + col * 3) % 4;
      if (kind === 0) {
        // Diamond star
        hyCtx.beginPath();
        hyCtx.moveTo(cx, oy + 14); hyCtx.lineTo(ox + 114, cy);
        hyCtx.lineTo(cx, oy + 114); hyCtx.lineTo(ox + 14, cy);
        hyCtx.closePath();
        hyCtx.stroke();
        hyCtx.beginPath(); hyCtx.arc(cx, cy, 18, 0, Math.PI * 2); hyCtx.fill();
      } else if (kind === 1) {
        // Quatrefoil petals
        for (let a = 0; a < 4; a++) {
          const ang = (a * Math.PI) / 2;
          hyCtx.beginPath();
          hyCtx.arc(cx + Math.cos(ang) * 24, cy + Math.sin(ang) * 24, 16, 0, Math.PI * 2);
          hyCtx.stroke();
        }
        hyCtx.beginPath(); hyCtx.arc(cx, cy, 10, 0, Math.PI * 2); hyCtx.fill();
      } else if (kind === 2) {
        // Cross lattice
        hyCtx.strokeRect(ox + 22, oy + 22, 84, 84);
        hyCtx.beginPath();
        hyCtx.moveTo(ox + 10, oy + 10); hyCtx.lineTo(ox + 118, oy + 118);
        hyCtx.moveTo(ox + 118, oy + 10); hyCtx.lineTo(ox + 10, oy + 118);
        hyCtx.stroke();
      } else {
        // Concentric geometric floral
        hyCtx.beginPath(); hyCtx.arc(cx, cy, 42, 0, Math.PI * 2); hyCtx.stroke();
        hyCtx.beginPath(); hyCtx.arc(cx, cy, 22, 0, Math.PI * 2); hyCtx.stroke();
        hyCtx.beginPath(); hyCtx.arc(cx, cy, 8, 0, Math.PI * 2); hyCtx.fill();
      }
      hyBCtx.strokeStyle = '#505050';
      hyBCtx.lineWidth = 3;
      hyBCtx.strokeRect(ox + 1.5, oy + 1.5, 125, 125);
    }
  }

  // 9. Service Bathroom Dark Slate Gray Tile & Hexagonal Mosaic Band
  const [btC, btCtx] = makeCanvas(512, 512);
  btCtx.fillStyle = '#585c60';
  btCtx.fillRect(0, 0, 512, 512);
  drawMarbleVeins(btCtx, 512, 6, '#7a7f84', 2, 6, 0.14, 0.25, 930, 0.25);
  btCtx.strokeStyle = '#3b3e42';
  btCtx.lineWidth = 3;
  btCtx.strokeRect(1.5, 1.5, 509, 253);
  btCtx.strokeRect(1.5, 256.5, 509, 254);

  const [bhC, bhCtx] = makeCanvas(512, 256);
  bhCtx.fillStyle = '#d4d6d8';
  bhCtx.fillRect(0, 0, 512, 256);
  const hexPalette = ['#23272b', '#5d6268', '#a9aeb2', '#e9ebed', '#3a3f44'];
  const rndHex = mulberry32(944);
  const hr = 24;
  const hw = Math.sqrt(3) * hr;
  for (let row = -1; row < 10; row++) {
    for (let col = -1; col < 15; col++) {
      const hx = col * hw + (row % 2 ? hw / 2 : 0);
      const hy = row * (hr * 1.5);
      bhCtx.beginPath();
      for (let k = 0; k < 6; k++) {
        const ang = (Math.PI / 180) * (60 * k - 30);
        const px = hx + (hr - 1.4) * Math.cos(ang);
        const py = hy + (hr - 1.4) * Math.sin(ang);
        if (k === 0) bhCtx.moveTo(px, py);
        else bhCtx.lineTo(px, py);
      }
      bhCtx.closePath();
      bhCtx.fillStyle = hexPalette[Math.floor(rndHex() * hexPalette.length)];
      bhCtx.fill();
    }
  }

  // 10. Brushed Stainless Steel
  const [bsC, bsCtx] = makeCanvas(256, 256);
  const [bsR, bsRCtx] = makeCanvas(256, 256);
  const rndBs = mulberry32(1010);
  bsCtx.fillStyle = '#b4b8bc';
  bsCtx.fillRect(0, 0, 256, 256);
  bsRCtx.fillStyle = '#484848';
  bsRCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y++) {
    const shade = 165 + Math.floor(rndBs() * 28);
    bsCtx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
    bsCtx.fillRect(0, y, 256, 1);
    const rv = 48 + Math.floor(rndBs() * 38);
    bsRCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    bsRCtx.fillRect(0, y, 256, 1);
  }

  // 11. Upholstery Woven Fabric
  const [fbC, fbCtx] = makeCanvas(256, 256);
  const [fbB, fbBCtx] = makeCanvas(256, 256);
  fbCtx.fillStyle = '#dfd9d1';
  fbCtx.fillRect(0, 0, 256, 256);
  fbBCtx.fillStyle = '#808080';
  fbBCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 4) {
    fbCtx.fillStyle = i % 8 === 0 ? 'rgba(180,172,162,0.22)' : 'rgba(255,252,248,0.2)';
    fbCtx.fillRect(i, 0, 2, 256);
    fbCtx.fillRect(0, i, 256, 2);
    fbBCtx.fillStyle = i % 8 === 0 ? '#9c9c9c' : '#646464';
    fbBCtx.fillRect(i, 0, 2, 256);
    fbBCtx.fillRect(0, i, 256, 2);
  }

  // 12. Taupe Knit Throw Blanket
  const [tbC, tbCtx] = makeCanvas(256, 256);
  tbCtx.fillStyle = '#c4ada0';
  tbCtx.fillRect(0, 0, 256, 256);
  tbCtx.strokeStyle = 'rgba(130,104,90,0.38)';
  tbCtx.lineWidth = 3;
  for (let i = -256; i < 512; i += 16) {
    tbCtx.beginPath(); tbCtx.moveTo(i, 0); tbCtx.lineTo(i + 256, 256); tbCtx.stroke();
    tbCtx.beginPath(); tbCtx.moveTo(i + 256, 0); tbCtx.lineTo(i, 256); tbCtx.stroke();
  }

  // 13. Mustard-Yellow & White Striped Dining Runner
  const [trC, trCtx] = makeCanvas(256, 256);
  trCtx.fillStyle = '#f5f1e8';
  trCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 48) {
    trCtx.fillStyle = '#dba853';
    trCtx.fillRect(x, 0, 20, 256);
    trCtx.fillStyle = '#c78c36';
    trCtx.fillRect(x + 26, 0, 5, 256);
  }

  // 14. Patio Yellow-and-Gray Striped Outdoor Cushion
  const [pcC, pcCtx] = makeCanvas(256, 256);
  pcCtx.fillStyle = '#e6c24f';
  pcCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 36) {
    pcCtx.fillStyle = '#c7c5b8';
    pcCtx.fillRect(x, 0, 7, 256);
    pcCtx.fillStyle = '#d1a832';
    pcCtx.fillRect(x + 16, 0, 4, 256);
  }

  // 15. Exterior Concrete Strip (Patio planter bed & light-well floor)
  const [cnC, cnCtx] = makeCanvas(512, 512);
  const [cnB, cnBCtx] = makeCanvas(256, 256);
  const rndCn = mulberry32(1200);
  cnCtx.fillStyle = '#a49f92';
  cnCtx.fillRect(0, 0, 512, 512);
  cnBCtx.fillStyle = '#808080';
  cnBCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 60; i++) {
    const g = cnCtx.createRadialGradient(rndCn() * 512, rndCn() * 512, 4, rndCn() * 512, rndCn() * 512, 70 + rndCn() * 80);
    g.addColorStop(0, rndCn() > 0.5 ? 'rgba(130,126,108,0.22)' : 'rgba(195,188,170,0.2)');
    g.addColorStop(1, 'rgba(160,155,140,0)');
    cnCtx.fillStyle = g;
    cnCtx.fillRect(0, 0, 512, 512);
  }
  for (let i = 0; i < 3200; i++) {
    const v = 90 + Math.floor(rndCn() * 80);
    cnBCtx.fillStyle = `rgb(${v},${v},${v})`;
    cnBCtx.fillRect(rndCn() * 256, rndCn() * 256, 2, 2);
  }

  // 16. Rural Oxen Cart Landscape Oil Painting (above Sala TV)
  const [ptC, ptCtx] = makeCanvas(512, 360);
  const skyGrad = ptCtx.createLinearGradient(0, 0, 0, 175);
  skyGrad.addColorStop(0, '#3a6db0');
  skyGrad.addColorStop(0.55, '#6d9ed4');
  skyGrad.addColorStop(1, '#c8dff2');
  ptCtx.fillStyle = skyGrad;
  ptCtx.fillRect(0, 0, 512, 185);
  // Soft clouds
  ptCtx.fillStyle = 'rgba(255,255,255,0.65)';
  [[95, 58, 48, 16], [135, 52, 38, 14], [340, 72, 62, 18], [390, 64, 42, 13]].forEach(([x, y, rx, ry]) => {
    ptCtx.beginPath(); ptCtx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ptCtx.fill();
  });
  // Distant blue mountains
  ptCtx.fillStyle = '#3f5c80';
  ptCtx.beginPath();
  ptCtx.moveTo(0, 178); ptCtx.lineTo(80, 132); ptCtx.lineTo(180, 152);
  ptCtx.lineTo(295, 118); ptCtx.lineTo(410, 145); ptCtx.lineTo(512, 126);
  ptCtx.lineTo(512, 210); ptCtx.lineTo(0, 210); ptCtx.closePath(); ptCtx.fill();
  // Mid green hills
  ptCtx.fillStyle = '#4e773e';
  ptCtx.beginPath();
  ptCtx.moveTo(0, 195); ptCtx.quadraticCurveTo(140, 155, 280, 188);
  ptCtx.quadraticCurveTo(420, 162, 512, 192);
  ptCtx.lineTo(512, 360); ptCtx.lineTo(0, 360); ptCtx.closePath(); ptCtx.fill();
  // Warm golden pasture foreground
  const fgGrad = ptCtx.createLinearGradient(0, 195, 0, 360);
  fgGrad.addColorStop(0, '#8d9254');
  fgGrad.addColorStop(0.5, '#7c6a3e');
  fgGrad.addColorStop(1, '#58482c');
  ptCtx.fillStyle = fgGrad;
  ptCtx.fillRect(0, 200, 512, 160);
  // Wooden cart & oxen silhouettes
  ptCtx.fillStyle = '#5a3a22';
  ptCtx.fillRect(102, 222, 74, 24);
  ptCtx.beginPath(); ptCtx.arc(118, 252, 14, 0, Math.PI * 2); ptCtx.fill();
  ptCtx.beginPath(); ptCtx.arc(162, 252, 14, 0, Math.PI * 2); ptCtx.fill();
  // Yoked oxen (brown & white rustic tones)
  [[215, 240, '#e5e0d8'], [260, 242, '#b8b2a8'], [318, 238, '#7b4c2d'], [368, 241, '#e8e2d5']].forEach(([ox, oy, col]) => {
    ptCtx.fillStyle = col as string;
    ptCtx.beginPath(); ptCtx.ellipse(ox as number, oy as number, 26, 15, 0, 0, Math.PI * 2); ptCtx.fill();
    ptCtx.beginPath(); ptCtx.ellipse((ox as number) + 22, (oy as number) - 8, 10, 9, 0.2, 0, Math.PI * 2); ptCtx.fill();
    ptCtx.fillRect((ox as number) - 18, (oy as number) + 8, 5, 22);
    ptCtx.fillRect((ox as number) - 6, (oy as number) + 8, 5, 22);
    ptCtx.fillRect((ox as number) + 8, (oy as number) + 8, 5, 22);
    ptCtx.fillRect((ox as number) + 18, (oy as number) + 8, 5, 22);
  });

  // 17. Small Colorful Parrot Plaque (Patio 1 garden wall)
  const [prC, prCtx] = makeCanvas(128, 192);
  prCtx.clearRect(0, 0, 128, 192);
  // Branch
  prCtx.strokeStyle = '#6d4c30'; prCtx.lineWidth = 8;
  prCtx.beginPath(); prCtx.moveTo(24, 118); prCtx.lineTo(106, 108); prCtx.stroke();
  // Red/Blue/Yellow parrot body
  prCtx.fillStyle = '#d43c2c';
  prCtx.beginPath(); prCtx.ellipse(62, 76, 18, 34, 0.15, 0, Math.PI * 2); prCtx.fill();
  prCtx.fillStyle = '#246bb0';
  prCtx.beginPath(); prCtx.ellipse(54, 128, 9, 38, -0.1, 0, Math.PI * 2); prCtx.fill();
  prCtx.fillStyle = '#e5bd36';
  prCtx.beginPath(); prCtx.ellipse(71, 78, 8, 16, 0.1, 0, Math.PI * 2); prCtx.fill();
  prCtx.fillStyle = '#f2ede4';
  prCtx.beginPath(); prCtx.arc(62, 48, 9, 0, Math.PI * 2); prCtx.fill();
  prCtx.fillStyle = '#222222';
  prCtx.beginPath(); prCtx.arc(65, 46, 2.5, 0, Math.PI * 2); prCtx.fill();
  prCtx.fillStyle = '#e59a28';
  prCtx.beginPath(); prCtx.moveTo(70, 48); prCtx.lineTo(82, 54); prCtx.lineTo(70, 56); prCtx.closePath(); prCtx.fill();

  // 18. Soft Contact Shadow Radial Disc
  const [csC, csCtx] = makeCanvas(256, 256);
  const csg = csCtx.createRadialGradient(128, 128, 12, 128, 128, 124);
  csg.addColorStop(0, 'rgba(18, 22, 28, 0.42)');
  csg.addColorStop(0.55, 'rgba(18, 22, 28, 0.18)');
  csg.addColorStop(1, 'rgba(18, 22, 28, 0.0)');
  csCtx.fillStyle = csg;
  csCtx.fillRect(0, 0, 256, 256);

  const floorTileColor = track(finalizeTexture(ftC, true, aniso));
  const floorTileRough = track(finalizeTexture(ftR, false, aniso));
  const floorTileBump = track(finalizeTexture(ftB, false, aniso));
  const calacattaColor = track(finalizeTexture(cqC, true, aniso));
  const calacattaBump = track(finalizeTexture(cqB, false, aniso));
  const patioPlankColor = track(finalizeTexture(ppC, true, aniso));
  const patioPlankBump = track(finalizeTexture(ppB, false, aniso));
  const stairTileColor = track(finalizeTexture(stC, true, aniso));
  const stairTileBump = track(finalizeTexture(stB, false, aniso));
  const plasterBump = track(finalizeTexture(plB, false, aniso));
  const woodDoorColor = track(finalizeTexture(wdC, true, aniso));
  const woodDoorBump = track(finalizeTexture(wdB, false, aniso));
  const mahoganyColor = track(finalizeTexture(mhC, true, aniso));
  const hydraulicColor = track(finalizeTexture(hyC, true, aniso));
  const hydraulicBump = track(finalizeTexture(hyB, false, aniso));
  const bathTileColor = track(finalizeTexture(btC, true, aniso));
  const bathHexBandColor = track(finalizeTexture(bhC, true, aniso));
  const brushedSteelColor = track(finalizeTexture(bsC, true, aniso));
  const brushedSteelRough = track(finalizeTexture(bsR, false, aniso));
  const fabricLightColor = track(finalizeTexture(fbC, true, aniso));
  const fabricBump = track(finalizeTexture(fbB, false, aniso));
  const throwBlanketColor = track(finalizeTexture(tbC, true, aniso));
  const tableRunnerColor = track(finalizeTexture(trC, true, aniso));
  const patioCushionColor = track(finalizeTexture(pcC, true, aniso));
  const concreteColor = track(finalizeTexture(cnC, true, aniso));
  const concreteBump = track(finalizeTexture(cnB, false, aniso));
  const paintingColor = track(finalizeTexture(ptC, true, aniso, THREE.ClampToEdgeWrapping));
  const parrotPlaqueColor = track(finalizeTexture(prC, true, aniso, THREE.ClampToEdgeWrapping));
  const contactShadowTex = track(finalizeTexture(csC, true, 1, THREE.ClampToEdgeWrapping));

  plasterBump.repeat.set(4, 2);
  calacattaColor.repeat.set(1.2, 1.2);
  calacattaBump.repeat.set(1.2, 1.2);
  fabricLightColor.repeat.set(3, 3);
  fabricBump.repeat.set(3, 3);
  throwBlanketColor.repeat.set(2, 2);
  concreteColor.repeat.set(1.6, 2.5);
  concreteBump.repeat.set(1.6, 2.5);
  hydraulicColor.repeat.set(2.2, 1.4);
  hydraulicBump.repeat.set(2.2, 1.4);
  bathTileColor.repeat.set(2.2, 2.2);
  bathHexBandColor.repeat.set(3.2, 1.0);

  return {
    floorTileColor,
    floorTileRough,
    floorTileBump,
    calacattaColor,
    calacattaBump,
    patioPlankColor,
    patioPlankBump,
    stairTileColor,
    stairTileBump,
    plasterBump,
    woodDoorColor,
    woodDoorBump,
    mahoganyColor,
    hydraulicColor,
    hydraulicBump,
    bathTileColor,
    bathHexBandColor,
    brushedSteelColor,
    brushedSteelRough,
    fabricLightColor,
    fabricBump,
    throwBlanketColor,
    tableRunnerColor,
    patioCushionColor,
    concreteColor,
    concreteBump,
    paintingColor,
    parrotPlaqueColor,
    contactShadowTex,
    dispose: () => {
      created.forEach((t) => t.dispose());
    },
  };
}
