import { useCallback, useEffect, useMemo, useRef, useState, Suspense } from 'react';
import * as THREE from 'three';
import { Canvas, type ThreeEvent } from '@react-three/fiber';
import type { SpaceViewerProps } from '../registry';
import {
  findSpaceAtPoint,
  getSpaceById,
  type HouseViewMode,
  type SpaceDimensionItem,
} from '../../data/floorDimensions';
import { BakedCasaModel } from '../../three/BakedCasaModel';
import { SkyDome } from '../../three/ArchitecturalContext';
import { LightingAndEnvironment } from '../../three/LightingAndEnvironment';

function createLightweightSkyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 8;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0.0, '#BFD8F6');
  grad.addColorStop(0.45, '#DCEAF9');
  grad.addColorStop(0.75, '#F4F3EE');
  grad.addColorStop(1.0, '#EAE5DC');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 8, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
import { MaquetteCameraRig } from '../../three/MaquetteCameraRig';
import { FloorDimensionLabels } from '../../three/FloorDimensionLabels';
import { SpaceIsolationController } from '../../three/SpaceIsolationController';
import { ViewSelectorBar } from '../../three/ViewSelectorBar';

export function CasaPradoOrientalViewer({ propertyTitle }: SpaceViewerProps) {
  const [activeView, setActiveView] = useState<HouseViewMode>('fachada');
  const [selectedSpaceId, setSelectedSpaceId] = useState<string | null>(null);
  const [showMeasurements, setShowMeasurements] = useState<boolean>(true);
  const [resetNonce, setResetNonce] = useState<number>(0);
  const [hasInteracted, setHasInteracted] = useState<boolean>(false);
  const [centerOffset, setCenterOffset] = useState<{ x: number; z: number }>({
    x: 0,
    z: -0.28,
  });

  const pointerDownPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const skyTexture = useMemo(() => createLightweightSkyTexture(), []);
  useEffect(() => () => skyTexture.dispose(), [skyTexture]);

  const isolatedSpace = useMemo(
    () => getSpaceById(selectedSpaceId),
    [selectedSpaceId]
  );

  const handleSelectView = useCallback((view: HouseViewMode) => {
    setSelectedSpaceId(null);
    setActiveView(view);
  }, []);

  const handleSelectSpace = useCallback((space: SpaceDimensionItem | null) => {
    if (!space) {
      setSelectedSpaceId(null);
      return;
    }
    setActiveView(space.level);
    setSelectedSpaceId(space.id);
  }, []);

  const handleToggleMeasurements = useCallback(() => {
    if (activeView === 'fachada' && !isolatedSpace) {
      setActiveView('nivel1');
      setShowMeasurements(true);
      return;
    }
    setShowMeasurements((prev) => !prev);
  }, [activeView, isolatedSpace]);

  const handleResetCamera = useCallback(() => {
    setResetNonce((n) => n + 1);
  }, []);

  const handleHousePointerDown = useCallback((e: ThreeEvent<PointerEvent>) => {
    pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
  }, []);

  const handleHouseClick = useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      const moveDist = Math.hypot(
        e.clientX - pointerDownPosRef.current.x,
        e.clientY - pointerDownPosRef.current.y
      );
      if (moveDist > 6) return;
      if (isolatedSpace) return;

      const hx = e.point.x + centerOffset.x;
      const hy = e.point.y;
      const hz = e.point.z + centerOffset.z;

      const hitSpace = findSpaceAtPoint(hx, hy, hz, activeView);
      if (hitSpace) {
        setActiveView(hitSpace.level);
        setSelectedSpaceId(hitSpace.id);
      }
    },
    [activeView, isolatedSpace, centerOffset.x, centerOffset.z]
  );

  return (
    <div
      onPointerDown={() => setHasInteracted(true)}
      className="relative h-full w-full overflow-hidden bg-[#E5EEF8] select-none touch-none"
      aria-label={`Visor 3D interactivo de ${propertyTitle}`}
    >
      <Canvas
        frameloop="demand"
        dpr={[1, 1.5]}
        camera={{ fov: 45, near: 0.15, far: 180, position: [5.2, 5.15, 18.2] }}
        gl={{
          antialias: true,
          toneMapping: THREE.NoToneMapping,
        }}
        className="h-full w-full cursor-grab active:cursor-grabbing"
      >
        <color attach="background" args={['#E7EFF8']} />

        <SkyDome skyTexture={skyTexture} />

        <LightingAndEnvironment />

        <SpaceIsolationController
          activeView={activeView}
          isolatedSpace={isolatedSpace}
          centerOffsetX={centerOffset.x}
          centerOffsetZ={centerOffset.z}
        />

        <Suspense fallback={null}>
          <BakedCasaModel
            activeView={activeView}
            isolatedSpace={isolatedSpace}
            onPointerDown={handleHousePointerDown}
            onClick={handleHouseClick}
            onCenterOffsetDetected={setCenterOffset}
          />
        </Suspense>

        <FloorDimensionLabels
          activeView={activeView}
          showMeasurements={showMeasurements}
          isolatedSpace={isolatedSpace}
          centerOffsetX={centerOffset.x}
          centerOffsetZ={centerOffset.z}
          onSelectSpace={handleSelectSpace}
        />

        <MaquetteCameraRig
          activeView={activeView}
          isolatedSpace={isolatedSpace}
          centerOffsetX={centerOffset.x}
          centerOffsetZ={centerOffset.z}
          resetNonce={resetNonce}
        />
      </Canvas>

      {!hasInteracted && !isolatedSpace && (
        <div className="pointer-events-none absolute inset-x-0 top-14 flex justify-center">
          <span className="rounded-lg border border-[#E5E5EA] bg-[#FFFFFF]/90 px-3 py-1 text-[11px] font-medium tracking-tight text-[#6E6E73] backdrop-blur-sm">
            Toca cualquier área de la casa para separarla y verla sola
          </span>
        </div>
      )}

      <ViewSelectorBar
        activeView={activeView}
        isolatedSpace={isolatedSpace}
        showMeasurements={showMeasurements}
        onSelectView={handleSelectView}
        onSelectSpace={handleSelectSpace}
        onToggleMeasurements={handleToggleMeasurements}
        onResetCamera={handleResetCamera}
      />
    </div>
  );
}
