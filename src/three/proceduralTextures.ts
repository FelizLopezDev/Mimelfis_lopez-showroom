import * as THREE from 'three';

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
}

export interface ProceduralTexturePack {
  stucco: PBRTextureSet;
  slateStone: PBRTextureSet;
  oakDoor: PBRTextureSet;
  marquesinaTile: PBRTextureSet;
  powderMetal: PBRTextureSet;
  sidewalkConcrete: PBRTextureSet;
  streetAsphalt: PBRTextureSet;
  skyGradient: THREE.CanvasTexture;
  dispose: () => void;
}

/** Deterministic fast PRNG so procedural grain is crisp and identical across renders */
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

function makeCanvas(w = 512, h = 512): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createProceduralTexturePack(anisotropy = 4): ProceduralTexturePack {
  const created: THREE.CanvasTexture[] = [];

  const toTex = (
    canvas: HTMLCanvasElement,
    repeatX: number,
    repeatY: number,
    isColor: boolean,
    wrap: THREE.Wrapping = THREE.RepeatWrapping
  ): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = wrap;
    tex.wrapT = wrap;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = anisotropy;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    created.push(tex);
    return tex;
  };

  // 1. Fine Architectural Stucco (#F0EDE6) — subtle warm plaster micro-grain + tonal clouds
  const createStucco = (): PBRTextureSet => {
    const [cCol, ctx] = makeCanvas();
    const [cBmp, btx] = makeCanvas();
    const rnd = mulberry32(101);

    ctx.fillStyle = '#F0EDE6';
    ctx.fillRect(0, 0, 512, 512);
    btx.fillStyle = '#808080';
    btx.fillRect(0, 0, 512, 512);

    // Subtle soft trowel tonal variation so white walls never look flat plastic
    for (let i = 0; i < 48; i++) {
      const x = rnd() * 512;
      const y = rnd() * 512;
      const r = 45 + rnd() * 85;
      const g = ctx.createRadialGradient(x, y, 4, x, y, r);
      const warm = rnd() > 0.5;
      g.addColorStop(0, warm ? 'rgba(255,252,246,0.045)' : 'rgba(216,210,198,0.045)');
      g.addColorStop(1, 'rgba(240,237,230,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 512);
    }

    // Pixel-level plaster sand micro-grain
    const colImg = ctx.getImageData(0, 0, 512, 512);
    const bmpImg = btx.createImageData(512, 512);
    const cd = colImg.data;
    const bd = bmpImg.data;
    for (let i = 0; i < cd.length; i += 4) {
      const n = (rnd() - 0.5) * 11;
      cd[i] = Math.min(255, Math.max(0, cd[i] + n));
      cd[i + 1] = Math.min(255, Math.max(0, cd[i + 1] + n));
      cd[i + 2] = Math.min(255, Math.max(0, cd[i + 2] + n));
      const h = Math.min(255, Math.max(0, Math.round(128 + (rnd() - 0.5) * 110)));
      bd[i] = h;
      bd[i + 1] = h;
      bd[i + 2] = h;
      bd[i + 3] = 255;
    }
    ctx.putImageData(colImg, 0, 0);
    btx.putImageData(bmpImg, 0, 0);

    return {
      map: toTex(cCol, 4, 4, true),
      bumpMap: toTex(cBmp, 4, 4, false),
    };
  };

  // 2. Vertical Facade Column Horizontal Stacked Slate/Laja Stone
  const createSlateStone = (): PBRTextureSet => {
    const [cCol, ctx] = makeCanvas();
    const [cBmp, btx] = makeCanvas();
    const rnd = mulberry32(207);

    ctx.fillStyle = '#505357';
    ctx.fillRect(0, 0, 512, 512);
    btx.fillStyle = '#242424';
    btx.fillRect(0, 0, 512, 512);

    const rows = 10;
    const rowH = 512 / rows;
    const stoneTones = [
      '#7C7D7E',
      '#888682',
      '#6E7175',
      '#928E87',
      '#75777B',
      '#83827E',
    ];

    for (let r = 0; r < rows; r++) {
      const y0 = r * rowH;
      const shift = Math.floor(rnd() * 180);
      let cursorX = -shift;
      let blockIdx = 0;
      while (cursorX < 512) {
        const bw = 120 + Math.floor(rnd() * 130);
        const tone = stoneTones[(r * 3 + blockIdx) % stoneTones.length];
        ctx.fillStyle = tone;
        ctx.fillRect(cursorX + 2.5, y0 + 2.8, bw - 5, rowH - 5.6);

        // Chiseled stone surface relief
        const bh = 165 + Math.floor(rnd() * 65);
        btx.fillStyle = `rgb(${bh},${bh},${bh})`;
        btx.fillRect(cursorX + 3, y0 + 3, bw - 6, rowH - 6);

        // Horizontal sedimentary striations inside each laja course
        for (let s = 0; s < 7; s++) {
          const sy = y0 + 5 + rnd() * (rowH - 10);
          ctx.fillStyle =
            s % 2 === 0 ? 'rgba(240,236,228,0.09)' : 'rgba(38,40,44,0.11)';
          ctx.fillRect(cursorX + 3, sy, bw - 6, 1.8);
          btx.fillStyle = s % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(40,40,40,0.18)';
          btx.fillRect(cursorX + 3, sy, bw - 6, 2);
        }

        cursorX += bw;
        blockIdx++;
      }
      // Deep horizontal recessed mortar shadow line
      ctx.fillStyle = '#383B3F';
      ctx.fillRect(0, y0, 512, 3.2);
      btx.fillStyle = '#141414';
      btx.fillRect(0, y0, 512, 4);
    }

    return {
      map: toTex(cCol, 1, 3.5, true),
      bumpMap: toTex(cBmp, 1, 3.5, false),
    };
  };

  // 3. Warm Oak / Cedar Front Wood Door (Vertical Grain)
  const createOakDoor = (): PBRTextureSet => {
    const [cCol, ctx] = makeCanvas();
    const [cBmp, btx] = makeCanvas();
    const rnd = mulberry32(313);

    const baseGrad = ctx.createLinearGradient(0, 0, 512, 0);
    baseGrad.addColorStop(0, '#A56A3C');
    baseGrad.addColorStop(0.5, '#B67948');
    baseGrad.addColorStop(1, '#9C6235');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, 512, 512);

    btx.fillStyle = '#828282';
    btx.fillRect(0, 0, 512, 512);

    // Rich vertical wood fibers & cathedral grain lines
    for (let i = 0; i < 240; i++) {
      const x = (i / 240) * 512 + (rnd() - 0.5) * 3;
      const dark = rnd() > 0.42;
      ctx.strokeStyle = dark
        ? `rgba(74, 42, 18, ${0.08 + rnd() * 0.14})`
        : `rgba(232, 184, 136, ${0.06 + rnd() * 0.1})`;
      ctx.lineWidth = 0.9 + rnd() * 2.1;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(
        x + (rnd() - 0.5) * 10,
        170,
        x + (rnd() - 0.5) * 10,
        340,
        x,
        512
      );
      ctx.stroke();

      btx.strokeStyle = dark ? 'rgba(55,55,55,0.28)' : 'rgba(195,195,195,0.22)';
      btx.lineWidth = 1.2;
      btx.beginPath();
      btx.moveTo(x, 0);
      btx.lineTo(x, 512);
      btx.stroke();
    }

    // Subtle horizontal architectural router grooves on the modern front door
    for (const gy of [102, 204, 307, 410]) {
      ctx.fillStyle = 'rgba(58, 32, 14, 0.35)';
      ctx.fillRect(0, gy, 512, 2.5);
      btx.fillStyle = '#262626';
      btx.fillRect(0, gy, 512, 3.5);
    }

    return {
      map: toTex(cCol, 1, 1, true),
      bumpMap: toTex(cBmp, 1, 1, false),
    };
  };

  // 4. Marquesina Large-Format Exterior Porcelain Tile (map + bumpMap + roughnessMap)
  const createMarquesinaTile = (): PBRTextureSet => {
    const [cCol, ctx] = makeCanvas();
    const [cBmp, btx] = makeCanvas();
    const [cRgh, rtx] = makeCanvas();
    const rnd = mulberry32(419);

    ctx.fillStyle = '#DDDAD3';
    ctx.fillRect(0, 0, 512, 512);
    btx.fillStyle = '#D8D8D8';
    btx.fillRect(0, 0, 512, 512);
    rtx.fillStyle = '#6E6E6E'; // ~0.43 roughness on tile face
    rtx.fillRect(0, 0, 512, 512);

    // Soft stone/travertine clouding inside each 256x256 porcelain slab
    for (let i = 0; i < 42; i++) {
      const x = rnd() * 512;
      const y = rnd() * 512;
      const rad = 30 + rnd() * 65;
      const g = ctx.createRadialGradient(x, y, 2, x, y, rad);
      g.addColorStop(0, rnd() > 0.5 ? 'rgba(252,250,245,0.08)' : 'rgba(182,178,170,0.08)');
      g.addColorStop(1, 'rgba(221,218,211,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 512);

      const rg = rtx.createRadialGradient(x, y, 2, x, y, rad);
      rg.addColorStop(0, rnd() > 0.5 ? 'rgba(92,92,92,0.16)' : 'rgba(136,136,136,0.16)');
      rg.addColorStop(1, 'rgba(110,110,110,0)');
      rtx.fillStyle = rg;
      rtx.fillRect(0, 0, 512, 512);
    }

    // Fine 2x2 large-format porcelain grout joints
    for (const p of [0, 256]) {
      ctx.fillStyle = '#9E9B94';
      ctx.fillRect(p, 0, 2.5, 512);
      ctx.fillRect(0, p, 512, 2.5);

      btx.fillStyle = '#383838';
      btx.fillRect(p, 0, 3.5, 512);
      btx.fillRect(0, p, 512, 3.5);

      rtx.fillStyle = '#E0E0E0'; // matte grout joint
      rtx.fillRect(p, 0, 3.5, 512);
      rtx.fillRect(0, p, 512, 3.5);
    }

    return {
      map: toTex(cCol, 3, 2.2, true),
      bumpMap: toTex(cBmp, 3, 2.2, false),
      roughnessMap: toTex(cRgh, 3, 2.2, false),
    };
  };

  // 5. Powder-Coated Graphite Metal (#232629)
  const createPowderMetal = (): PBRTextureSet => {
    const [cCol, ctx] = makeCanvas(256, 256);
    const [cBmp, btx] = makeCanvas(256, 256);
    const rnd = mulberry32(523);

    ctx.fillStyle = '#232629';
    ctx.fillRect(0, 0, 256, 256);
    const colImg = ctx.getImageData(0, 0, 256, 256);
    const bmpImg = btx.createImageData(256, 256);
    for (let i = 0; i < colImg.data.length; i += 4) {
      const d = (rnd() - 0.5) * 7;
      colImg.data[i] = Math.min(255, Math.max(0, 35 + d));
      colImg.data[i + 1] = Math.min(255, Math.max(0, 38 + d));
      colImg.data[i + 2] = Math.min(255, Math.max(0, 41 + d));
      const h = Math.round(128 + (rnd() - 0.5) * 70);
      bmpImg.data[i] = h;
      bmpImg.data[i + 1] = h;
      bmpImg.data[i + 2] = h;
      bmpImg.data[i + 3] = 255;
    }
    ctx.putImageData(colImg, 0, 0);
    btx.putImageData(bmpImg, 0, 0);

    return {
      map: toTex(cCol, 4, 4, true),
      bumpMap: toTex(cBmp, 4, 4, false),
    };
  };

  // 6. Porous Sidewalk Concrete (#CFCBC4)
  const createSidewalkConcrete = (): PBRTextureSet => {
    const [cCol, ctx] = makeCanvas();
    const [cBmp, btx] = makeCanvas();
    const rnd = mulberry32(631);

    ctx.fillStyle = '#CFCBC4';
    ctx.fillRect(0, 0, 512, 512);
    const colImg = ctx.getImageData(0, 0, 512, 512);
    const bmpImg = btx.createImageData(512, 512);
    for (let i = 0; i < colImg.data.length; i += 4) {
      const d = (rnd() - 0.5) * 18;
      colImg.data[i] = Math.min(255, Math.max(0, colImg.data[i] + d));
      colImg.data[i + 1] = Math.min(255, Math.max(0, colImg.data[i + 1] + d));
      colImg.data[i + 2] = Math.min(255, Math.max(0, colImg.data[i + 2] + d));
      const h = Math.round(128 + (rnd() - 0.5) * 130);
      bmpImg.data[i] = h;
      bmpImg.data[i + 1] = h;
      bmpImg.data[i + 2] = h;
      bmpImg.data[i + 3] = 255;
    }
    ctx.putImageData(colImg, 0, 0);
    btx.putImageData(bmpImg, 0, 0);

    // Sidewalk control joints
    ctx.fillStyle = 'rgba(110,106,100,0.45)';
    ctx.fillRect(255, 0, 2.5, 512);
    btx.fillStyle = '#2A2A2A';
    btx.fillRect(255, 0, 3, 512);

    return {
      map: toTex(cCol, 6, 1.5, true),
      bumpMap: toTex(cBmp, 6, 1.5, false),
    };
  };

  // 7. Granulated Street Asphalt (#4A4D50)
  const createStreetAsphalt = (): PBRTextureSet => {
    const [cCol, ctx] = makeCanvas();
    const [cBmp, btx] = makeCanvas();
    const rnd = mulberry32(743);

    ctx.fillStyle = '#4A4D50';
    ctx.fillRect(0, 0, 512, 512);
    const colImg = ctx.getImageData(0, 0, 512, 512);
    const bmpImg = btx.createImageData(512, 512);
    for (let i = 0; i < colImg.data.length; i += 4) {
      const pebble = rnd() > 0.88 ? 22 : (rnd() - 0.5) * 26;
      colImg.data[i] = Math.min(255, Math.max(0, 74 + pebble));
      colImg.data[i + 1] = Math.min(255, Math.max(0, 77 + pebble));
      colImg.data[i + 2] = Math.min(255, Math.max(0, 80 + pebble));
      const h = Math.min(255, Math.max(0, Math.round(128 + pebble * 2.8)));
      bmpImg.data[i] = h;
      bmpImg.data[i + 1] = h;
      bmpImg.data[i + 2] = h;
      bmpImg.data[i + 3] = 255;
    }
    ctx.putImageData(colImg, 0, 0);
    btx.putImageData(bmpImg, 0, 0);

    return {
      map: toTex(cCol, 7, 3, true),
      bumpMap: toTex(cBmp, 7, 3, false),
    };
  };

  // 8. Architectural Sky Gradient (Warm horizon #F5EFE6 -> soft sky blue #BFD7F0 overhead)
  const createSkyGradient = (): THREE.CanvasTexture => {
    const [cSky, stx] = makeCanvas(64, 512);
    const grad = stx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, '#B5D0EE'); // zenith pale sky blue
    grad.addColorStop(0.36, '#D9E8F7'); // upper sky
    grad.addColorStop(0.52, '#F5EFE7'); // warm architectural horizon
    grad.addColorStop(0.65, '#EAE5DC'); // below horizon bounce
    grad.addColorStop(1.0, '#DDD8CF');
    stx.fillStyle = grad;
    stx.fillRect(0, 0, 64, 512);
    return toTex(cSky, 1, 1, true, THREE.ClampToEdgeWrapping);
  };

  return {
    stucco: createStucco(),
    slateStone: createSlateStone(),
    oakDoor: createOakDoor(),
    marquesinaTile: createMarquesinaTile(),
    powderMetal: createPowderMetal(),
    sidewalkConcrete: createSidewalkConcrete(),
    streetAsphalt: createStreetAsphalt(),
    skyGradient: createSkyGradient(),
    dispose: () => {
      created.forEach((t) => t.dispose());
    },
  };
}
