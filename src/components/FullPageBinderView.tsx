import React from 'react';
import { ChevronLeft, ChevronRight, Minimize2 } from 'lucide-react';
import type {
  BinderFilter,
  BinderGridSize,
  BinderSlot,
  CardBorderTheme,
  PokemonCardData,
} from '../types/binder';
import { BINDER_GRID_CONFIGS } from '../utils/binderStorage';
import { getRarityShineTier } from '../services/rarityUtils';
import {
  getBinderSpread,
  getNextSpreadPage,
  getPrevSpreadPage,
  useIsSpreadCapable,
} from '../hooks/useSpreadLayout';
import type { SlotRenderState } from './BinderSlotCard';

interface FullPageBinderViewProps {
  isOpen: boolean;
  binderName: string;
  gridSize: BinderGridSize;
  slots: BinderSlot[];
  currentPage: number;
  totalPages: number;
  filter: BinderFilter;
  cardBorder?: CardBorderTheme;
  getCardBorder?: (slot: BinderSlot | null, card: PokemonCardData | null) => CardBorderTheme;
  onFilterChange: (filter: BinderFilter) => void;
  onPageChange: (page: number) => void;
  onClose: () => void;
  getSlotState: (slot: BinderSlot | null) => SlotRenderState;
  onInspectCard: (card: PokemonCardData, slot: BinderSlot, globalIndex: number) => void;
}

interface FullPageCardTileProps {
  slot: BinderSlot | null;
  globalIndex: number;
  slotState: SlotRenderState;
  filter: BinderFilter;
  cardBorder?: CardBorderTheme;
  onInspectCard: (card: PokemonCardData, slot: BinderSlot, globalIndex: number) => void;
}

const FullPageCardTile: React.FC<FullPageCardTileProps> = ({
  slot,
  globalIndex,
  slotState,
  filter,
  cardBorder = 'default',
  onInspectCard,
}) => {
  const [imgIdx, setImgIdx] = React.useState(0);

  const candidates = React.useMemo(() => {
    if (!slotState.card) return [];
    const primary = slotState.card.images.large || slotState.card.images.small;
    const fallbacks = slotState.card.fallbackImages ?? [];
    const dex = slotState.card.nationalPokedexNumbers?.[0];
    const extraPokedex =
      dex && dex > 0
        ? [
            `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${dex}.png`,
          ]
        : [];
    return Array.from(
      new Set([primary, ...fallbacks, slotState.card.images.small, ...extraPokedex].filter(Boolean)),
    );
  }, [slotState.card]);

  React.useEffect(() => {
    setImgIdx(0);
  }, [slotState.card?.id]);

  const isEmpty = !slot || slot.kind === 'empty';
  const isMissing = !isEmpty && slot.isMissing;
  const isDimmed =
    (filter === 'owned' && (isEmpty || isMissing)) ||
    (filter === 'missing' && (isEmpty || !isMissing));

  const activeSrc = candidates[imgIdx];

  if (isEmpty) {
    return (
      <div
        className={`aspect-[2.5/3.5] w-full rounded-md sm:rounded-xl border border-dashed border-slate-300 dark:border-white/12 bg-white/70 dark:bg-white/[0.025] flex items-center justify-center transition-opacity ${
          isDimmed ? 'opacity-25' : ''
        }`}
      >
        <span className="font-mono text-[9px] sm:text-xs text-slate-400 dark:text-slate-600 tabular-nums">
          #{String(globalIndex + 1).padStart(2, '0')}
        </span>
      </div>
    );
  }

  if (slotState.status === 'success' && slotState.card && activeSrc) {
    const shineTier = isMissing ? 'none' : getRarityShineTier(slotState.card.rarity);
    const shineClass =
      shineTier === 'holo'
        ? 'card-shine-holo'
        : shineTier === 'rare'
        ? 'card-shine-rare'
        : '';
    const borderFrameClass =
      cardBorder === 'yellow'
        ? 'p-[4.5%] bg-gradient-to-br from-[#FDE047] via-[#EAB308] to-[#CA8A04] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.35)]'
        : cardBorder === 'gray'
        ? 'p-[4.5%] bg-gradient-to-br from-[#E2E8F0] via-[#94A3B8] to-[#64748B] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.45)]'
        : 'bg-slate-100 dark:bg-[#131823]';

    return (
      <button
        type="button"
        onClick={() => onInspectCard(slotState.card!, slot, globalIndex)}
        className={`group aspect-[2.5/3.5] w-full rounded-md sm:rounded-xl overflow-hidden border border-slate-300 dark:border-white/12 hover:border-amber-500 dark:hover:border-amber-400/60 transition-all cursor-pointer ${borderFrameClass} ${
          isDimmed ? 'opacity-25' : ''
        }`}
        aria-label={slotState.card.name}
      >
        <div
          className={`relative w-full h-full overflow-hidden ${
            cardBorder !== 'default'
              ? 'rounded-[3px] sm:rounded-[7px] ring-1 ring-black/15'
              : ''
          } ${shineClass}`}
        >
          <img
            src={activeSrc}
            alt={slotState.card.name}
            referrerPolicy="no-referrer"
            draggable={false}
            onError={() => setImgIdx((i) => i + 1)}
            className={`w-full h-full ${
              slotState.card.source === 'pokedex' ? 'object-contain p-1.5' : 'object-cover'
            } ${
              cardBorder !== 'default' && slotState.card.source !== 'pokedex'
                ? 'scale-[1.11]'
                : ''
            } ${isMissing ? 'card-missing-bw opacity-75' : ''}`}
          />
        </div>
      </button>
    );
  }

  return (
    <div
      className={`aspect-[2.5/3.5] w-full rounded-md sm:rounded-xl bg-slate-100 dark:bg-[#161B26] border border-slate-300 dark:border-white/10 flex items-center justify-center p-1 text-center ${
        isDimmed ? 'opacity-25' : ''
      }`}
    >
      <span className="font-mono text-[9px] sm:text-[10px] text-slate-600 dark:text-slate-400 truncate max-w-full">
        {slotState.card?.name || slot.cardName || `${slot.setId ?? ''} ${slot.cardNumber ?? ''}`}
      </span>
    </div>
  );
};

