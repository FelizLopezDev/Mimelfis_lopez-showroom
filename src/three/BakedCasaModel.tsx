import { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import { useThree, type ThreeEvent } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import type { HouseViewMode, SpaceDimensionItem } from '../data/floorDimensions';

export const CASA_BAKED_GLB_URL = '/models/casa_eafl_baked.glb';
export const DRACO_DECODER_PATH = '/draco/';

const REQUIRED_LEVEL_GROUPS = [
  'Nivel_1',
  'Nivel_2',
  'Terraza',
  'Techo',
  'Base_Exterior',
] as const;

export interface BakedCasaModelProps {
  activeView: HouseViewMode;
  isolatedSpace: SpaceDimensionItem | null;
  onPointerDown?: (e: ThreeEvent<PointerEvent>) => void;
  onClick?: (e: ThreeEvent<MouseEvent>) => void;
  onCenterOffsetDetected?: (offset: { x: number; z: number }) => void;
}

export function BakedCasaModel({
  activeView,
  isolatedSpace,
  onPointerDown,
  onClick,
  onCenterOffsetDetected,
}: BakedCasaModelProps) {
  const gltf = useGLTF(CASA_BAKED_GLB_URL, DRACO_DECODER_PATH);
  const { gl, invalidate } = useThree();
  const initializedRef = useRef<boolean>(false);

  // One-time material tuning, Draco hierarchy verification & centerOffset sync
  useLayoutEffect(() => {
    const casaRoot = gltf.scene.getObjectByName('Casa_EAFL') ?? gltf.scene;
    const maxAnisotropy = Math.min(gl.capabilities.getMaxAnisotropy(), 8);

    if (!initializedRef.current) {
      initializedRef.current = true;

      gltf.scene.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;

        obj.castShadow = false;
        obj.receiveShadow = false;

        const materials = Array.isArray(obj.material)
          ? obj.material
          : [obj.material];

        for (const mat of materials) {
          if (!(mat instanceof THREE.MeshStandardMaterial)) continue;

          for (const tex of [mat.map, mat.emissiveMap, mat.normalMap]) {
            if (tex) {
              tex.anisotropy = maxAnisotropy;
              tex.needsUpdate = true;
            }
          }

          if (mat.name === 'Material_4' || mat.transparent) {
            // Real-time architectural glass with sunset sky reflections
            mat.transparent = true;
            mat.opacity = 0.28;
            mat.roughness = 0.05;
            mat.metalness = 0.1;
            mat.depthWrite = false;
            mat.envMapIntensity = 1.55;
            mat.needsUpdate = true;
          } else if (mat.name.startsWith('Mat_Baked_') || mat.emissiveMap) {
            // Preserve Cycles AgX baked lighting while letting tangent NormalMap catch subtle grazing sky relief
            mat.emissive = new THREE.Color(0xffffff);
            mat.emissiveIntensity = 0.92;
            mat.envMapIntensity = 0.14;
            mat.roughness = 1.0;
            mat.metalness = 0.0;
            mat.needsUpdate = true;
          }
        }
      });

      const foundGroups = REQUIRED_LEVEL_GROUPS.filter((name) =>
        Boolean(casaRoot.getObjectByName(name))
      );
      const missingGroups = REQUIRED_LEVEL_GROUPS.filter(
        (name) => !casaRoot.getObjectByName(name)
      );

      const detectedOffset = {
        x: Number((-casaRoot.position.x).toFixed(4)),
        z: Number((-casaRoot.position.z).toFixed(4)),
      };

      console.info(
        `[CasaEAFL] Draco GLB cargado correctamente (${CASA_BAKED_GLB_URL})`,
        {
          gruposEncontrados: foundGroups,
          gruposFaltantes: missingGroups,
          subTechosCorte: {
            Techo_Nivel_1: Boolean(casaRoot.getObjectByName('Techo_Nivel_1')),
            Techo_Nivel_2: Boolean(casaRoot.getObjectByName('Techo_Nivel_2')),
          },
          centerOffset: detectedOffset,
        }
      );

      onCenterOffsetDetected?.(detectedOffset);
    }

    invalidate();
  }, [gltf.scene, gl, invalidate, onCenterOffsetDetected]);

  // Floor & cutaway visibility sync (Fachada | Nivel 1 | Nivel 2 | Terraza | Isolated space)
  useLayoutEffect(() => {
    const casaRoot = gltf.scene.getObjectByName('Casa_EAFL') ?? gltf.scene;

    const nivel1 = casaRoot.getObjectByName('Nivel_1');
    const nivel2 = casaRoot.getObjectByName('Nivel_2');
    const terraza = casaRoot.getObjectByName('Terraza');
    const techo = casaRoot.getObjectByName('Techo');
    const baseExterior = casaRoot.getObjectByName('Base_Exterior');
    const techoNivel1 = casaRoot.getObjectByName('Techo_Nivel_1');
    const techoNivel2 = casaRoot.getObjectByName('Techo_Nivel_2');
    const jardineraTerraza = casaRoot.getObjectByName('Jardinera_Terraza');

    if (isolatedSpace) {
      if (nivel1) nivel1.visible = isolatedSpace.level === 'nivel1';
      if (nivel2) nivel2.visible = isolatedSpace.level === 'nivel2';
      if (terraza) terraza.visible = isolatedSpace.level === 'terraza';
      if (techo) techo.visible = false;
      if (baseExterior) baseExterior.visible = false;
      if (techoNivel1) techoNivel1.visible = false;
      if (techoNivel2) techoNivel2.visible = false;
      if (jardineraTerraza) jardineraTerraza.visible = false;
      invalidate();
      return;
    }

    if (activeView === 'fachada') {
      if (nivel1) nivel1.visible = true;
      if (nivel2) nivel2.visible = true;
      if (terraza) terraza.visible = true;
      if (techo) techo.visible = true;
      if (baseExterior) baseExterior.visible = true;
      if (techoNivel1) techoNivel1.visible = true;
      if (techoNivel2) techoNivel2.visible = true;
      if (jardineraTerraza) jardineraTerraza.visible = true;
    } else if (activeView === 'nivel1') {
      if (nivel1) nivel1.visible = true;
      if (nivel2) nivel2.visible = false;
      if (terraza) terraza.visible = false;
      if (techo) techo.visible = false;
      if (baseExterior) baseExterior.visible = true;
      if (techoNivel1) techoNivel1.visible = false;
      if (techoNivel2) techoNivel2.visible = false;
      if (jardineraTerraza) jardineraTerraza.visible = false;
    } else if (activeView === 'nivel2') {
      if (nivel1) nivel1.visible = true;
      if (nivel2) nivel2.visible = true;
      if (terraza) terraza.visible = false;
      if (techo) techo.visible = false;
      if (baseExterior) baseExterior.visible = true;
      if (techoNivel1) techoNivel1.visible = true;
      if (techoNivel2) techoNivel2.visible = false;
      if (jardineraTerraza) jardineraTerraza.visible = false;
    } else if (activeView === 'terraza') {
      if (nivel1) nivel1.visible = true;
      if (nivel2) nivel2.visible = true;
      if (terraza) terraza.visible = true;
      if (techo) techo.visible = false;
      if (baseExterior) baseExterior.visible = true;
      if (techoNivel1) techoNivel1.visible = true;
      if (techoNivel2) techoNivel2.visible = true;
      if (jardineraTerraza) jardineraTerraza.visible = true;
    }

    invalidate();
  }, [gltf.scene, activeView, isolatedSpace, invalidate]);

  return (
    <primitive
      object={gltf.scene}
      onPointerDown={onPointerDown}
      onClick={onClick}
    />
  );
}

useGLTF.preload(CASA_BAKED_GLB_URL, DRACO_DECODER_PATH);
