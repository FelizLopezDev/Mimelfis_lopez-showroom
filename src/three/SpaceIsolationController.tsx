import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { HouseViewMode, SpaceDimensionItem } from '../data/floorDimensions';

export interface SpaceIsolationControllerProps {
  activeView: HouseViewMode;
  isolatedSpace: SpaceDimensionItem | null;
  centerOffsetX: number;
  centerOffsetZ: number;
}

export function SpaceIsolationController({
  activeView,
  isolatedSpace,
  centerOffsetX,
  centerOffsetZ,
}: SpaceIsolationControllerProps) {
  const { gl, invalidate } = useThree();

  useEffect(() => {
    if (!isolatedSpace) {
      gl.clippingPlanes = [];
    } else {
      const minX = isolatedSpace.bounds.x0 - centerOffsetX;
      const maxX = isolatedSpace.bounds.x1 - centerOffsetX;
      const minY = isolatedSpace.bounds.y0;
      const maxY = isolatedSpace.bounds.y1;
      const minZ = isolatedSpace.bounds.z0 - centerOffsetZ;
      const maxZ = isolatedSpace.bounds.z1 - centerOffsetZ;

      gl.clippingPlanes = [
        new THREE.Plane(new THREE.Vector3(1, 0, 0), -minX),
        new THREE.Plane(new THREE.Vector3(-1, 0, 0), maxX),
        new THREE.Plane(new THREE.Vector3(0, 1, 0), -minY),
        new THREE.Plane(new THREE.Vector3(0, -1, 0), maxY),
        new THREE.Plane(new THREE.Vector3(0, 0, 1), -minZ),
        new THREE.Plane(new THREE.Vector3(0, 0, -1), maxZ),
      ];
    }

    invalidate();

    return () => {
      gl.clippingPlanes = [];
    };
  }, [gl, invalidate, activeView, isolatedSpace, centerOffsetX, centerOffsetZ]);

  if (!isolatedSpace) return null;

  const minX = isolatedSpace.bounds.x0 - centerOffsetX;
  const maxX = isolatedSpace.bounds.x1 - centerOffsetX;
  const minY = isolatedSpace.bounds.y0;
  const minZ = isolatedSpace.bounds.z0 - centerOffsetZ;
  const maxZ = isolatedSpace.bounds.z1 - centerOffsetZ;

  return (
    <mesh position={[(minX + maxX) / 2, minY + 0.035, (minZ + maxZ) / 2]}>
      <boxGeometry args={[maxX - minX, 0.07, maxZ - minZ]} />
      <meshStandardMaterial color="#DFDDD7" roughness={0.88} />
    </mesh>
  );
}
