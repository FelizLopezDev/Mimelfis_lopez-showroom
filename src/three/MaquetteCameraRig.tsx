import { useEffect, useRef } from 'react';
import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import type {
  FloorLevelId,
  HouseViewMode,
  SpaceDimensionItem,
} from '../data/floorDimensions';

export interface MaquetteCameraRigProps {
  activeView: HouseViewMode;
  isolatedSpace: SpaceDimensionItem | null;
  centerOffsetX: number;
  centerOffsetZ: number;
  resetNonce: number;
}

const FLOOR_TARGET_Y: Record<FloorLevelId, number> = {
  nivel1: 0.75,
  nivel2: 3.45,
  terraza: 6.15,
};

function getFacadeFraming(aspect: number) {
  const scale = aspect < 0.72 ? 1.48 : aspect < 1.0 ? 1.22 : 1.0;
  return {
    target: new THREE.Vector3(0, 3.75, 0),
    position: new THREE.Vector3(5.2 * scale, 5.15, 18.2 * scale),
  };
}

function getDollhouseFraming(level: FloorLevelId, aspect: number) {
  const floorY = FLOOR_TARGET_Y[level];
  const scale = aspect < 0.72 ? 1.44 : aspect < 1.0 ? 1.2 : 1.0;
  return {
    target: new THREE.Vector3(0, floorY, 0),
    position: new THREE.Vector3(9.4 * scale, floorY + 12.6 * scale, 11.4 * scale),
  };
}

function getIsolatedSpaceFraming(
  space: SpaceDimensionItem,
  centerOffsetX: number,
  centerOffsetZ: number,
  aspect: number
): { target: THREE.Vector3; position: THREE.Vector3 } {
  const cx = (space.bounds.x0 + space.bounds.x1) / 2 - centerOffsetX;
  const cz = (space.bounds.z0 + space.bounds.z1) / 2 - centerOffsetZ;
  const cy = space.bounds.y0 + (space.bounds.y1 - space.bounds.y0) * 0.42;
  const span = Math.max(
    space.bounds.x1 - space.bounds.x0,
    space.bounds.z1 - space.bounds.z0,
    3.0
  );
  const scale = aspect < 0.72 ? 1.42 : aspect < 1.0 ? 1.18 : 1.0;
  const dist = span * 1.35 * scale;
  const target = new THREE.Vector3(cx, cy, cz);
  const position = new THREE.Vector3(
    cx + dist * 0.68,
    cy + dist * 0.86,
    cz + dist * 0.78
  );
  return { target, position };
}

export function MaquetteCameraRig({
  activeView,
  isolatedSpace,
  centerOffsetX,
  centerOffsetZ,
  resetNonce,
}: MaquetteCameraRigProps) {
  const { camera, size, invalidate } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const prevViewRef = useRef<HouseViewMode>('fachada');
  const prevIsolatedIdRef = useRef<string | null>(null);
  const prevResetRef = useRef<number>(resetNonce);

  const transitionRef = useRef<{
    active: boolean;
    elapsed: number;
    duration: number;
    startPos: THREE.Vector3;
    endPos: THREE.Vector3;
    startTarget: THREE.Vector3;
    endTarget: THREE.Vector3;
  }>({
    active: false,
    elapsed: 0,
    duration: 0.68,
    startPos: new THREE.Vector3(),
    endPos: new THREE.Vector3(),
    startTarget: new THREE.Vector3(),
    endTarget: new THREE.Vector3(),
  });

  // Set initial flattering 3/4 front facade angle on mount
  useEffect(() => {
    const aspect = Math.max(size.width, 1) / Math.max(size.height, 1);
    const initial = getFacadeFraming(aspect);
    camera.position.copy(initial.position);
    camera.lookAt(initial.target);
    if (controlsRef.current) {
      controlsRef.current.target.copy(initial.target);
      controlsRef.current.update();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Yield immediately whenever the user drags or zooms OrbitControls
  useEffect(() => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    const cancelOnUserGrab = () => {
      transitionRef.current.active = false;
    };
    ctrl.addEventListener('start', cancelOnUserGrab);
    return () => {
      ctrl.removeEventListener('start', cancelOnUserGrab);
    };
  }, []);

  // Smooth camera transition on view change, isolated space selection, or Reset button
  useEffect(() => {
    const aspect = Math.max(size.width, 1) / Math.max(size.height, 1);
    const prevView = prevViewRef.current;
    const prevIsolatedId = prevIsolatedIdRef.current;
    const isResetTriggered = resetNonce !== prevResetRef.current;

    prevViewRef.current = activeView;
    prevIsolatedIdRef.current = isolatedSpace?.id ?? null;
    prevResetRef.current = resetNonce;

    const currentTarget = controlsRef.current
      ? controlsRef.current.target.clone()
      : new THREE.Vector3(0, 3.75, 0);

    let nextTarget: THREE.Vector3;
    let nextPos: THREE.Vector3;

    if (isolatedSpace) {
      const framing = getIsolatedSpaceFraming(
        isolatedSpace,
        centerOffsetX,
        centerOffsetZ,
        aspect
      );
      nextTarget = framing.target;
      nextPos = framing.position;
    } else if (activeView === 'fachada') {
      const framing = getFacadeFraming(aspect);
      nextTarget = framing.target;
      nextPos = framing.position;
    } else if (prevView === 'fachada' || prevIsolatedId !== null || isResetTriggered) {
      // Coming from facade, exiting an isolated room, or pressing Reset: frame entire floor cleanly
      const framing = getDollhouseFraming(activeView, aspect);
      nextTarget = framing.target;
      nextPos = framing.position;
    } else {
      // Switching directly between full aerial floors (Nivel 1 <-> Nivel 2 <-> Terraza): preserve zoom
      const floorY = FLOOR_TARGET_Y[activeView];
      const currentOffset = camera.position.clone().sub(currentTarget);
      currentOffset.y = Math.max(currentOffset.y, 8.8);
      nextTarget = new THREE.Vector3(0, floorY, 0);
      nextPos = nextTarget.clone().add(currentOffset);
    }

    transitionRef.current = {
      active: true,
      elapsed: 0,
      duration: 0.68,
      startPos: camera.position.clone(),
      endPos: nextPos,
      startTarget: currentTarget,
      endTarget: nextTarget,
    };
    invalidate();
  }, [
    activeView,
    isolatedSpace,
    centerOffsetX,
    centerOffsetZ,
    resetNonce,
    camera,
    size.width,
    size.height,
    invalidate,
  ]);

  useFrame((_, rawDelta) => {
    const tr = transitionRef.current;
    if (!tr.active || !controlsRef.current) return;

    const dt = Math.min(rawDelta, 0.05);
    tr.elapsed = Math.min(tr.duration, tr.elapsed + dt);
    const t = tr.elapsed / tr.duration;
    const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

    camera.position.lerpVectors(tr.startPos, tr.endPos, eased);
    controlsRef.current.target.lerpVectors(tr.startTarget, tr.endTarget, eased);
    controlsRef.current.update();
    invalidate();

    if (t >= 1) {
      tr.active = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      maxPolarAngle={Math.PI * 0.495}
      minDistance={isolatedSpace ? 2.0 : 5.0}
      maxDistance={38}
    />
  );
}
