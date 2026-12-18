import React from 'react';
import {
  CheckCircle2,
  EyeOff,
  Loader2,
  Maximize2,
  RefreshCw,
  X,
  AlertCircle,
  GripVertical,
  Inbox,
} from 'lucide-react';
import type {
  BinderFilter,
  BinderSlot,
  CardBorderTheme,
  CardCondition,
  CardFetchStatus,
  PokemonCardData,
} from '../types/binder';
import { getRarityShineTier } from '../services/rarityUtils';

export interface SlotRenderState {
  status: CardFetchStatus;
  card: PokemonCardData | null;
}

interface BinderSlotCardProps {
  slot: BinderSlot | null;
  globalIndex: number;
  pocketNumberOnPage: number;
  slotsPerPage?: number;
  slotState: SlotRenderState;
  filter: BinderFilter;
  cardBorder?: CardBorderTheme;
  cardCondition?: CardCondition | null;
  isDragging: boolean;
  isDragOver: boolean;
  onDragStart: (globalIndex: number, e: React.DragEvent<HTMLDivElement>) => void;
  onDragOver: (globalIndex: number, e: React.DragEvent<HTMLDivElement>) => void;
  onDragLeave: (globalIndex: number) => void;
  onDrop: (globalIndex: number, e: React.DragEvent<HTMLDivElement>) => void;
  onDragEnd: () => void;
  onToggleMissing: (globalIndex: number) => void;
  onMoveToTray: (globalIndex: number) => void;
  onClearSlot: (globalIndex: number) => void;
  onRetryFetch: (slot: BinderSlot) => void;
  onInspectCard: (card: PokemonCardData, slot: BinderSlot, globalIndex: number) => void;
  onCycleCardBorder?: (slot: BinderSlot, card: PokemonCardData) => void;
}

