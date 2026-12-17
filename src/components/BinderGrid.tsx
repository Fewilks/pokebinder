import React from 'react';
import { ChevronLeft, ChevronRight, Maximize2, Plus } from 'lucide-react';
import type {
  BinderFilter,
  BinderGridSize,
  BinderSlot,
  PokemonCardData,
} from '../types/binder';
import { BINDER_GRID_CONFIGS } from '../utils/binderStorage';
import { BinderSlotCard, type SlotRenderState } from './BinderSlotCard';

interface BinderGridProps {
  slots: BinderSlot[];
  gridSize: BinderGridSize;
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onAddPage: () => void;
  onOpenFullPage?: () => void;
  getSlotState: (slot: BinderSlot | null) => SlotRenderState;
  filter: BinderFilter;
  onSwapSlots: (fromIndex: number, toIndex: number) => void;
  onDropFromTray?: (trayUid: string, toIndex: number) => void;
  onToggleMissing: (index: number) => void;
  onMoveToTray: (index: number) => void;
  onClearSlot: (index: number) => void;
  onRetryFetch: (slot: BinderSlot) => void;
  onInspectCard: (card: PokemonCardData, slot: BinderSlot, globalIndex: number) => void;
}

const GRID_LAYOUT_STYLES: Record<
  BinderGridSize,
  { containerMaxW: string; gridColsClass: string }
> = {
  '2x2': { containerMaxW: 'max-w-[560px]', gridColsClass: 'grid-cols-2' },
  '3x3': { containerMaxW: 'max-w-[780px]', gridColsClass: 'grid-cols-3' },
  '4x3': { containerMaxW: 'max-w-[920px]', gridColsClass: 'grid-cols-2 sm:grid-cols-4' },
  '4x4': { containerMaxW: 'max-w-[920px]', gridColsClass: 'grid-cols-2 sm:grid-cols-4' },
};

