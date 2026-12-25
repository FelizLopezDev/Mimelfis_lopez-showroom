import * as THREE from 'three';
import type { TextureLibrary } from './textures';

export interface MaterialLibrary {
  floorPorcelain: THREE.MeshPhysicalMaterial;
  floorPatioWood: THREE.MeshStandardMaterial;
  floorConcrete: THREE.MeshStandardMaterial;
  stairPorcelain: THREE.MeshPhysicalMaterial;
  wallWhite: THREE.MeshStandardMaterial;
  wallPeach: THREE.MeshStandardMaterial;
  wallCeiling: THREE.MeshStandardMaterial;
  wallCutCap: THREE.MeshStandardMaterial;
  baseboard: THREE.MeshStandardMaterial;
  calacattaQuartz: THREE.MeshPhysicalMaterial;
  cabinetWhiteGloss: THREE.MeshPhysicalMaterial;
  hydraulicTile: THREE.MeshStandardMaterial;
  bathSlateTile: THREE.MeshStandardMaterial;
  bathHexBand: THREE.MeshStandardMaterial;
  woodDoor: THREE.MeshStandardMaterial;
  mahogany: THREE.MeshPhysicalMaterial;
  woodCredenza: THREE.MeshPhysicalMaterial;
  walnutDark: THREE.MeshStandardMaterial;
  metalBlackFrame: THREE.MeshStandardMaterial;
  metalGrilleSilver: THREE.MeshStandardMaterial;
  metalPatioGray: THREE.MeshStandardMaterial;
  brushedSteel: THREE.MeshPhysicalMaterial;
  chrome: THREE.MeshStandardMaterial;
  goldFrame: THREE.MeshStandardMaterial;
  glassWindow: THREE.MeshPhysicalMaterial;
  glassTable: THREE.MeshPhysicalMaterial;
  glassWaterJug: THREE.MeshPhysicalMaterial;
  sofaFabric: THREE.MeshPhysicalMaterial;
  pillowNavy: THREE.MeshStandardMaterial;
  pillowWhite: THREE.MeshStandardMaterial;
  throwBlanket: THREE.MeshStandardMaterial;
  tableclothWhite: THREE.MeshStandardMaterial;
  tableRunner: THREE.MeshStandardMaterial;
  chairSeatBeige: THREE.MeshStandardMaterial;
  patioCushion: THREE.MeshStandardMaterial;
  plasticWhite: THREE.MeshStandardMaterial;
  applianceWhite: THREE.MeshPhysicalMaterial;
  applianceBlackGlass: THREE.MeshPhysicalMaterial;
  tvScreen: THREE.MeshPhysicalMaterial;
  plantLeafDark: THREE.MeshStandardMaterial;
  plantLeafLight: THREE.MeshStandardMaterial;
  potCeramicGreen: THREE.MeshPhysicalMaterial;
  potTerracotta: THREE.MeshStandardMaterial;
  potWhite: THREE.MeshStandardMaterial;
  soil: THREE.MeshStandardMaterial;
  saucerBlue: THREE.MeshStandardMaterial;
  paintingArt: THREE.MeshStandardMaterial;
  parrotPlaque: THREE.MeshStandardMaterial;
  lampEmissive: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  exteriorGrass: THREE.MeshStandardMaterial;
  exteriorGround: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createMaterialLibrary(
  tex: TextureLibrary,
  isSoftwareGl: boolean
): MaterialLibrary {
  const mats: THREE.Material[] = [];
  const t = <M extends THREE.Material>(m: M): M => {
    mats.push(m);
    return m;
  };

  // Glossy white marble porcelain floor (0.72m tiles)
  const floorPorcelain = t(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tex.floorTileColor,
      roughnessMap: tex.floorTileRough,
      bumpMap: tex.floorTileBump,
      bumpScale: 0.008,
      roughness: 0.38,
      metalness: 0.02,
      clearcoat: 0.72,
      clearcoatRoughness: 0.14,
      envMapIntensity: 0.9,
    })
  );

  // Patio wood-look porcelain plank floor
  const floorPatioWood = t(
    new THREE.MeshStandardMaterial({
      map: tex.patioPlankColor,
      bumpMap: tex.patioPlankBump,
      bumpScale: 0.014,
      roughness: 0.62,
      metalness: 0.0,
    })
  );

  // Exterior raw concrete bed
  const floorConcrete = t(
    new THREE.MeshStandardMaterial({
      map: tex.concreteColor,
      bumpMap: tex.concreteBump,
      bumpScale: 0.02,
      roughness: 0.92,
      metalness: 0.0,
    })
  );

  // Gray veined porcelain stairs
  const stairPorcelain = t(
    new THREE.MeshPhysicalMaterial({
      map: tex.stairTileColor,
      bumpMap: tex.stairTileBump,
      bumpScale: 0.01,
      roughness: 0.32,
      clearcoat: 0.45,
      clearcoatRoughness: 0.2,
    })
  );

  // Crisp warm white architectural plaster walls
  const wallWhite = t(
    new THREE.MeshStandardMaterial({
      color: 0xf4f2ee,
      bumpMap: tex.plasterBump,
      bumpScale: 0.004,
      roughness: 0.88,
      metalness: 0.0,
    })
  );

  // Warm peach/apricot-beige accent wall (Sala TV + Comedor patio door + Dryer room)
  const wallPeach = t(
    new THREE.MeshStandardMaterial({
      color: 0xe3ba93,
      bumpMap: tex.plasterBump,
      bumpScale: 0.0045,
      roughness: 0.86,
      metalness: 0.0,
    })
  );

  const wallCeiling = t(
    new THREE.MeshStandardMaterial({
      color: 0xfaf9f6,
      roughness: 0.93,
      metalness: 0.0,
    })
  );

  // Architectural section cut cap on top of walls in cutaway view
  const wallCutCap = t(
    new THREE.MeshStandardMaterial({
      color: 0x3b4046,
      roughness: 0.85,
      metalness: 0.0,
    })
  );

  // Matching porcelain/gray baseboard zócalo
  const baseboard = t(
    new THREE.MeshStandardMaterial({
      color: 0xdce0e2,
      roughness: 0.32,
      metalness: 0.02,
    })
  );

  // Calacatta cream quartz (kitchen countertops, waterfall edge, backsplash)
  const calacattaQuartz = t(
    new THREE.MeshPhysicalMaterial({
      map: tex.calacattaColor,
      bumpMap: tex.calacattaBump,
      bumpScale: 0.005,
      roughness: 0.16,
      metalness: 0.02,
      clearcoat: 0.78,
      clearcoatRoughness: 0.09,
    })
  );

  // High-gloss white modern kitchen cabinets
  const cabinetWhiteGloss = t(
    new THREE.MeshPhysicalMaterial({
      color: 0xf7f7f5,
      roughness: 0.14,
      metalness: 0.02,
      clearcoat: 0.85,
      clearcoatRoughness: 0.08,
    })
  );

  // Patterned hydraulic laundry backsplash
  const hydraulicTile = t(
    new THREE.MeshStandardMaterial({
      map: tex.hydraulicColor,
      bumpMap: tex.hydraulicBump,
      bumpScale: 0.012,
      roughness: 0.42,
      metalness: 0.02,
    })
  );

  const bathSlateTile = t(
    new THREE.MeshStandardMaterial({
      map: tex.bathTileColor,
      roughness: 0.46,
      metalness: 0.04,
    })
  );

  const bathHexBand = t(
    new THREE.MeshStandardMaterial({
      map: tex.bathHexBandColor,
      roughness: 0.36,
      metalness: 0.05,
    })
  );

  // Warm cedar/honey wood doors & jambs
  const woodDoor = t(
    new THREE.MeshStandardMaterial({
      map: tex.woodDoorColor,
      bumpMap: tex.woodDoorBump,
      bumpScale: 0.012,
      roughness: 0.44,
      metalness: 0.02,
    })
  );

  // Carved dark mahogany (dining table & 6 chairs)
  const mahogany = t(
    new THREE.MeshPhysicalMaterial({
      map: tex.mahoganyColor,
      roughness: 0.34,
      clearcoat: 0.45,
      clearcoatRoughness: 0.24,
    })
  );

  // Warmer reddish-amber carved TV credenza
  const woodCredenza = t(
    new THREE.MeshPhysicalMaterial({
      color: 0x9b5426,
      map: tex.woodDoorColor,
      bumpMap: tex.woodDoorBump,
      bumpScale: 0.01,
      roughness: 0.32,
      clearcoat: 0.5,
      clearcoatRoughness: 0.2,
    })
  );

  // Dark walnut coffee table base
  const walnutDark = t(
    new THREE.MeshStandardMaterial({
      color: 0x3b2416,
      roughness: 0.38,
      metalness: 0.02,
    })
  );

  // Black anodized aluminum window frames & door handles
  const metalBlackFrame = t(
    new THREE.MeshStandardMaterial({
      color: 0x1d2024,
      roughness: 0.32,
      metalness: 0.78,
    })
  );

  // Silver/light-gray horizontal security grille louvers
  const metalGrilleSilver = t(
    new THREE.MeshStandardMaterial({
      color: 0xc2c6ca,
      roughness: 0.36,
      metalness: 0.65,
    })
  );

  // Patio wrought-iron bench gray powder-coated steel
  const metalPatioGray = t(
    new THREE.MeshStandardMaterial({
      color: 0x7c8389,
      roughness: 0.48,
      metalness: 0.62,
    })
  );

  // Brushed stainless steel (fridge, stove, hood)
  const brushedSteel = t(
    new THREE.MeshPhysicalMaterial({
      color: 0xc8ccd0,
      map: tex.brushedSteelColor,
      roughnessMap: tex.brushedSteelRough,
      metalness: 0.88,
      roughness: 0.28,
      anisotropy: 0.65,
      envMapIntensity: 1.05,
    })
  );

  const chrome = t(
    new THREE.MeshStandardMaterial({
      color: 0xe6e9ec,
      metalness: 0.96,
      roughness: 0.12,
    })
  );

  const goldFrame = t(
    new THREE.MeshStandardMaterial({
      color: 0xb8964c,
      metalness: 0.82,
      roughness: 0.3,
    })
  );

  // Architectural window & sliding door glass
  const glassWindow = t(
    new THREE.MeshPhysicalMaterial({
      color: 0xe2eef5,
      roughness: 0.05,
      metalness: 0.0,
      transparent: true,
      opacity: isSoftwareGl ? 0.22 : 0.24,
      depthWrite: false,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.2,
    })
  );

  const glassTable = t(
    new THREE.MeshPhysicalMaterial({
      color: 0xd0e3e0,
      roughness: 0.06,
      metalness: 0.0,
      transparent: true,
      opacity: isSoftwareGl ? 0.36 : 0.38,
      depthWrite: false,
      clearcoat: 1.0,
    })
  );

  const glassWaterJug = t(
    new THREE.MeshPhysicalMaterial({
      color: 0x3b8fd4,
      roughness: 0.12,
      metalness: 0.0,
      transparent: true,
      opacity: 0.72,
      clearcoat: 0.9,
    })
  );

  // Cream/warm-gray sofa upholstery
  const sofaFabric = t(
    new THREE.MeshPhysicalMaterial({
      color: 0xe2ded7,
      map: tex.fabricLightColor,
      bumpMap: tex.fabricBump,
      bumpScale: 0.014,
      roughness: 0.88,
      sheen: 0.55,
      sheenRoughness: 0.7,
      sheenColor: new THREE.Color(0xf6f2ec),
    })
  );

  const pillowNavy = t(
    new THREE.MeshStandardMaterial({
      color: 0x2d4361,
      bumpMap: tex.fabricBump,
      bumpScale: 0.012,
      roughness: 0.86,
    })
  );

  const pillowWhite = t(
    new THREE.MeshStandardMaterial({
      color: 0xedeae4,
      bumpMap: tex.fabricBump,
      bumpScale: 0.012,
      roughness: 0.85,
    })
  );

  const throwBlanket = t(
    new THREE.MeshStandardMaterial({
      map: tex.throwBlanketColor,
      bumpMap: tex.fabricBump,
      bumpScale: 0.02,
      roughness: 0.92,
    })
  );

  const tableclothWhite = t(
    new THREE.MeshStandardMaterial({
      color: 0xf0ede6,
      bumpMap: tex.fabricBump,
      bumpScale: 0.008,
      roughness: 0.86,
    })
  );

  const tableRunner = t(
    new THREE.MeshStandardMaterial({
      map: tex.tableRunnerColor,
      roughness: 0.85,
    })
  );

  const chairSeatBeige = t(
    new THREE.MeshStandardMaterial({
      color: 0xb7ab98,
      bumpMap: tex.fabricBump,
      bumpScale: 0.014,
      roughness: 0.88,
    })
  );

  const patioCushion = t(
    new THREE.MeshStandardMaterial({
      map: tex.patioCushionColor,
      bumpMap: tex.fabricBump,
      bumpScale: 0.014,
      roughness: 0.84,
    })
  );

  const plasticWhite = t(
    new THREE.MeshStandardMaterial({
      color: 0xf1f1ee,
      roughness: 0.34,
      metalness: 0.02,
    })
  );

  const applianceWhite = t(
    new THREE.MeshPhysicalMaterial({
      color: 0xf3f3f0,
      roughness: 0.22,
      metalness: 0.05,
      clearcoat: 0.55,
      clearcoatRoughness: 0.16,
    })
  );

  const applianceBlackGlass = t(
    new THREE.MeshPhysicalMaterial({
      color: 0x16181c,
      roughness: 0.12,
      metalness: 0.15,
      clearcoat: 0.9,
      clearcoatRoughness: 0.06,
    })
  );

  const tvScreen = t(
    new THREE.MeshPhysicalMaterial({
      color: 0x0b0d10,
      roughness: 0.1,
      metalness: 0.18,
      clearcoat: 0.95,
      clearcoatRoughness: 0.06,
    })
  );

  const plantLeafDark = t(
    new THREE.MeshStandardMaterial({
      color: 0x3b6327,
      roughness: 0.55,
      side: THREE.DoubleSide,
    })
  );

  const plantLeafLight = t(
    new THREE.MeshStandardMaterial({
      color: 0x6b963b,
      roughness: 0.52,
      side: THREE.DoubleSide,
    })
  );

  const potCeramicGreen = t(
    new THREE.MeshPhysicalMaterial({
      color: 0x4b5636,
      roughness: 0.28,
      clearcoat: 0.6,
    })
  );

  const potTerracotta = t(
    new THREE.MeshStandardMaterial({
      color: 0xb05d38,
      roughness: 0.82,
    })
  );

  const potWhite = t(
    new THREE.MeshStandardMaterial({
      color: 0xeeece7,
      roughness: 0.35,
    })
  );

  const soil = t(
    new THREE.MeshStandardMaterial({
      color: 0x3a2a1e,
      roughness: 0.95,
    })
  );

  const saucerBlue = t(
    new THREE.MeshStandardMaterial({
      color: 0x3a73b8,
      roughness: 0.28,
    })
  );

  const paintingArt = t(
    new THREE.MeshStandardMaterial({
      map: tex.paintingColor,
      roughness: 0.65,
    })
  );

  const parrotPlaque = t(
    new THREE.MeshStandardMaterial({
      map: tex.parrotPlaqueColor,
      transparent: true,
      alphaTest: 0.3,
      roughness: 0.5,
      side: THREE.DoubleSide,
    })
  );

  const lampEmissive = t(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff0d4,
      emissiveIntensity: 0.6,
      roughness: 0.35,
    })
  );

  const contactShadow = t(
    new THREE.MeshBasicMaterial({
      map: tex.contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  const exteriorGrass = t(
    new THREE.MeshStandardMaterial({
      color: 0x728a62,
      roughness: 0.96,
    })
  );

  const exteriorGround = t(
    new THREE.MeshStandardMaterial({
      color: 0xcbd1d6,
      roughness: 0.92,
    })
  );

  return {
    floorPorcelain,
    floorPatioWood,
    floorConcrete,
    stairPorcelain,
    wallWhite,
    wallPeach,
    wallCeiling,
    wallCutCap,
    baseboard,
    calacattaQuartz,
    cabinetWhiteGloss,
    hydraulicTile,
    bathSlateTile,
    bathHexBand,
    woodDoor,
    mahogany,
    woodCredenza,
    walnutDark,
    metalBlackFrame,
    metalGrilleSilver,
    metalPatioGray,
    brushedSteel,
    chrome,
    goldFrame,
    glassWindow,
    glassTable,
    glassWaterJug,
    sofaFabric,
    pillowNavy,
    pillowWhite,
    throwBlanket,
    tableclothWhite,
    tableRunner,
    chairSeatBeige,
    patioCushion,
    plasticWhite,
    applianceWhite,
    applianceBlackGlass,
    tvScreen,
    plantLeafDark,
    plantLeafLight,
    potCeramicGreen,
    potTerracotta,
    potWhite,
    soil,
    saucerBlue,
    paintingArt,
    parrotPlaque,
    lampEmissive,
    contactShadow,
    exteriorGrass,
    exteriorGround,
    dispose: () => {
      mats.forEach((m) => m.dispose());
    },
  };
}
