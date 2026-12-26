import * as THREE from 'three';
import {
  createProceduralTexturePack,
  type ProceduralTexturePack,
} from './proceduralTextures';

export interface ArchitecturalPBRMaterials {
  textures: ProceduralTexturePack;
  stuccoWhite: THREE.MeshStandardMaterial;
  mustardAccent: THREE.MeshStandardMaterial;
  slateColumn: THREE.MeshStandardMaterial;
  frontWoodDoor: THREE.MeshStandardMaterial;
  marquesinaPorcelain: THREE.MeshPhysicalMaterial;
  graphiteMetal: THREE.MeshStandardMaterial;
  sidewalkConcrete: THREE.MeshStandardMaterial;
  streetAsphalt: THREE.MeshStandardMaterial;
  archGlass: THREE.MeshPhysicalMaterial;
  dispose: () => void;
}

export function createArchitecturalPBRMaterials(
  anisotropy = 4
): ArchitecturalPBRMaterials {
  const textures = createProceduralTexturePack(anisotropy);

  const stuccoWhite = new THREE.MeshStandardMaterial({
    map: textures.stucco.map,
    bumpMap: textures.stucco.bumpMap,
    bumpScale: 0.012,
    color: '#FFFFFF',
    roughness: 0.91,
    metalness: 0.0,
    envMapIntensity: 0.85,
  });

  const mustardAccent = new THREE.MeshStandardMaterial({
    bumpMap: textures.stucco.bumpMap,
    bumpScale: 0.011,
    color: '#D89E24',
    roughness: 0.75,
    metalness: 0.02,
    envMapIntensity: 0.95,
  });

  const slateColumn = new THREE.MeshStandardMaterial({
    map: textures.slateStone.map,
    bumpMap: textures.slateStone.bumpMap,
    bumpScale: 0.035,
    color: '#FFFFFF',
    roughness: 0.82,
    metalness: 0.04,
    envMapIntensity: 0.95,
  });

  const frontWoodDoor = new THREE.MeshStandardMaterial({
    map: textures.oakDoor.map,
    bumpMap: textures.oakDoor.bumpMap,
    bumpScale: 0.015,
    color: '#FFFFFF',
    roughness: 0.45,
    metalness: 0.02,
    envMapIntensity: 1.1,
  });

  const marquesinaPorcelain = new THREE.MeshPhysicalMaterial({
    map: textures.marquesinaTile.map,
    bumpMap: textures.marquesinaTile.bumpMap,
    roughnessMap: textures.marquesinaTile.roughnessMap,
    bumpScale: 0.008,
    color: '#FFFFFF',
    roughness: 0.42,
    metalness: 0.02,
    clearcoat: 0.35,
    clearcoatRoughness: 0.24,
    envMapIntensity: 1.2,
  });

  const graphiteMetal = new THREE.MeshStandardMaterial({
    map: textures.powderMetal.map,
    bumpMap: textures.powderMetal.bumpMap,
    bumpScale: 0.005,
    color: '#FFFFFF',
    roughness: 0.35,
    metalness: 0.8,
    envMapIntensity: 1.35,
  });

  const sidewalkConcrete = new THREE.MeshStandardMaterial({
    map: textures.sidewalkConcrete.map,
    bumpMap: textures.sidewalkConcrete.bumpMap,
    bumpScale: 0.018,
    color: '#FFFFFF',
    roughness: 0.88,
    metalness: 0.0,
  });

  const streetAsphalt = new THREE.MeshStandardMaterial({
    map: textures.streetAsphalt.map,
    bumpMap: textures.streetAsphalt.bumpMap,
    bumpScale: 0.024,
    color: '#FFFFFF',
    roughness: 0.92,
    metalness: 0.0,
  });

  const archGlass = new THREE.MeshPhysicalMaterial({
    color: '#E6F2FA',
    transparent: true,
    opacity: 0.28,
    roughness: 0.05,
    metalness: 0.1,
    reflectivity: 0.9,
    envMapIntensity: 2.0,
    depthWrite: false,
  });

  return {
    textures,
    stuccoWhite,
    mustardAccent,
    slateColumn,
    frontWoodDoor,
    marquesinaPorcelain,
    graphiteMetal,
    sidewalkConcrete,
    streetAsphalt,
    archGlass,
    dispose: () => {
      stuccoWhite.dispose();
      mustardAccent.dispose();
      slateColumn.dispose();
      frontWoodDoor.dispose();
      marquesinaPorcelain.dispose();
      graphiteMetal.dispose();
      sidewalkConcrete.dispose();
      streetAsphalt.dispose();
      archGlass.dispose();
      textures.dispose();
    },
  };
}