export const BinderGrid: React.FC<BinderGridProps> = ({
  slots,
  gridSize,
  currentPage,
  totalPages,
  onPageChange,
  onAddPage,
  onOpenFullPage,
  getSlotState,
  filter,
  onSwapSlots,
  onDropFromTray,
  onToggleMissing,
  onMoveToTray,
  onClearSlot,
  onRetryFetch,
  onInspectCard,
}) => {
  const [draggedIndex, setDraggedIndex] = React.useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = React.useState<number | null>(null);
  const pageTurnTimerRef = React.useRef<number | null>(null);

  const gridConfig = BINDER_GRID_CONFIGS[gridSize];
  const slotsPerPage = gridConfig.slotsPerPage;
  const layoutStyle = GRID_LAYOUT_STYLES[gridSize];
  const pageStartIndex = currentPage * slotsPerPage;

  const clearPageTurnTimer = () => {
    if (pageTurnTimerRef.current !== null) {
      window.clearTimeout(pageTurnTimerRef.current);
      pageTurnTimerRef.current = null;
    }
  };

  const handleDragStart = (globalIndex: number, e: React.DragEvent<HTMLDivElement>) => {
    setDraggedIndex(globalIndex);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(globalIndex));
  };

  const handleDragOver = (globalIndex: number, e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverIndex !== globalIndex) {
      setDragOverIndex(globalIndex);
    }
  };

  const handleDragLeave = (globalIndex: number) => {
    if (dragOverIndex === globalIndex) {
      setDragOverIndex(null);
    }
  };

  const handleDrop = (globalIndex: number, e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    clearPageTurnTimer();
    const trayUidDirect = e.dataTransfer.getData('application/x-pokevault-tray');
    const rawFrom = e.dataTransfer.getData('text/plain');
    const trayUid = trayUidDirect || (rawFrom.startsWith('tray:') ? rawFrom.slice(5) : '');

    setDraggedIndex(null);
    setDragOverIndex(null);

    if (trayUid && onDropFromTray) {
      onDropFromTray(trayUid, globalIndex);
      return;
    }

    const fromIndex = draggedIndex !== null ? draggedIndex : Number.parseInt(rawFrom, 10);
    if (!Number.isNaN(fromIndex) && fromIndex !== globalIndex) {
      onSwapSlots(fromIndex, globalIndex);
    }
  };

  const handleDragEnd = () => {
    clearPageTurnTimer();
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleNavDragOver = (targetPage: number, e: React.DragEvent<HTMLButtonElement>) => {
    if (draggedIndex === null) return;
    e.preventDefault();
    if (pageTurnTimerRef.current === null) {
      pageTurnTimerRef.current = window.setTimeout(() => {
        onPageChange(targetPage);
        pageTurnTimerRef.current = null;
      }, 450);
    }
  };

  const pockets = Array.from({ length: slotsPerPage }, (_, offset) => {
    const globalIndex = pageStartIndex + offset;
    const slot = slots[globalIndex] ?? null;
    return { offset, globalIndex, slot };
  });

  return (
    <div className="flex flex-col items-center w-full">
      {/* Pagination & Sheet Controls */}
      <div
        className={`w-full ${layoutStyle.containerMaxW} flex flex-wrap items-center justify-between gap-2 sm:gap-3 mb-4`}
      >
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            disabled={currentPage <= 0}
            onClick={() => onPageChange(currentPage - 1)}
            onDragOver={(e) => {
              if (currentPage > 0) handleNavDragOver(currentPage - 1, e);
            }}
            onDragLeave={clearPageTurnTimer}
            className="inline-flex items-center gap-1 px-2.5 sm:px-3.5 py-2 text-xs font-medium rounded-lg bg-white hover:bg-slate-100 dark:bg-[#151A25] dark:hover:bg-[#1C2231] disabled:opacity-40 disabled:pointer-events-none text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs dark:shadow-none"
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Página Anterior</span>
            <span className="sm:hidden">Anterior</span>
          </button>

          <button
            type="button"
            disabled={currentPage >= totalPages - 1}
            onClick={() => onPageChange(currentPage + 1)}
            onDragOver={(e) => {
              if (currentPage < totalPages - 1) handleNavDragOver(currentPage + 1, e);
            }}
            onDragLeave={clearPageTurnTimer}
            className="inline-flex items-center gap-1 px-2.5 sm:px-3.5 py-2 text-xs font-medium rounded-lg bg-white hover:bg-slate-100 dark:bg-[#151A25] dark:hover:bg-[#1C2231] disabled:opacity-40 disabled:pointer-events-none text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs dark:shadow-none"
          >
            <span className="hidden sm:inline">Próxima Página</span>
            <span className="sm:hidden">Próxima</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          <span className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 font-mono tabular-nums whitespace-nowrap">
            <span className="hidden sm:inline">Página {currentPage + 1} de {totalPages}</span>
            <span className="sm:hidden">Pág. {currentPage + 1}/{totalPages}</span>
          </span>

          <button
            type="button"
            onClick={onAddPage}
            className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-2 text-xs font-medium rounded-lg bg-white hover:bg-slate-100 dark:bg-white/[0.04] dark:hover:bg-white/[0.09] text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs dark:shadow-none"
          >
            <Plus className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
            <span className="hidden sm:inline">Nova Página</span>
            <span className="sm:hidden">Página</span>
          </button>

          {onOpenFullPage && (
            <button
              type="button"
              onClick={onOpenFullPage}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-amber-400/20 hover:bg-amber-400 text-amber-800 dark:text-amber-300 hover:text-slate-950 border border-amber-500/40 dark:border-amber-400/35 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Visualizar a página completa ajustada à tela"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Página Completa</span>
            </button>
          )}
        </div>
      </div>

      {/* Physical Binder Folio */}
      <div
        className={`relative w-full ${layoutStyle.containerMaxW} rounded-2xl bg-gradient-to-br from-slate-200 via-slate-100 to-slate-200/90 dark:from-[#161B26] dark:via-[#121620] dark:to-[#0E1119] border border-slate-300 dark:border-white/12 ring-1 ring-inset ring-black/[0.03] dark:ring-white/[0.04] shadow-[0_20px_50px_rgba(15,23,42,0.12)] dark:shadow-[0_24px_64px_rgba(0,0,0,0.65)] p-3 sm:p-5 md:p-6 flex items-stretch gap-3 sm:gap-5`}
      >
        {/* Realistic Collector Binder Spine & Rings */}
        <div
          aria-hidden="true"
          className="hidden sm:flex flex-col justify-between items-center w-6 py-8 shrink-0 border-r border-dashed border-slate-300 dark:border-white/10 pr-3"
        >
          {(gridSize === '2x2' ? [0, 1] : [0, 1, 2]).map((ring) => (
            <div key={ring} className="flex flex-col items-center gap-1">
              <div className="w-4 h-7 rounded-full border-2 border-slate-400/80 dark:border-slate-400/70 bg-gradient-to-r from-slate-300/60 via-white/80 to-slate-400/60 dark:from-slate-300/25 dark:via-slate-100/45 dark:to-slate-600/30 shadow-inner" />
              <div className="w-2 h-2 rounded-full bg-slate-400/80 dark:bg-slate-700/80 border border-slate-500/30 dark:border-white/10" />
            </div>
          ))}
        </div>

        {/* Dynamic Pocket Sheet */}
        <div className="flex-1">
          <div className={`grid ${layoutStyle.gridColsClass} gap-2.5 sm:gap-4 md:gap-5`}>
            {pockets.map(({ offset, globalIndex, slot }) => (
              <BinderSlotCard
                key={slot ? `${slot.uid}-${globalIndex}` : `empty-pocket-${globalIndex}`}
                slot={slot}
                globalIndex={globalIndex}
                pocketNumberOnPage={offset + 1}
                slotsPerPage={slotsPerPage}
                slotState={getSlotState(slot)}
                filter={filter}
                isDragging={draggedIndex === globalIndex}
                isDragOver={dragOverIndex === globalIndex && draggedIndex !== globalIndex}
                onDragStart={handleDragStart}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onDragEnd={handleDragEnd}
                onToggleMissing={onToggleMissing}
                onMoveToTray={onMoveToTray}
                onClearSlot={onClearSlot}
                onRetryFetch={onRetryFetch}
                onInspectCard={onInspectCard}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Quick Page Selector Strip */}
      {totalPages > 1 && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
          {Array.from({ length: totalPages }, (_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onPageChange(idx)}
              className={`min-w-[34px] h-8 px-2.5 rounded-md text-xs font-mono tabular-nums transition-colors cursor-pointer ${
                idx === currentPage
                  ? 'bg-amber-400 text-slate-950 font-semibold shadow-xs'
                  : 'bg-white dark:bg-[#151A25] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-300 dark:border-white/10'
              }`}
            >
              {idx + 1}
            </button>
          ))}
        </div>
      )}

      <p className="mt-3 text-xs text-slate-500 text-center">
        Arraste e solte qualquer carta sobre outro bolso para reorganizar a pasta e atualizar sua lista automaticamente.
      </p>
    </div>
  );
};