export const BinderSlotCard: React.FC<BinderSlotCardProps> = ({
  slot,
  globalIndex,
  pocketNumberOnPage,
  slotsPerPage = 9,
  slotState,
  filter,
  cardBorder = 'default',
  cardCondition = null,
  isDragging,
  isDragOver,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  onToggleMissing,
  onMoveToTray,
  onClearSlot,
  onRetryFetch,
  onInspectCard,
  onCycleCardBorder,
}) => {
  const [imageAttemptIdx, setImageAttemptIdx] = React.useState(0);

  const imageCandidates = React.useMemo(() => {
    if (!slotState.card) return [];
    const isPokedex = slotState.card.source === 'pokedex';
    const primary = slotState.card.images.large || slotState.card.images.small;
    const secondary = slotState.card.images.small;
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
    return Array.from(new Set([primary, ...fallbacks, secondary, ...extraPokedex].filter(Boolean)));
  }, [slotState.card]);

  React.useEffect(() => {
    setImageAttemptIdx(0);
  }, [slotState.card?.id, slotState.card?.images.large, slotState.card?.images.small]);

  const currentImageSrc = imageCandidates[imageAttemptIdx];
  const allImagesFailed = Boolean(slotState.card) && imageAttemptIdx >= imageCandidates.length;
  const isPokedexArtwork =
    Boolean(currentImageSrc?.includes('PokeAPI/sprites')) ||
    slotState.card?.source === 'pokedex';

  const isEmpty = !slot || slot.kind === 'empty';
  const isMissing = !isEmpty && slot.isMissing;

  const isDimmedByFilter =
    (filter === 'owned' && (isEmpty || isMissing)) ||
    (filter === 'missing' && (isEmpty || !isMissing));

  const slotLabel =
    slot?.setId && slot?.cardNumber
      ? `${slot.setId} #${slot.cardNumber}`
      : slot?.cardName ?? '';

  return (
    <div
      draggable={!isEmpty}
      onDragStart={(e) => {
        if (!isEmpty) onDragStart(globalIndex, e);
      }}
      onDragOver={(e) => onDragOver(globalIndex, e)}
      onDragLeave={() => onDragLeave(globalIndex)}
      onDrop={(e) => onDrop(globalIndex, e)}
      onDragEnd={onDragEnd}
      aria-label={
        isEmpty
          ? `Bolso vazio ${globalIndex + 1}`
          : `${slotState.card?.name ?? slotLabel}${cardCondition ? ` (${cardCondition})` : ''}${isMissing ? ' (Faltante)' : ''}`
      }
      className={`group relative aspect-[2.5/3.5] w-full rounded-xl transition-all duration-150 select-none ${
        isDragging ? 'opacity-35 scale-[0.96]' : 'opacity-100'
      } ${isDimmedByFilter ? 'opacity-25' : ''} ${
        isDragOver
          ? 'ring-2 ring-amber-400 border-amber-400 bg-amber-400/15 scale-[1.02] z-10'
          : isEmpty
          ? 'border border-dashed border-slate-300 dark:border-white/12 bg-white/60 dark:bg-white/[0.025] hover:border-slate-400 dark:hover:border-white/25 hover:bg-white dark:hover:bg-white/[0.04]'
          : 'border border-slate-300 dark:border-white/12 bg-white dark:bg-[#161B26] hover:border-slate-400 dark:hover:border-white/25 shadow-[0_8px_20px_rgba(15,23,42,0.12)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.45)]'
      }`}
    >

      {/* Empty Pocket */}
      {isEmpty && (
        <div className="relative h-full w-full flex flex-col items-center justify-center p-3 text-center">
          <span className="font-mono text-lg sm:text-xl font-semibold text-slate-400 dark:text-slate-600/80 tabular-nums">
            #{String(globalIndex + 1).padStart(2, '0')}
          </span>
          <span className="mt-1 text-[11px] font-medium text-slate-500 tracking-wide">
            VAZIO
          </span>
          <span className="mt-3 text-[10px] text-slate-400 dark:text-slate-600 font-mono hidden sm:block">
            Bolso {pocketNumberOnPage}/{slotsPerPage}
          </span>
        </div>
      )}

      {/* Loading State */}
      {!isEmpty && slotState.status === 'loading' && (
        <div className="relative h-full w-full rounded-xl overflow-hidden bg-slate-100 dark:bg-[#161B26] flex flex-col items-center justify-center p-3 text-center">
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-slate-300/30 dark:via-white/[0.04] to-transparent animate-pulse" />
          <Loader2 className="w-6 h-6 text-amber-500 dark:text-amber-400 animate-spin mb-2" />
          <span className="font-mono text-xs text-slate-700 dark:text-slate-300 truncate max-w-full px-2">
            {slotLabel}
          </span>
          <span className="text-[11px] text-slate-500 mt-1">Buscando carta…</span>
        </div>
      )}

      {/* Loaded Card — pure artwork at rest, black & white when missing */}
      {!isEmpty &&
        slotState.status === 'success' &&
        slotState.card &&
        currentImageSrc &&
        !allImagesFailed && (() => {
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
            <div
              onClick={() => onInspectCard(slotState.card!, slot, globalIndex)}
              className={`relative h-full w-full rounded-xl overflow-hidden cursor-pointer active:cursor-grabbing ${borderFrameClass}`}
            >
              <div
                className={`relative w-full h-full overflow-hidden ${
                  cardBorder !== 'default'
                    ? 'rounded-[6px] sm:rounded-[7px] ring-1 ring-black/15'
                    : 'rounded-xl'
                } ${shineClass}`}
              >
                {isPokedexArtwork ? (
                  <div className="w-full h-full flex flex-col justify-between p-3 bg-gradient-to-b from-slate-100 via-slate-50 to-slate-200 dark:from-[#1D2436] dark:via-[#141926] dark:to-[#0D1018]">
                    <div className="flex items-center justify-between text-[10px] font-mono text-slate-600 dark:text-slate-400">
                      <span className="truncate">{slotState.card.name}</span>
                      <span className="tabular-nums">#{slotState.card.number}</span>
                    </div>
                    <img
                      src={currentImageSrc}
                      alt={slotState.card.name}
                      referrerPolicy="no-referrer"
                      draggable={false}
                      onError={() => setImageAttemptIdx((idx) => idx + 1)}
                      className={`w-full flex-1 object-contain my-1 transition-all duration-200 ${
                        isMissing ? 'card-missing-bw opacity-75' : 'group-hover:scale-105'
                      }`}
                    />
                    <div className="text-[10px] font-mono text-amber-700 dark:text-amber-300/80 text-center truncate">
                      {slotState.card.set.name}
                    </div>
                  </div>
                ) : (
                  <img
                    src={currentImageSrc}
                    alt={`${slotState.card.name} (${slotState.card.set.name} #${slotState.card.number})`}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    draggable={false}
                    onError={() => setImageAttemptIdx((idx) => idx + 1)}
                    className={`w-full h-full object-cover transition-all duration-200 ${
                      cardBorder !== 'default'
                        ? isMissing
                          ? 'card-missing-bw opacity-75 scale-[1.11]'
                          : 'scale-[1.11] group-hover:scale-[1.13]'
                        : isMissing
                        ? 'card-missing-bw opacity-75'
                        : 'group-hover:scale-[1.02]'
                    }`}
                  />
                )}
              </div>

            {/* Top-Left Drag Handle Hint + Condition (hover only) */}
            <div className="pointer-events-none absolute top-2 left-2 z-20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
              <div className="bg-black/75 backdrop-blur-sm rounded p-1 border border-white/15">
                <GripVertical className="w-3.5 h-3.5 text-slate-200" />
              </div>
              {cardCondition && (
                <span className="px-1.5 py-0.5 rounded bg-black/80 backdrop-blur-sm border border-white/15 font-mono text-[10px] font-bold text-amber-300">
                  {cardCondition === 'SP' ? 'SP/LP' : cardCondition === 'DM' ? 'DM/D' : cardCondition}
                </span>
              )}
            </div>

            {/* Top-Right Quick Actions (hover/focus only) */}
            <div className="absolute top-2 right-2 z-30 flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
              {onCycleCardBorder && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCycleCardBorder(slot, slotState.card!);
                  }}
                  title={`Borda desta carta: ${
                    cardBorder === 'yellow'
                      ? 'Amarela'
                      : cardBorder === 'gray'
                      ? 'Cinza'
                      : 'Original'
                  } (clique para alternar)`}
                  aria-label={`Alternar borda de ${slotState.card.name}`}
                  className="p-1.5 rounded-md bg-black/80 hover:bg-black text-slate-200 border border-white/15 transition-colors cursor-pointer flex items-center justify-center"
                >
                  <span
                    className={`w-3.5 h-3.5 rounded-full border border-white/40 ${
                      cardBorder === 'yellow'
                        ? 'bg-yellow-400'
                        : cardBorder === 'gray'
                        ? 'bg-slate-400'
                        : 'bg-gradient-to-br from-yellow-400 to-slate-400'
                    }`}
                  />
                </button>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onMoveToTray(globalIndex);
                }}
                title="Tirar para bandeja (mover para outra página sem apagar)"
                aria-label={`Tirar ${slotState.card.name} para bandeja`}
                className="p-1.5 rounded-md bg-black/80 hover:bg-amber-400 text-slate-200 hover:text-slate-950 border border-white/15 transition-colors cursor-pointer"
              >
                <Inbox className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onInspectCard(slotState.card!, slot, globalIndex);
                }}
                title="Ampliar carta ou mover de página"
                aria-label={`Ampliar ${slotState.card.name}`}
                className="p-1.5 rounded-md bg-black/80 hover:bg-black text-slate-200 hover:text-amber-300 border border-white/15 transition-colors cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClearSlot(globalIndex);
                }}
                title="Esvaziar bolso (VAZIO)"
                aria-label={`Remover ${slotState.card.name} do bolso`}
                className="p-1.5 rounded-md bg-black/80 hover:bg-rose-950 text-slate-200 hover:text-rose-300 border border-white/15 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Bottom Quick Toggle: Tenho / Falta (hover/focus only) */}
            <div className="absolute inset-x-2 bottom-2 z-30 flex items-center justify-between gap-1.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleMissing(globalIndex);
                }}
                className={`w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold border shadow-lg transition-colors whitespace-nowrap cursor-pointer ${
                  isMissing
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-400/50'
                    : 'bg-[#0E121B]/90 hover:bg-rose-600 text-slate-100 hover:text-white border-white/20 hover:border-rose-400/50'
                }`}
              >
                {isMissing ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Marcar Tenho</span>
                  </>
                ) : (
                  <>
                    <EyeOff className="w-3.5 h-3.5 shrink-0" />
                    <span>Marcar Falta</span>
                  </>
                )}
              </button>
            </div>
            </div>
          );
        })()}

      {/* Not Found / Error / All Image Sources Failed Fallback */}
      {!isEmpty &&
        (slotState.status === 'not_found' ||
          slotState.status === 'error' ||
          allImagesFailed) && (
          <div className="relative h-full w-full rounded-xl overflow-hidden bg-gradient-to-b from-slate-100 to-slate-200 dark:from-[#1A2030] dark:to-[#111520] p-3 flex flex-col items-center justify-between text-center cursor-grab active:cursor-grabbing">
            <div className="w-full flex items-center justify-between z-30">
              <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                #{String(globalIndex + 1).padStart(2, '0')}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClearSlot(globalIndex);
                }}
                title="Esvaziar bolso"
                className="p-1 rounded bg-slate-200 dark:bg-white/[0.06] hover:bg-rose-500/20 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-300 transition-colors cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>

            <div className="flex flex-col items-center px-1">
              <div className="w-10 h-10 rounded-full bg-white dark:bg-white/[0.05] border border-slate-300 dark:border-white/10 flex items-center justify-center mb-2">
                <AlertCircle className="w-5 h-5 text-amber-500 dark:text-amber-400" />
              </div>
              <p className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 break-all">
                {slotState.card?.name || slotLabel}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">
                {slotState.status === 'error'
                  ? 'Erro ao consultar cache'
                  : allImagesFailed
                  ? 'Imagem indisponível'
                  : 'Carta não encontrada'}
              </p>
              {isMissing && (
                <span className="mt-1.5 px-2 py-0.5 rounded bg-rose-600/85 text-[10px] font-bold text-white">
                  FALTA
                </span>
              )}
            </div>

            <div className="w-full flex flex-col gap-1 z-30">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setImageAttemptIdx(0);
                  onRetryFetch(slot);
                }}
                className="w-full inline-flex items-center justify-center gap-1 px-2 py-1 rounded bg-white hover:bg-slate-50 dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-[11px] font-medium text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-white/10 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Tentar novamente</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleMissing(globalIndex);
                }}
                className="w-full inline-flex items-center justify-center gap-1 px-2 py-1 rounded bg-slate-200/70 hover:bg-slate-300/70 dark:bg-white/[0.04] dark:hover:bg-white/[0.1] text-[11px] font-medium text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-white/10 transition-colors cursor-pointer"
              >
                <span>{isMissing ? 'Marcar Tenho' : 'Marcar Falta'}</span>
              </button>
            </div>
          </div>
        )}
    </div>
  );
};
