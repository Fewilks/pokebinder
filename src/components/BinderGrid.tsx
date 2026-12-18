import React from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileDown,
  Presentation,
  Plus,
} from 'lucide-react';
import type {
  BinderFilter,
  BinderGridSize,
  BinderSlot,
  CardBorderTheme,
  CardCondition,
  PokemonCardData,
} from '../types/binder';
import { BINDER_GRID_CONFIGS } from '../utils/binderStorage';
import {
  getBinderSpread,
  getNextSpreadPage,
  getPrevSpreadPage,
  getSpreadSteps,
  useIsSpreadCapable,
} from '../hooks/useSpreadLayout';
import { BinderSlotCard, type SlotRenderState } from './BinderSlotCard';
import { BinderCoverView } from './BinderCoverView';

interface BinderGridProps {
  binderName: string;
  totalCards: number;
  ownedCards: number;
  slots: BinderSlot[];
  gridSize: BinderGridSize;
  cardBorder?: CardBorderTheme;
  getCardBorder?: (slot: BinderSlot | null, card: PokemonCardData | null) => CardBorderTheme;
  getCardCondition?: (slot: BinderSlot | null, card: PokemonCardData | null) => CardCondition | null;
  onCycleCardBorder?: (slot: BinderSlot, card: PokemonCardData) => void;
  coverImage?: string;
  isCoverOpen: boolean;
  onToggleCover: (open: boolean) => void;
  onUpdateCover: (dataUrl: string | undefined) => void;
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onAddPage: () => void;
  onOpenFullPage?: () => void;
  onOpenPdfExport?: () => void;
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

const SINGLE_LAYOUT_STYLES: Record<
  BinderGridSize,
  { containerMaxW: string; spreadMaxW: string; gridColsClass: string; spreadColsClass: string }
> = {
  '2x2': {
    containerMaxW: 'max-w-[560px]',
    spreadMaxW: 'max-w-[920px]',
    gridColsClass: 'grid-cols-2',
    spreadColsClass: 'grid-cols-2',
  },
  '3x3': {
    containerMaxW: 'max-w-[780px]',
    spreadMaxW: 'max-w-[1140px]',
    gridColsClass: 'grid-cols-3',
    spreadColsClass: 'grid-cols-3',
  },
  '4x3': {
    containerMaxW: 'max-w-[920px]',
    spreadMaxW: 'max-w-[1220px]',
    gridColsClass: 'grid-cols-2 sm:grid-cols-4',
    spreadColsClass: 'grid-cols-4',
  },
  '4x4': {
    containerMaxW: 'max-w-[920px]',
    spreadMaxW: 'max-w-[1220px]',
    gridColsClass: 'grid-cols-2 sm:grid-cols-4',
    spreadColsClass: 'grid-cols-4',
  },
};

export const BinderGrid: React.FC<BinderGridProps> = ({
  binderName,
  totalCards,
  ownedCards,
  slots,
  gridSize,
  cardBorder = 'default',
  getCardBorder,
  getCardCondition,
  onCycleCardBorder,
  coverImage,
  isCoverOpen,
  onToggleCover,
  onUpdateCover,
  currentPage,
  totalPages,
  onPageChange,
  onAddPage,
  onOpenFullPage,
  onOpenPdfExport,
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

  const isSpreadCapable = useIsSpreadCapable();
  const spread = getBinderSpread(currentPage, totalPages, isSpreadCapable);
  const prevTargetPage = getPrevSpreadPage(currentPage, isSpreadCapable);
  const nextTargetPage = getNextSpreadPage(currentPage, totalPages, isSpreadCapable);
  const spreadSteps = getSpreadSteps(totalPages, isSpreadCapable);

  const isOnFirstSheet = spread.isSpread ? spread.leftPage === 0 : currentPage === 0;
  const canGoPrev = !isCoverOpen;
  const canGoNext = isCoverOpen
    ? true
    : spread.isSpread
    ? nextTargetPage > spread.leftPage
    : currentPage < totalPages - 1;

  const gridConfig = BINDER_GRID_CONFIGS[gridSize];
  const slotsPerPage = gridConfig.slotsPerPage;
  const layoutStyle = SINGLE_LAYOUT_STYLES[gridSize];
  const activeMaxWidth =
    !isCoverOpen && spread.isSpread ? layoutStyle.spreadMaxW : layoutStyle.containerMaxW;
  const rings = gridSize === '2x2' ? [0, 1] : [0, 1, 2];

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

  const buildPocketsForPage = (pageIdx: number) => {
    const pageStart = pageIdx * slotsPerPage;
    return Array.from({ length: slotsPerPage }, (_, offset) => {
      const globalIndex = pageStart + offset;
      const slot = slots[globalIndex] ?? null;
      return { offset, globalIndex, slot };
    });
  };

  const leftPockets = buildPocketsForPage(spread.leftPage);
  const rightPockets =
    spread.isSpread && spread.rightPage !== null
      ? buildPocketsForPage(spread.rightPage)
      : null;

  const renderPageGrid = (
    pockets: ReturnType<typeof buildPocketsForPage>,
    gridColsClass: string,
    compactGap: boolean,
  ) => (
    <div
      className={`grid ${gridColsClass} ${
        compactGap ? 'gap-2 sm:gap-2.5 md:gap-3' : 'gap-2.5 sm:gap-4 md:gap-5'
      }`}
    >
      {pockets.map(({ offset, globalIndex, slot }) => {
        const slotState = getSlotState(slot);
        const resolvedBorder = getCardBorder
          ? getCardBorder(slot, slotState.card)
          : cardBorder;
        const resolvedCondition = getCardCondition
          ? getCardCondition(slot, slotState.card)
          : null;
        return (
          <BinderSlotCard
            key={slot ? `${slot.uid}-${globalIndex}` : `empty-pocket-${globalIndex}`}
            slot={slot}
            globalIndex={globalIndex}
            pocketNumberOnPage={offset + 1}
            slotsPerPage={slotsPerPage}
            slotState={slotState}
            filter={filter}
            cardBorder={resolvedBorder}
            cardCondition={resolvedCondition}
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
            onCycleCardBorder={onCycleCardBorder}
          />
        );
      })}
    </div>
  );

  return (
    <div className="flex flex-col items-center w-full">
      {/* Pagination & Sheet Controls */}
      <div
        className={`w-full ${activeMaxWidth} flex flex-wrap items-center justify-between gap-2 sm:gap-3 mb-4 transition-[max-width] duration-200`}
      >
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            disabled={!canGoPrev}
            onClick={() => {
              if (isOnFirstSheet) {
                onToggleCover(true);
              } else {
                onPageChange(prevTargetPage);
              }
            }}
            onDragOver={(e) => {
              if (canGoPrev && !isOnFirstSheet) handleNavDragOver(prevTargetPage, e);
            }}
            onDragLeave={clearPageTurnTimer}
            className="inline-flex items-center gap-1 px-2.5 sm:px-3.5 py-2 text-xs font-medium rounded-lg bg-white hover:bg-slate-100 dark:bg-[#151A25] dark:hover:bg-[#1C2231] disabled:opacity-40 disabled:pointer-events-none text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs dark:shadow-none"
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="hidden sm:inline">
              {isOnFirstSheet && !isCoverOpen ? 'Capa' : 'Página Anterior'}
            </span>
            <span className="sm:hidden">{isOnFirstSheet && !isCoverOpen ? 'Capa' : 'Anterior'}</span>
          </button>

          <button
            type="button"
            disabled={!canGoNext}
            onClick={() => {
              if (isCoverOpen) {
                onToggleCover(false);
                onPageChange(0);
              } else {
                onPageChange(nextTargetPage);
              }
            }}
            onDragOver={(e) => {
              if (canGoNext && !isCoverOpen) handleNavDragOver(nextTargetPage, e);
            }}
            onDragLeave={clearPageTurnTimer}
            className="inline-flex items-center gap-1 px-2.5 sm:px-3.5 py-2 text-xs font-medium rounded-lg bg-white hover:bg-slate-100 dark:bg-[#151A25] dark:hover:bg-[#1C2231] disabled:opacity-40 disabled:pointer-events-none text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs dark:shadow-none"
          >
            <span className="hidden sm:inline">
              {isCoverOpen ? 'Abrir Página 1' : 'Próxima Página'}
            </span>
            <span className="sm:hidden">{isCoverOpen ? 'Abrir' : 'Próxima'}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          <span className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 font-mono tabular-nums whitespace-nowrap">
            {isCoverOpen ? (
              <span>Capa da Pasta</span>
            ) : (
              <>
                <span className="hidden sm:inline">{spread.label}</span>
                <span className="sm:hidden">{spread.compactLabel}</span>
              </>
            )}
          </span>

          <button
            type="button"
            onClick={() => onToggleCover(!isCoverOpen)}
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs dark:shadow-none ${
              isCoverOpen
                ? 'bg-amber-400 text-slate-950 border-amber-400 font-semibold'
                : 'bg-white hover:bg-slate-100 dark:bg-white/[0.04] dark:hover:bg-white/[0.09] text-slate-700 dark:text-slate-200 border-slate-300 dark:border-white/10'
            }`}
            title="Visualizar ou personalizar a capa da pasta"
          >
            <BookOpen className={`w-3.5 h-3.5 ${isCoverOpen ? 'text-slate-950' : 'text-amber-500 dark:text-amber-400'}`} />
            <span>Capa</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onToggleCover(false);
              onAddPage();
            }}
            className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-2 text-xs font-medium rounded-lg bg-white hover:bg-slate-100 dark:bg-white/[0.04] dark:hover:bg-white/[0.09] text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs dark:shadow-none"
          >
            <Plus className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
            <span className="hidden sm:inline">Nova Página</span>
            <span className="sm:hidden">Página</span>
          </button>

          {onOpenPdfExport && (
            <button
              type="button"
              onClick={onOpenPdfExport}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs font-medium rounded-lg bg-white hover:bg-slate-100 dark:bg-white/[0.04] dark:hover:bg-white/[0.09] text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs dark:shadow-none"
              title="Exportar a pasta para arquivo PDF"
            >
              <FileDown className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
              <span className="hidden sm:inline">Exportar PDF</span>
              <span className="sm:hidden">PDF</span>
            </button>
          )}

          {onOpenFullPage && (
            <button
              type="button"
              onClick={onOpenFullPage}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-amber-400/20 hover:bg-amber-400 text-amber-800 dark:text-amber-300 hover:text-slate-950 border border-amber-500/40 dark:border-amber-400/35 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Abrir modo apresentação em slides da pasta"
            >
              <Presentation className="w-3.5 h-3.5" />
              <span>Apresentação</span>
            </button>
          )}
        </div>
      </div>

      {/* Physical Binder Cover OR Folio (Single Page 1 / Portrait Phone OR Open Two-Page Spread) */}
      {isCoverOpen ? (
        <BinderCoverView
          binderName={binderName}
          totalCards={totalCards}
          ownedCards={ownedCards}
          coverImage={coverImage}
          onUpdateCover={onUpdateCover}
          onOpenBinder={() => onToggleCover(false)}
        />
      ) : spread.isSpread ? (
        <div
          className={`relative w-full ${activeMaxWidth} rounded-2xl bg-gradient-to-br from-slate-200 via-slate-100 to-slate-200/90 dark:from-[#161B26] dark:via-[#121620] dark:to-[#0E1119] border border-slate-300 dark:border-white/12 ring-1 ring-inset ring-black/[0.03] dark:ring-white/[0.04] shadow-[0_20px_50px_rgba(15,23,42,0.12)] dark:shadow-[0_24px_64px_rgba(0,0,0,0.65)] p-2.5 sm:p-4 md:p-5 flex items-stretch gap-2 sm:gap-3.5 transition-[max-width] duration-200`}
        >
          {/* Left Page */}
          <div className="flex-1 min-w-0 flex flex-col">
            <div className="flex items-center justify-between mb-2 px-0.5">
              <span className="font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Página {spread.leftPage + 1}
              </span>
            </div>
            {renderPageGrid(leftPockets, layoutStyle.spreadColsClass, true)}
          </div>

          {/* Central Open Binder Spine & Metallic Rings */}
          <div
            aria-hidden="true"
            className="flex flex-col justify-between items-center w-6 sm:w-8 py-8 sm:py-12 shrink-0 border-x border-dashed border-slate-300 dark:border-white/12 bg-black/[0.025] dark:bg-black/25 rounded-lg"
          >
            {rings.map((ring) => (
              <div key={ring} className="flex items-center gap-0.5">
                <div className="w-1.5 h-1.5 rounded-full bg-slate-400/80 dark:bg-slate-700/90" />
                <div className="w-3.5 sm:w-4 h-6 sm:h-7 rounded-full border-2 border-slate-400/85 dark:border-slate-400/75 bg-gradient-to-b from-slate-300/70 via-white/85 to-slate-400/70 dark:from-slate-300/25 dark:via-slate-100/45 dark:to-slate-600/35 shadow-inner" />
                <div className="w-1.5 h-1.5 rounded-full bg-slate-400/80 dark:bg-slate-700/90" />
              </div>
            ))}
          </div>

          {/* Right Page */}
          <div className="flex-1 min-w-0 flex flex-col">
            <div className="flex items-center justify-between mb-2 px-0.5">
              <span className="font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Página {(spread.rightPage ?? spread.leftPage + 1) + 1}
              </span>
            </div>
            {rightPockets ? (
              renderPageGrid(rightPockets, layoutStyle.spreadColsClass, true)
            ) : (
              <div className="flex-1 min-h-[220px] rounded-xl border-2 border-dashed border-slate-300/80 dark:border-white/10 bg-white/40 dark:bg-white/[0.015] flex flex-col items-center justify-center p-4 text-center gap-2.5">
                <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                  Página {spread.leftPage + 2} ainda não adicionada
                </span>
                <button
                  type="button"
                  onClick={onAddPage}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Adicionar Página {spread.leftPage + 2}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div
          className={`relative w-full ${activeMaxWidth} rounded-2xl bg-gradient-to-br from-slate-200 via-slate-100 to-slate-200/90 dark:from-[#161B26] dark:via-[#121620] dark:to-[#0E1119] border border-slate-300 dark:border-white/12 ring-1 ring-inset ring-black/[0.03] dark:ring-white/[0.04] shadow-[0_20px_50px_rgba(15,23,42,0.12)] dark:shadow-[0_24px_64px_rgba(0,0,0,0.65)] p-3 sm:p-5 md:p-6 flex items-stretch gap-3 sm:gap-5 transition-[max-width] duration-200`}
        >
          {/* Realistic Collector Binder Spine & Rings (left side for Page 1) */}
          <div
            aria-hidden="true"
            className="hidden sm:flex flex-col justify-between items-center w-6 py-8 shrink-0 border-r border-dashed border-slate-300 dark:border-white/10 pr-3"
          >
            {rings.map((ring) => (
              <div key={ring} className="flex flex-col items-center gap-1">
                <div className="w-4 h-7 rounded-full border-2 border-slate-400/80 dark:border-slate-400/70 bg-gradient-to-r from-slate-300/60 via-white/80 to-slate-400/60 dark:from-slate-300/25 dark:via-slate-100/45 dark:to-slate-600/30 shadow-inner" />
                <div className="w-2 h-2 rounded-full bg-slate-400/80 dark:bg-slate-700/80 border border-slate-500/30 dark:border-white/10" />
              </div>
            ))}
          </div>

          {/* Single Dynamic Pocket Sheet */}
          <div className="flex-1 min-w-0">
            {renderPageGrid(leftPockets, layoutStyle.gridColsClass, false)}
          </div>
        </div>
      )}

      {/* Quick Page / Spread Selector Strip */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
        <button
          type="button"
          onClick={() => onToggleCover(true)}
          className={`min-w-[46px] h-8 px-2.5 rounded-md text-xs font-mono transition-colors cursor-pointer ${
            isCoverOpen
              ? 'bg-amber-400 text-slate-950 font-semibold shadow-xs'
              : 'bg-white dark:bg-[#151A25] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-300 dark:border-white/10'
          }`}
        >
          Capa
        </button>

        {spreadSteps.map((step) => {
          const isActive =
            !isCoverOpen &&
            (spread.isSpread
              ? step.targetPage === spread.leftPage
              : step.targetPage === currentPage);
          return (
            <button
              key={step.targetPage}
              type="button"
              onClick={() => {
                onToggleCover(false);
                onPageChange(step.targetPage);
              }}
              className={`min-w-[36px] h-8 px-2.5 rounded-md text-xs font-mono tabular-nums transition-colors cursor-pointer ${
                isActive
                  ? 'bg-amber-400 text-slate-950 font-semibold shadow-xs'
                  : 'bg-white dark:bg-[#151A25] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-300 dark:border-white/10'
              }`}
            >
              {step.label}
            </button>
          );
        })}
      </div>

      <p className="mt-3 text-xs text-slate-500 text-center">
        {isCoverOpen
          ? 'Arraste uma foto sobre a pasta para personalizar a capa na proporção ideal 3:4.'
          : 'Arraste e solte qualquer carta sobre outro bolso para reorganizar a pasta e atualizar sua lista automaticamente.'}
      </p>
    </div>
  );
};