function upgradeMaterialInstance(
  material: THREE.Material,
  pbr: ArchitecturalPBRMaterials,
  stoneSourceMat?: THREE.Material
): THREE.Material {
  if (stoneSourceMat && material === stoneSourceMat) {
    return pbr.slateColumn;
  }

  if (
    !(material instanceof THREE.MeshStandardMaterial) &&
    !(material instanceof THREE.MeshPhysicalMaterial)
  ) {
    return material;
  }

  // Architectural glass panes
  if (material.transparent && material.opacity <= 0.55 && !material.map) {
    return pbr.archGlass;
  }

  // Warm peach interior accent walls — add real stucco micro-relief bumpMap while keeping warm tone!
  if (!material.map) {
    const c = material.color;
    const isStuccoWhite = c.r > 0.88 && c.g > 0.87 && c.b > 0.82 && material.roughness >= 0.72;
    const isGraphiteMetal = c.r < 0.35 && c.g < 0.37 && c.b < 0.4 && material.roughness <= 0.84;
    const isMustard = c.r > 0.72 && c.g > 0.48 && c.b < 0.24 && material.emissiveIntensity < 0.1;
    const isPeachWall = c.r > 0.82 && c.g > 0.65 && c.g < 0.78 && c.b > 0.5 && material.roughness >= 0.78;

    if (isStuccoWhite) {
      return pbr.stuccoWhite;
    }
    if (isGraphiteMetal) {
      return pbr.graphiteMetal;
    }
    if (isMustard) {
      return pbr.mustardAccent;
    }
    if (isPeachWall) {
      material.bumpMap = pbr.textures.stucco.bumpMap;
      material.bumpScale = 0.011;
      material.roughness = 0.9;
      material.needsUpdate = true;
      return material;
    }
  } else {
    // Wood doors & textured architectural finishes: refine reflection & micro-bump
    if (
      !(material instanceof THREE.MeshPhysicalMaterial) &&
      material.roughness >= 0.42 &&
      material.roughness <= 0.46 &&
      material.bumpScale >= 0.011 &&
      material.bumpScale <= 0.013
    ) {
      return pbr.frontWoodDoor;
    }
    if (material instanceof THREE.MeshPhysicalMaterial) {
      material.envMapIntensity = Math.max(material.envMapIntensity, 1.15);
      material.needsUpdate = true;
    }
  }

  return material;
}

export function applyArchitecturalPBRMaterials(
  root: THREE.Object3D,
  pbr: ArchitecturalPBRMaterials,
  stoneSourceMat?: THREE.Material
): void {
  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;

    // Upgrade Marquesina carport slab & entry walkway slab to large-format exterior porcelain tile
    if (
      child.geometry instanceof THREE.BoxGeometry &&
      child.geometry.parameters.width >= 1.8 &&
      child.geometry.parameters.height <= 0.22 &&
      child.position.y >= -0.14 &&
      child.position.y <= 0.02 &&
      child.position.z >= 3.2
    ) {
      child.material = pbr.marquesinaPorcelain;
      child.receiveShadow = true;
      return;
    }

    if (Array.isArray(child.material)) {
      child.material = child.material.map((m) =>
        upgradeMaterialInstance(m, pbr, stoneSourceMat)
      );
    } else if (child.material) {
      child.material = upgradeMaterialInstance(child.material, pbr, stoneSourceMat);
    }
  });
}
