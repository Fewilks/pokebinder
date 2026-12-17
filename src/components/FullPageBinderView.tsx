import React from 'react';
import { ChevronLeft, ChevronRight, Minimize2 } from 'lucide-react';
import type {
  BinderFilter,
  BinderGridSize,
  BinderSlot,
  PokemonCardData,
} from '../types/binder';
import { BINDER_GRID_CONFIGS } from '../utils/binderStorage';
import type { SlotRenderState } from './BinderSlotCard';

interface FullPageBinderViewProps {
  isOpen: boolean;
  binderName: string;
  gridSize: BinderGridSize;
  slots: BinderSlot[];
  currentPage: number;
  totalPages: number;
  filter: BinderFilter;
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
  onInspectCard: (card: PokemonCardData, slot: BinderSlot, globalIndex: number) => void;
}

const FullPageCardTile: React.FC<FullPageCardTileProps> = ({
  slot,
  globalIndex,
  slotState,
  filter,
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
        className={`aspect-[2.5/3.5] w-full rounded-lg sm:rounded-xl border border-dashed border-white/12 bg-white/[0.025] flex items-center justify-center transition-opacity ${
          isDimmed ? 'opacity-25' : ''
        }`}
      >
        <span className="font-mono text-[10px] sm:text-xs text-slate-600 tabular-nums">
          #{String(globalIndex + 1).padStart(2, '0')}
        </span>
      </div>
    );
  }

  if (slotState.status === 'success' && slotState.card && activeSrc) {
    return (
      <button
        type="button"
        onClick={() => onInspectCard(slotState.card!, slot, globalIndex)}
        className={`aspect-[2.5/3.5] w-full rounded-lg sm:rounded-xl overflow-hidden bg-[#131823] border border-white/12 hover:border-amber-400/60 transition-all cursor-pointer ${
          isDimmed ? 'opacity-25' : ''
        }`}
        aria-label={slotState.card.name}
      >
        <img
          src={activeSrc}
          alt={slotState.card.name}
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() => setImgIdx((i) => i + 1)}
          className={`w-full h-full ${
            slotState.card.source === 'pokedex' ? 'object-contain p-1.5' : 'object-cover'
          } ${isMissing ? 'card-missing-bw opacity-75' : ''}`}
        />
      </button>
    );
  }

  return (
    <div
      className={`aspect-[2.5/3.5] w-full rounded-lg sm:rounded-xl bg-[#161B26] border border-white/10 flex items-center justify-center p-1 text-center ${
        isDimmed ? 'opacity-25' : ''
      }`}
    >
      <span className="font-mono text-[10px] text-slate-400 truncate max-w-full">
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
  onFilterChange,
  onPageChange,
  onClose,
  getSlotState,
  onInspectCard,
}) => {
  const touchStartXRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && currentPage > 0) {
        onPageChange(currentPage - 1);
      } else if (e.key === 'ArrowRight' && currentPage < totalPages - 1) {
        onPageChange(currentPage + 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, currentPage, totalPages, onClose, onPageChange]);

  if (!isOpen) return null;

  const cfg = BINDER_GRID_CONFIGS[gridSize];
  const pageStart = currentPage * cfg.slotsPerPage;
  const sheetAspectRatio = (cfg.cols * 2.5) / (cfg.rows * 3.5);

  const pockets = Array.from({ length: cfg.slotsPerPage }, (_, offset) => {
    const globalIndex = pageStart + offset;
    const slot = slots[globalIndex] ?? null;
    return { globalIndex, slot };
  });

  return (
    <div
      className="fixed inset-0 z-50 h-[100dvh] w-screen bg-[#080A0F] flex flex-col overflow-hidden"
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
        if (delta > 60 && currentPage > 0) {
          onPageChange(currentPage - 1);
        } else if (delta < -60 && currentPage < totalPages - 1) {
          onPageChange(currentPage + 1);
        }
      }}
    >
      {/* Compact Full-Page Toolbar */}
      <header className="h-12 sm:h-14 px-3 sm:px-5 border-b border-white/10 bg-[#0E1118] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0 flex-1 md:flex-none">
          <span className="font-display text-sm sm:text-base font-bold text-white truncate">
            {binderName}
          </span>
          <span className="text-xs font-mono text-amber-300 shrink-0 hidden sm:inline">
            · {cfg.label}
          </span>
        </div>

        {/* Page Flip Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            disabled={currentPage <= 0}
            onClick={() => onPageChange(currentPage - 1)}
            aria-label="Página anterior"
            className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg bg-[#151A25] hover:bg-[#1E2534] disabled:opacity-35 text-slate-200 border border-white/10 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <span className="font-mono text-xs text-slate-200 tabular-nums px-1.5 whitespace-nowrap">
            {currentPage + 1} / {totalPages}
          </span>

          <button
            type="button"
            disabled={currentPage >= totalPages - 1}
            onClick={() => onPageChange(currentPage + 1)}
            aria-label="Próxima página"
            className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg bg-[#151A25] hover:bg-[#1E2534] disabled:opacity-35 text-slate-200 border border-white/10 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Filter (desktop) + Exit Full-Page Button */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden md:inline-flex items-center p-0.5 bg-[#0B0D12] border border-white/10 rounded-lg">
            {(['all', 'owned', 'missing'] as BinderFilter[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => onFilterChange(f)}
                className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                  filter === f
                    ? 'bg-[#1D2333] text-white'
                    : 'text-slate-400 hover:text-slate-200'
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
      <div className="flex-1 min-h-0 flex items-center justify-center p-2.5 sm:p-5 overflow-hidden">
        <div
          className="rounded-2xl bg-gradient-to-br from-[#161B26] via-[#121620] to-[#0E1119] border border-white/12 shadow-[0_24px_64px_rgba(0,0,0,0.75)] p-2 sm:p-4"
          style={{
            width: `min(100%, calc((100dvh - 96px) * ${sheetAspectRatio.toFixed(4)}))`,
          }}
        >
          <div
            className="grid gap-1.5 sm:gap-3"
            style={{
              gridTemplateColumns: `repeat(${cfg.cols}, minmax(0, 1fr))`,
            }}
          >
            {pockets.map(({ globalIndex, slot }) => (
              <FullPageCardTile
                key={slot ? `${slot.uid}-${globalIndex}` : `fp-empty-${globalIndex}`}
                slot={slot}
                globalIndex={globalIndex}
                slotState={getSlotState(slot)}
                filter={filter}
                onInspectCard={onInspectCard}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