export const FullPageBinderView: React.FC<FullPageBinderViewProps> = ({
  isOpen,
  binderName,
  gridSize,
  slots,
  currentPage,
  totalPages,
  filter,
  cardBorder = 'default',
  getCardBorder,
  onFilterChange,
  onPageChange,
  onClose,
  getSlotState,
  onInspectCard,
}) => {
  const touchStartXRef = React.useRef<number | null>(null);
  const isSpreadCapable = useIsSpreadCapable();
  const spread = getBinderSpread(currentPage, totalPages, isSpreadCapable);
  const prevTargetPage = getPrevSpreadPage(currentPage, isSpreadCapable);
  const nextTargetPage = getNextSpreadPage(currentPage, totalPages, isSpreadCapable);

  const canGoPrev = spread.isSpread ? spread.leftPage > 0 : currentPage > 0;
  const canGoNext = spread.isSpread
    ? nextTargetPage > spread.leftPage
    : currentPage < totalPages - 1;

  React.useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && canGoPrev) {
        onPageChange(prevTargetPage);
      } else if (e.key === 'ArrowRight' && canGoNext) {
        onPageChange(nextTargetPage);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, canGoPrev, canGoNext, prevTargetPage, nextTargetPage, onClose, onPageChange]);

  if (!isOpen) return null;

  const cfg = BINDER_GRID_CONFIGS[gridSize];
  const sheetAspectRatio = spread.isSpread
    ? ((cfg.cols * 2 * 2.5) / (cfg.rows * 3.5)) * 1.07
    : (cfg.cols * 2.5) / (cfg.rows * 3.5);

  const buildPockets = (pageIdx: number) => {
    const start = pageIdx * cfg.slotsPerPage;
    return Array.from({ length: cfg.slotsPerPage }, (_, offset) => {
      const globalIndex = start + offset;
      const slot = slots[globalIndex] ?? null;
      return { globalIndex, slot };
    });
  };

  const leftPockets = buildPockets(spread.leftPage);
  const rightPockets =
    spread.isSpread && spread.rightPage !== null ? buildPockets(spread.rightPage) : null;
  const rings = gridSize === '2x2' ? [0, 1] : [0, 1, 2];

  return (
    <div
      className="fixed inset-0 z-50 h-[100dvh] w-screen bg-[#f3f5f9] dark:bg-[#080A0F] flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={`Visualização de página completa — ${binderName}`}
      onTouchStart={(e) => {
        touchStartXRef.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchStartXRef.current === null) return;
        const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
        const delta = endX - touchStartXRef.current;
        touchStartXRef.current = null;
        if (delta > 60 && canGoPrev) {
          onPageChange(prevTargetPage);
        } else if (delta < -60 && canGoNext) {
          onPageChange(nextTargetPage);
        }
      }}
    >
      {/* Compact Full-Page Toolbar */}
      <header className="h-12 sm:h-14 px-3 sm:px-5 border-b border-slate-200 dark:border-white/10 bg-white dark:bg-[#0E1118] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0 flex-1 md:flex-none">
          <span className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
            {binderName}
          </span>
          <span className="text-xs font-mono text-amber-600 dark:text-amber-300 shrink-0 hidden sm:inline">
            · {cfg.label}
          </span>
        </div>

        {/* Page / Spread Flip Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            disabled={!canGoPrev}
            onClick={() => onPageChange(prevTargetPage)}
            aria-label="Página anterior"
            className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-[#151A25] dark:hover:bg-[#1E2534] disabled:opacity-35 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-white/10 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <span className="font-mono text-xs text-slate-800 dark:text-slate-200 tabular-nums px-1.5 whitespace-nowrap">
            {spread.compactLabel.replace('Pág. ', '').replace('Págs. ', '')}
          </span>

          <button
            type="button"
            disabled={!canGoNext}
            onClick={() => onPageChange(nextTargetPage)}
            aria-label="Próxima página"
            className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-[#151A25] dark:hover:bg-[#1E2534] disabled:opacity-35 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-white/10 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Filter (desktop) + Exit Full-Page Button */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden md:inline-flex items-center p-0.5 bg-slate-100 dark:bg-[#0B0D12] border border-slate-200 dark:border-white/10 rounded-lg">
            {(['all', 'owned', 'missing'] as BinderFilter[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => onFilterChange(f)}
                className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                  filter === f
                    ? 'bg-white dark:bg-[#1D2333] text-slate-900 dark:text-white shadow-xs dark:shadow-none'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {f === 'all' ? 'Todas' : f === 'owned' ? 'Tenho' : 'Faltam'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            <span>Sair</span>
          </button>
        </div>
      </header>

      {/* Viewport-Fitted Collector Sheet (Zero Scroll on Mobile & Desktop) */}
      <div className="flex-1 min-h-0 flex items-center justify-center p-2 sm:p-4 overflow-hidden">
        <div
          className="rounded-2xl bg-gradient-to-br from-slate-200 via-slate-100 to-slate-200/90 dark:from-[#161B26] dark:via-[#121620] dark:to-[#0E1119] border border-slate-300 dark:border-white/12 shadow-[0_20px_50px_rgba(15,23,42,0.12)] dark:shadow-[0_24px_64px_rgba(0,0,0,0.75)] p-2 sm:p-3.5"
          style={{
            width: `min(100%, calc((100dvh - 88px) * ${sheetAspectRatio.toFixed(4)}))`,
          }}
        >
          {spread.isSpread ? (
            <div className="flex items-stretch gap-1.5 sm:gap-3">
              {/* Left Page */}
              <div
                className="flex-1 min-w-0 grid gap-1 sm:gap-2"
                style={{
                  gridTemplateColumns: `repeat(${cfg.cols}, minmax(0, 1fr))`,
                }}
              >
                {leftPockets.map(({ globalIndex, slot }) => {
                  const slotState = getSlotState(slot);
                  return (
                    <FullPageCardTile
                      key={slot ? `${slot.uid}-${globalIndex}` : `fp-empty-${globalIndex}`}
                      slot={slot}
                      globalIndex={globalIndex}
                      slotState={slotState}
                      filter={filter}
                      cardBorder={
                        getCardBorder ? getCardBorder(slot, slotState.card) : cardBorder
                      }
                      onInspectCard={onInspectCard}
                    />
                  );
                })}
              </div>

              {/* Center Binder Spine */}
              <div
                aria-hidden="true"
                className="flex flex-col justify-between items-center w-3 sm:w-5 py-4 sm:py-8 shrink-0 border-x border-dashed border-slate-300 dark:border-white/12"
              >
                {rings.map((ring) => (
                  <div
                    key={ring}
                    className="w-2.5 sm:w-3.5 h-4 sm:h-6 rounded-full border-2 border-slate-400/80 dark:border-slate-400/70 bg-gradient-to-b from-slate-300/60 via-white/80 to-slate-400/60 dark:from-slate-300/25 dark:via-slate-100/45 dark:to-slate-600/30"
                  />
                ))}
              </div>

              {/* Right Page */}
              {rightPockets ? (
                <div
                  className="flex-1 min-w-0 grid gap-1 sm:gap-2"
                  style={{
                    gridTemplateColumns: `repeat(${cfg.cols}, minmax(0, 1fr))`,
                  }}
                >
                  {rightPockets.map(({ globalIndex, slot }) => {
                    const slotState = getSlotState(slot);
                    return (
                      <FullPageCardTile
                        key={slot ? `${slot.uid}-${globalIndex}` : `fp-empty-${globalIndex}`}
                        slot={slot}
                        globalIndex={globalIndex}
                        slotState={slotState}
                        filter={filter}
                        cardBorder={
                          getCardBorder ? getCardBorder(slot, slotState.card) : cardBorder
                        }
                        onInspectCard={onInspectCard}
                      />
                    );
                  })}
                </div>
              ) : (
                <div className="flex-1 min-w-0 rounded-xl border border-dashed border-slate-300/80 dark:border-white/10 bg-white/40 dark:bg-white/[0.015] flex items-center justify-center p-2 text-center">
                  <span className="font-mono text-[10px] sm:text-xs text-slate-400 dark:text-slate-500">
                    Página {spread.leftPage + 2} vazia
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div
              className="grid gap-1.5 sm:gap-3"
              style={{
                gridTemplateColumns: `repeat(${cfg.cols}, minmax(0, 1fr))`,
              }}
            >
              {leftPockets.map(({ globalIndex, slot }) => {
                const slotState = getSlotState(slot);
                return (
                  <FullPageCardTile
                    key={slot ? `${slot.uid}-${globalIndex}` : `fp-empty-${globalIndex}`}
                    slot={slot}
                    globalIndex={globalIndex}
                    slotState={slotState}
                    filter={filter}
                    cardBorder={
                      getCardBorder ? getCardBorder(slot, slotState.card) : cardBorder
                    }
                    onInspectCard={onInspectCard}
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
