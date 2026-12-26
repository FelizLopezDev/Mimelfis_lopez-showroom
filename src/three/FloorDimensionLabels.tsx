import { Html } from '@react-three/drei';
import {
  getDimensionsForLevel,
  type HouseViewMode,
  type SpaceDimensionItem,
} from '../data/floorDimensions';

export interface FloorDimensionLabelsProps {
  activeView: HouseViewMode;
  showMeasurements: boolean;
  isolatedSpace: SpaceDimensionItem | null;
  centerOffsetX: number;
  centerOffsetZ: number;
  onSelectSpace: (space: SpaceDimensionItem) => void;
}

export function FloorDimensionLabels({
  activeView,
  showMeasurements,
  isolatedSpace,
  centerOffsetX,
  centerOffsetZ,
  onSelectSpace,
}: FloorDimensionLabelsProps) {
  if (!showMeasurements) {
    return null;
  }

  if (isolatedSpace) {
    const cx = (isolatedSpace.bounds.x0 + isolatedSpace.bounds.x1) / 2 - centerOffsetX;
    const cz = (isolatedSpace.bounds.z0 + isolatedSpace.bounds.z1) / 2 - centerOffsetZ;
    const topY = isolatedSpace.bounds.y1 + 0.28;

    return (
      <Html
        position={[cx, topY, cz]}
        center
        zIndexRange={[10, 0]}
        style={{ pointerEvents: 'none', userSelect: 'none' }}
      >
        <div className="pointer-events-none flex flex-col items-center select-none">
          <div className="rounded-xl border border-[var(--color-accent)]/60 bg-[#111318]/92 px-2.5 py-1.5 text-center text-[#FFFFFF] shadow-md backdrop-blur-sm whitespace-nowrap">
            <div className="text-[11px] font-semibold leading-tight tracking-tight">
              {isolatedSpace.name}
            </div>
            <div className="mt-0.5 text-[9.5px] font-mono leading-tight text-white/85">
              {isolatedSpace.dimensions} · {isolatedSpace.area}
            </div>
          </div>
          <div className="h-2.5 w-px bg-[var(--color-accent)]/70" />
          <div className="h-1.5 w-1.5 rounded-full bg-[var(--color-accent)]" />
        </div>
      </Html>
    );
  }

  if (activeView === 'fachada') {
    return null;
  }

  const dimensions = getDimensionsForLevel(activeView);

  return (
    <>
      {dimensions.map((item) => (
        <Html
          key={item.id}
          position={[
            item.position[0] - centerOffsetX,
            item.position[1],
            item.position[2] - centerOffsetZ,
          ]}
          center
          zIndexRange={[10, 0]}
          style={{ userSelect: 'none' }}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectSpace(item);
            }}
            title={`Separar ${item.name}`}
            className="group pointer-events-auto flex cursor-pointer flex-col items-center select-none transition-transform hover:scale-105 active:scale-95"
          >
            <div className="rounded-lg border border-white/15 bg-[#111318]/88 px-2 py-1 text-center text-[#FFFFFF] shadow-sm backdrop-blur-sm whitespace-nowrap transition-colors group-hover:border-[var(--color-accent)] group-hover:bg-[#111318]">
              <div className="text-[10px] font-semibold leading-tight tracking-tight">
                {item.name}
              </div>
              <div className="mt-0.5 text-[9px] font-mono leading-tight text-white/80">
                {item.dimensions} · {item.area}
              </div>
            </div>
            <div className="h-2 w-px bg-[#111318]/55" />
            <div className="h-1.5 w-1.5 rounded-full bg-[var(--color-accent)] shadow-xs" />
          </button>
        </Html>
      ))}
    </>
  );
}
