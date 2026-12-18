import React from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileDown,
  Maximize,
  Minimize,
  Minimize2,
  Pause,
  Play,
} from 'lucide-react';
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
  getSpreadSteps,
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
  totalCards?: number;
  ownedCards?: number;
  coverImage?: string;
  startOnCover?: boolean;
  filter: BinderFilter;
  cardBorder?: CardBorderTheme;
  getCardBorder?: (slot: BinderSlot | null, card: PokemonCardData | null) => CardBorderTheme;
  onFilterChange: (filter: BinderFilter) => void;
  onPageChange: (page: number) => void;
  onOpenPdfExport?: () => void;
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
    const isPokedex = slotState.card.source === 'pokedex';
    const primary = slotState.card.images.large || slotState.card.images.small;
    const fallbacks = (slotState.card.fallbackImages ?? []).filter(
      (u) => isPokedex || !u.includes('PokeAPI/sprites'),
    );
    const dex = slotState.card.nationalPokedexNumbers?.[0];
    const extraPokedex =
      isPokedex && dex && dex > 0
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
  totalCards = 0,
  ownedCards = 0,
  coverImage,
  startOnCover = false,
  filter,
  cardBorder = 'default',
  getCardBorder,
  onFilterChange,
  onPageChange,
  onOpenPdfExport,
  onClose,
  getSlotState,
  onInspectCard,
}) => {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const touchStartXRef = React.useRef<number | null>(null);
  const [showingCover, setShowingCover] = React.useState(startOnCover);
  const [isAutoPlay, setIsAutoPlay] = React.useState(false);
  const [autoPlaySec, setAutoPlaySec] = React.useState<3 | 5 | 8>(5);
  const [isFullscreen, setIsFullscreen] = React.useState(false);

  const isSpreadCapable = useIsSpreadCapable();
  const spread = getBinderSpread(currentPage, totalPages, isSpreadCapable);
  const prevTargetPage = getPrevSpreadPage(currentPage, isSpreadCapable);
  const nextTargetPage = getNextSpreadPage(currentPage, totalPages, isSpreadCapable);
  const spreadSteps = getSpreadSteps(totalPages, isSpreadCapable);

  const isOnFirstSheet = spread.isSpread ? spread.leftPage === 0 : currentPage === 0;
  const canGoPrev = !showingCover;
  const canGoNext = showingCover
    ? true
    : spread.isSpread
    ? nextTargetPage > spread.leftPage
    : currentPage < totalPages - 1;

  React.useEffect(() => {
    if (isOpen) {
      setShowingCover(startOnCover);
      setIsAutoPlay(false);
    }
  }, [isOpen, startOnCover]);

  React.useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const goPrev = React.useCallback(() => {
    if (showingCover) return;
    if (isOnFirstSheet) {
      setShowingCover(true);
    } else {
      onPageChange(prevTargetPage);
    }
  }, [showingCover, isOnFirstSheet, onPageChange, prevTargetPage]);

  const goNext = React.useCallback(
    (loopBackToCover = false) => {
      if (showingCover) {
        setShowingCover(false);
        onPageChange(0);
        return;
      }
      if (canGoNext) {
        onPageChange(nextTargetPage);
      } else if (loopBackToCover) {
        setShowingCover(true);
      }
    },
    [showingCover, canGoNext, onPageChange, nextTargetPage],
  );

  // Auto-play presentation timer
  React.useEffect(() => {
    if (!isOpen || !isAutoPlay) return;
    const timer = window.setInterval(() => {
      goNext(true);
    }, autoPlaySec * 1000);
    return () => window.clearInterval(timer);
  }, [isOpen, isAutoPlay, autoPlaySec, goNext]);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        const el = containerRef.current ?? document.documentElement;
        await el.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // ignore if fullscreen is blocked by iframe policy
    }
  };

  React.useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsAutoPlay(false);
        onClose();
      } else if (e.key === 'ArrowLeft' && canGoPrev) {
        setIsAutoPlay(false);
        goPrev();
      } else if (e.key === 'ArrowRight') {
        setIsAutoPlay(false);
        goNext(false);
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsAutoPlay((prev) => !prev);
      } else if (e.key === 'Home') {
        setIsAutoPlay(false);
        setShowingCover(true);
      } else if (e.key === 'End') {
        setIsAutoPlay(false);
        setShowingCover(false);
        onPageChange(Math.max(0, totalPages - 1));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, canGoPrev, goPrev, goNext, onClose, onPageChange, totalPages]);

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

  const totalSlides = 1 + spreadSteps.length;
  const currentStepIdx = showingCover
    ? 0
    : Math.max(
        1,
        1 +
          spreadSteps.findIndex((s) =>
            spread.isSpread ? s.targetPage === spread.leftPage : s.targetPage === currentPage,
          ),
      );
  const completionPct = totalCards > 0 ? Math.round((ownedCards / totalCards) * 100) : 0;

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 h-[100dvh] w-screen bg-[#f3f5f9] dark:bg-[#07090E] flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={`Modo Apresentação — ${binderName}`}
      onTouchStart={(e) => {
        touchStartXRef.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchStartXRef.current === null) return;
        const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
        const delta = endX - touchStartXRef.current;
        touchStartXRef.current = null;
        if (delta > 60 && canGoPrev) {
          setIsAutoPlay(false);
          goPrev();
        } else if (delta < -60 && canGoNext) {
          setIsAutoPlay(false);
          goNext(false);
        }
      }}
    >
      {/* Presentation Top Toolbar */}
      <header className="h-12 sm:h-14 px-3 sm:px-5 border-b border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#0E1118]/95 backdrop-blur-sm flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-400/20 text-amber-700 dark:text-amber-300 font-mono text-[10px] font-bold uppercase tracking-wider shrink-0">
            Apresentação
          </span>
          <span className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
            {binderName}
          </span>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400 shrink-0 hidden md:inline">
            · Slide {currentStepIdx + 1}/{totalSlides}
          </span>
        </div>

        {/* Center Slide & Autoplay Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            disabled={!canGoPrev}
            onClick={() => {
              setIsAutoPlay(false);
              goPrev();
            }}
            aria-label="Slide anterior"
            className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-[#151A25] dark:hover:bg-[#1E2534] disabled:opacity-35 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-white/10 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <span className="font-mono text-xs text-slate-800 dark:text-slate-200 tabular-nums px-1.5 whitespace-nowrap">
            {showingCover
              ? 'Capa'
              : spread.compactLabel.replace('Pág. ', '').replace('Págs. ', '')}
          </span>

          <button
            type="button"
            disabled={!canGoNext}
            onClick={() => {
              setIsAutoPlay(false);
              goNext(false);
            }}
            aria-label="Próximo slide"
            className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-[#151A25] dark:hover:bg-[#1E2534] disabled:opacity-35 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-white/10 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {/* Auto-play Slideshow Control */}
          <div className="hidden sm:inline-flex items-center rounded-lg border border-slate-300 dark:border-white/10 bg-slate-100 dark:bg-[#151A25] overflow-hidden">
            <button
              type="button"
              onClick={() => setIsAutoPlay((prev) => !prev)}
              title={isAutoPlay ? 'Pausar apresentação automática' : 'Iniciar apresentação automática'}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                isAutoPlay
                  ? 'bg-amber-400 text-slate-950 font-semibold'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/[0.08]'
              }`}
            >
              {isAutoPlay ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isAutoPlay ? 'Pausar' : 'Auto'}</span>
            </button>
            <select
              aria-label="Intervalo dos slides"
              value={autoPlaySec}
              onChange={(e) => setAutoPlaySec(Number(e.target.value) as 3 | 5 | 8)}
              className="px-1.5 py-1.5 text-[11px] font-mono bg-transparent text-slate-600 dark:text-slate-300 border-l border-slate-300 dark:border-white/10 focus:outline-none cursor-pointer"
            >
              <option value={3}>3s</option>
              <option value={5}>5s</option>
              <option value={8}>8s</option>
            </select>
          </div>
        </div>

        {/* Right Actions: Filter, PDF, Fullscreen, Exit */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="hidden lg:inline-flex items-center p-0.5 bg-slate-100 dark:bg-[#0B0D12] border border-slate-200 dark:border-white/10 rounded-lg">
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

          {onOpenPdfExport && (
            <button
              type="button"
              onClick={() => {
                setIsAutoPlay(false);
                onOpenPdfExport();
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.07] dark:hover:bg-white/[0.14] text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-white/12 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
              title="Exportar pasta para PDF"
            >
              <FileDown className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
              <span className="hidden sm:inline">PDF</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            title={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
            aria-label={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
            className="hidden sm:inline-flex p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.07] dark:hover:bg-white/[0.14] text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-white/12 transition-colors cursor-pointer"
          >
            {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              setIsAutoPlay(false);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            <span>Sair</span>
          </button>
        </div>
      </header>

      {/* Main Presentation Stage */}
      <div className="relative flex-1 min-h-0 flex items-center justify-center p-2 sm:p-5 overflow-hidden">
        {/* Desktop Side Navigation Arrows */}
        <button
          type="button"
          disabled={!canGoPrev}
          onClick={() => {
            setIsAutoPlay(false);
            goPrev();
          }}
          aria-label="Slide anterior"
          className="hidden md:flex absolute left-4 z-20 w-10 h-14 items-center justify-center rounded-xl bg-white/80 hover:bg-white dark:bg-black/45 dark:hover:bg-black/75 disabled:opacity-20 disabled:pointer-events-none text-slate-800 dark:text-white border border-slate-300 dark:border-white/15 backdrop-blur-sm transition-all cursor-pointer shadow-lg"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <button
          type="button"
          disabled={!canGoNext}
          onClick={() => {
            setIsAutoPlay(false);
            goNext(false);
          }}
          aria-label="Próximo slide"
          className="hidden md:flex absolute right-4 z-20 w-10 h-14 items-center justify-center rounded-xl bg-white/80 hover:bg-white dark:bg-black/45 dark:hover:bg-black/75 disabled:opacity-20 disabled:pointer-events-none text-slate-800 dark:text-white border border-slate-300 dark:border-white/15 backdrop-blur-sm transition-all cursor-pointer shadow-lg"
        >
          <ChevronRight className="w-5 h-5" />
        </button>

        {showingCover ? (
          /* Slide 0: Cover Presentation Showcase */
          <div
            onClick={() => {
              setIsAutoPlay(false);
              goNext(false);
            }}
            className="relative aspect-[3/4] rounded-r-2xl rounded-l-lg overflow-hidden border border-slate-300 dark:border-white/15 shadow-[0_28px_72px_rgba(15,23,42,0.28)] dark:shadow-[0_32px_88px_rgba(0,0,0,0.85)] flex cursor-pointer group transition-transform hover:scale-[1.01]"
            style={{
              height: 'min(100%, calc(100dvh - 140px))',
              maxWidth: 'calc(100vw - 32px)',
            }}
          >
            {/* Spine */}
            <div
              aria-hidden="true"
              className="w-7 sm:w-10 shrink-0 bg-gradient-to-r from-slate-800 via-slate-700 to-slate-900 dark:from-[#090B10] dark:via-[#171C28] dark:to-[#0C0F16] border-r border-black/30 dark:border-white/10 flex flex-col justify-between items-center py-10"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
              <span className="w-1 h-28 rounded-full bg-white/10" />
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
            </div>

            {/* Cover Surface */}
            <div className="relative flex-1 bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 dark:from-[#171D2B] dark:via-[#10141E] dark:to-[#080A0F] flex flex-col justify-between p-6">
              {coverImage ? (
                <>
                  <img
                    src={coverImage}
                    alt={`Capa da pasta ${binderName}`}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-black/35 pointer-events-none" />
                </>
              ) : (
                <div className="relative z-10 flex-1 flex flex-col items-center justify-center text-center">
                  <span className="px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/35 font-mono text-[11px] text-amber-300 uppercase tracking-widest mb-4">
                    pokebinder
                  </span>
                  <h2 className="font-display text-2xl sm:text-4xl font-bold text-white tracking-tight">
                    {binderName}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-300 mt-2 font-mono">
                    Grade {cfg.label} · {totalPages} página{totalPages > 1 ? 's' : ''}
                  </p>
                </div>
              )}

              <div className="relative z-10 flex items-center justify-between gap-2">
                <span className="px-2.5 py-1 rounded-md bg-black/55 backdrop-blur-sm border border-white/15 font-mono text-[10px] uppercase tracking-wider text-amber-300">
                  Capa · {completionPct}% completo
                </span>
              </div>

              <div className="relative z-10 flex items-end justify-between gap-3 pt-4">
                <div className="min-w-0">
                  <p className="font-display text-xl sm:text-2xl font-bold text-white drop-shadow truncate">
                    {binderName}
                  </p>
                  <p className="font-mono text-xs text-slate-200/90 mt-0.5 tabular-nums">
                    {ownedCards}/{totalCards} cartas na coleção
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 group-hover:bg-amber-300 text-slate-950 text-xs font-bold shadow-lg whitespace-nowrap shrink-0">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Abrir</span>
                </span>
              </div>
            </div>
          </div>
        ) : (
          /* Slides 1..N: Page / Two-Page Open Spread */
          <div
            className="rounded-2xl bg-gradient-to-br from-slate-200 via-slate-100 to-slate-200/90 dark:from-[#161B26] dark:via-[#121620] dark:to-[#0E1119] border border-slate-300 dark:border-white/12 shadow-[0_20px_50px_rgba(15,23,42,0.12)] dark:shadow-[0_24px_64px_rgba(0,0,0,0.75)] p-2 sm:p-3.5"
            style={{
              width: `min(100%, calc((100dvh - 132px) * ${sheetAspectRatio.toFixed(4)}))`,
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
        )}
      </div>

      {/* Bottom Slide Navigation Strip */}
      <footer className="h-12 px-3 sm:px-5 border-t border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#0E1118]/95 backdrop-blur-sm flex items-center justify-between gap-3 shrink-0 overflow-x-auto">
        <div className="flex items-center gap-1.5 mx-auto">
          <button
            type="button"
            onClick={() => {
              setIsAutoPlay(false);
              setShowingCover(true);
            }}
            className={`h-7 px-2.5 rounded-md font-mono text-[11px] transition-colors whitespace-nowrap cursor-pointer ${
              showingCover
                ? 'bg-amber-400 text-slate-950 font-bold'
                : 'bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Capa
          </button>

          {spreadSteps.map((step) => {
            const active =
              !showingCover &&
              (spread.isSpread
                ? step.targetPage === spread.leftPage
                : step.targetPage === currentPage);
            return (
              <button
                key={step.targetPage}
                type="button"
                onClick={() => {
                  setIsAutoPlay(false);
                  setShowingCover(false);
                  onPageChange(step.targetPage);
                }}
                className={`min-w-[30px] h-7 px-2 rounded-md font-mono text-[11px] tabular-nums transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-amber-400 text-slate-950 font-bold'
                    : 'bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {step.label}
              </button>
            );
          })}
        </div>
      </footer>
    </div>
  );
};
