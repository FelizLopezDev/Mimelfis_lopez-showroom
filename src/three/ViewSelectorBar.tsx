import { ArrowLeft, RotateCcw, Ruler } from 'lucide-react';
import {
  getDimensionsForLevel,
  type FloorLevelId,
  type HouseViewMode,
  type SpaceDimensionItem,
} from '../data/floorDimensions';

export interface ViewSelectorBarProps {
  activeView: HouseViewMode;
  isolatedSpace: SpaceDimensionItem | null;
  showMeasurements: boolean;
  onSelectView: (view: HouseViewMode) => void;
  onSelectSpace: (space: SpaceDimensionItem | null) => void;
  onToggleMeasurements: () => void;
  onResetCamera: () => void;
}

const VIEW_TABS: Array<{ id: HouseViewMode; label: string }> = [
  { id: 'fachada', label: 'Fachada' },
  { id: 'nivel1', label: 'Nivel 1' },
  { id: 'nivel2', label: 'Nivel 2' },
  { id: 'terraza', label: 'Terraza' },
];

export function ViewSelectorBar({
  activeView,
  isolatedSpace,
  showMeasurements,
  onSelectView,
  onSelectSpace,
  onToggleMeasurements,
  onResetCamera,
}: ViewSelectorBarProps) {
  const isFacade = activeView === 'fachada' && !isolatedSpace;
  const isMeasuresVisible = !isFacade && showMeasurements;

  const activeLevelForChips: FloorLevelId | null = isolatedSpace
    ? isolatedSpace.level
    : activeView !== 'fachada'
      ? activeView
      : null;

  const levelSpaces = activeLevelForChips ? getDimensionsForLevel(activeLevelForChips) : [];

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-3.5 z-10 flex flex-col items-center gap-2 px-3 sm:px-4">
      {/* Space selector strip: click any space to separate and view it alone */}
      {levelSpaces.length > 0 && (
        <div
          role="group"
          aria-label="Espacios del nivel para separar"
          className="pointer-events-auto flex max-w-full items-center gap-1.5 overflow-x-auto rounded-xl border border-[#E5E5EA] bg-[#FFFFFF]/92 px-2 py-1 shadow-xs backdrop-blur-sm"
        >
          {isolatedSpace && (
            <button
              type="button"
              onClick={() => onSelectSpace(null)}
              className="inline-flex min-h-[28px] items-center gap-1 rounded-lg bg-[var(--color-accent)] px-2.5 text-[11px] font-semibold text-[#FFFFFF] whitespace-nowrap shrink-0 transition-opacity hover:opacity-90 active:scale-95"
            >
              <ArrowLeft className="h-3 w-3" />
              <span>Planta completa</span>
            </button>
          )}

          {levelSpaces.map((space) => {
            const isSelected = isolatedSpace?.id === space.id;
            return (
              <button
                key={space.id}
                type="button"
                onClick={() => onSelectSpace(isSelected ? null : space)}
                className={`min-h-[28px] rounded-lg px-2.5 text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                  isSelected
                    ? 'bg-[#111111] font-semibold text-[#FFFFFF]'
                    : 'text-[#3A3A3C] hover:bg-[#F5F5F7] hover:text-[#111111]'
                }`}
              >
                {space.name}
              </button>
            );
          })}
        </div>
      )}

      {/* Main view toolbar + Reset button */}
      <div className="relative flex w-full items-center justify-center">
        <div
          role="toolbar"
          aria-label="Vistas por nivel y medidas"
          className="pointer-events-auto flex max-w-[calc(100%-56px)] items-center gap-1 overflow-x-auto rounded-2xl border border-[#E5E5EA] bg-[#FFFFFF]/95 p-1.5 shadow-sm backdrop-blur-sm"
        >
          {VIEW_TABS.map((tab) => {
            const isActive = activeView === tab.id && !isolatedSpace;
            const isParentOfIsolated = isolatedSpace?.level === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectView(tab.id)}
                className={`min-h-[36px] rounded-xl px-3 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors sm:px-3.5 ${
                  isActive
                    ? 'bg-[var(--color-accent)] text-[#FFFFFF]'
                    : isParentOfIsolated
                      ? 'border border-[var(--color-accent)]/40 bg-[var(--color-accent)]/10 text-[var(--color-accent)]'
                      : 'text-[#111111] hover:bg-[#F5F5F7]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}

          <div className="mx-0.5 h-5 w-px shrink-0 bg-[#E5E5EA]" aria-hidden="true" />

          <button
            type="button"
            onClick={onToggleMeasurements}
            title={
              isFacade
                ? 'Selecciona un nivel o toca una parte de la casa para ver sus medidas'
                : showMeasurements
                  ? 'Ocultar etiqueta de medidas'
                  : 'Mostrar etiqueta de medidas'
            }
            aria-pressed={isMeasuresVisible}
            aria-label="Alternar medidas"
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors sm:px-3 ${
              isFacade
                ? 'text-[#6E6E73]/55 hover:bg-[#F5F5F7]'
                : isMeasuresVisible
                  ? 'bg-[#111111] text-[#FFFFFF]'
                  : 'text-[#6E6E73] hover:bg-[#F5F5F7] hover:text-[#111111]'
            }`}
          >
            <Ruler className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Medidas</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onResetCamera}
          title="Restablecer encuadre"
          aria-label="Restablecer encuadre"
          className="pointer-events-auto absolute right-0 flex h-[44px] w-[44px] items-center justify-center rounded-xl border border-[#E5E5EA] bg-[#FFFFFF]/95 text-[#111111] shadow-sm transition-colors hover:bg-[#F5F5F7] active:scale-95"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
