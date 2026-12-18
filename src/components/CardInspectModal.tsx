import React from 'react';
import {
  ArrowRightLeft,
  CheckCircle2,
  ExternalLink,
  EyeOff,
  Inbox,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { BinderSlot, CardBorderTheme, PokemonCardData } from '../types/binder';
import { getMissingCardMarketplaceLinks } from '../utils/marketplaceLinks';
import { getRarityShineTier } from '../services/rarityUtils';

interface CardInspectModalProps {
  card: PokemonCardData | null;
  slot: BinderSlot | null;
  globalIndex: number | null;
  totalPages?: number;
  cardBorder?: CardBorderTheme;
  cardBorderOverride?: CardBorderTheme | null;
  onChangeCardBorder?: (
    border: CardBorderTheme | null,
    slot: BinderSlot | null,
    card: PokemonCardData,
  ) => void;
  onClose: () => void;
  onToggleMissing: (index: number) => void;
  onMoveToTray?: (index: number) => void;
  onMoveToPage?: (index: number, targetPage: number) => void;
  onClearSlot: (index: number) => void;
  onAddFromPreview?: (card: PokemonCardData, isMissing: boolean) => void;
}

export const CardInspectModal: React.FC<CardInspectModalProps> = ({
  card,
  slot,
  globalIndex,
  totalPages = 1,
  cardBorder = 'default',
  cardBorderOverride = null,
  onChangeCardBorder,
  onClose,
  onToggleMissing,
  onMoveToTray,
  onMoveToPage,
  onClearSlot,
  onAddFromPreview,
}) => {
  const [imgIdx, setImgIdx] = React.useState(0);
  const [targetPage, setTargetPage] = React.useState(0);

  const imageCandidates = React.useMemo(() => {
    if (!card) return [];
    const primary = card.images.large || card.images.small;
    const proxyLarge = primary ? `/api/tcg/image?url=${encodeURIComponent(primary)}` : '';
    const small = card.images.small;
    const fallbacks = card.fallbackImages ?? [];
    const dex = card.nationalPokedexNumbers?.[0];
    const dexUrl =
      dex && dex > 0
        ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${dex}.png`
        : '';
    return Array.from(
      new Set([primary, proxyLarge, small, ...fallbacks, dexUrl].filter(Boolean)),
    );
  }, [card]);

  React.useEffect(() => {
    setImgIdx(0);
  }, [card?.id]);

  React.useEffect(() => {
    if (!card) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [card, onClose]);

  if (!card) return null;

  const isInBinderSlot = Boolean(slot && globalIndex !== null);
  const activeSrc = imageCandidates[imgIdx];
  const marketplaceLinks = getMissingCardMarketplaceLinks(card, slot);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 dark:bg-black/80 backdrop-blur-sm p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="inspect-card-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[92dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#121620] border border-slate-200 dark:border-white/12 shadow-2xl grid grid-cols-1 sm:grid-cols-2"
        onClick={(e) => e.stopPropagation()}
      >
        {/* High-res Card Image */}
        <div className="bg-slate-100 dark:bg-[#0B0D12] p-4 sm:p-6 flex items-center justify-center">
          {activeSrc ? (() => {
            const shineTier = slot?.isMissing ? 'none' : getRarityShineTier(card.rarity);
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
                : '';

            return (
              <div
                className={`w-full max-w-[190px] sm:max-w-[260px] aspect-[2.5/3.5] rounded-xl overflow-hidden shadow-2xl ${borderFrameClass}`}
              >
                <div
                  className={`relative w-full h-full overflow-hidden ${
                    cardBorder !== 'default'
                      ? 'rounded-[7px] ring-1 ring-black/15'
                      : 'rounded-xl'
                  } ${shineClass}`}
                >
                  <img
                    src={activeSrc}
                    alt={card.name}
                    referrerPolicy="no-referrer"
                    onError={() => setImgIdx((i) => i + 1)}
                    className={`w-full h-full ${
                      card.source === 'pokedex' ? 'object-contain' : 'object-cover'
                    } ${
                      cardBorder !== 'default' && card.source !== 'pokedex'
                        ? 'scale-[1.11]'
                        : ''
                    } ${slot?.isMissing ? 'card-missing-bw opacity-75' : ''}`}
                  />
                </div>
              </div>
            );
          })() : (
            <div className="w-full max-w-[190px] sm:max-w-[260px] aspect-[2.5/3.5] rounded-xl bg-slate-200 dark:bg-[#171C28] border border-slate-300 dark:border-white/10 flex items-center justify-center text-xs text-slate-600 dark:text-slate-400">
              {card.name}
            </div>
          )}
        </div>

        {/* Card Metadata & Actions */}
        <div className="p-4 sm:p-6 flex flex-col justify-between gap-4 sm:gap-5">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="inspect-card-title"
                  className="text-xl font-bold text-slate-900 dark:text-white"
                >
                  {card.name}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {card.set.name} · <span className="font-mono">{card.set.id} {card.number}</span>
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar detalhes da carta"
                className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <dl className="mt-5 space-y-2.5 text-xs border-t border-slate-200 dark:border-white/10 pt-4">
              {isInBinderSlot && globalIndex !== null && (
                <div className="flex items-center justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Posição na Pasta</dt>
                  <dd className="font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                    Bolso #{globalIndex + 1}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Numeração</dt>
                <dd className="font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                  {card.number}
                  {card.set.printedTotal ? ` / ${card.set.printedTotal}` : ''}
                </dd>
              </div>
              {card.rarity && (
                <div className="flex items-center justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Raridade</dt>
                  <dd className="text-slate-900 dark:text-slate-100">{card.rarity}</dd>
                </div>
              )}
              {card.artist && (
                <div className="flex items-center justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Ilustrador</dt>
                  <dd className="text-slate-900 dark:text-slate-100">{card.artist}</dd>
                </div>
              )}
              {card.language && (
                <div className="flex items-center justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Idioma</dt>
                  <dd className="font-mono text-slate-900 dark:text-slate-100 uppercase">
                    {card.language}
                  </dd>
                </div>
              )}
              {isInBinderSlot && slot && (
                <div className="flex items-center justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Status</dt>
                  <dd
                    className={`font-semibold ${
                      slot.isMissing
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {slot.isMissing ? 'Faltando na coleção' : 'Na minha pasta'}
                  </dd>
                </div>
              )}
            </dl>

            {/* Individual Card Border Selector */}
            {onChangeCardBorder && (
              <div className="mt-4 pt-3 border-t border-slate-200 dark:border-white/10 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Borda desta carta
                  </span>
                  {cardBorderOverride && (
                    <span className="text-[10px] font-mono text-amber-600 dark:text-amber-400">
                      Individual ativa
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    {
                      id: null as CardBorderTheme | null,
                      label: 'Pasta',
                      title: 'Usar a borda configurada na pasta',
                      dot: null,
                    },
                    {
                      id: 'default' as CardBorderTheme,
                      label: 'Original',
                      title: 'Mostrar borda original da imagem',
                      dot: 'bg-gradient-to-br from-yellow-400 to-slate-400',
                    },
                    {
                      id: 'yellow' as CardBorderTheme,
                      label: 'Amarela',
                      title: 'Borda amarela clássica nesta carta',
                      dot: 'bg-yellow-400',
                    },
                    {
                      id: 'gray' as CardBorderTheme,
                      label: 'Cinza',
                      title: 'Borda cinza/prateada nesta carta',
                      dot: 'bg-slate-400',
                    },
                  ].map((opt) => {
                    const isSelected =
                      opt.id === null
                        ? cardBorderOverride === null
                        : cardBorderOverride === opt.id;
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        title={opt.title}
                        onClick={() => onChangeCardBorder(opt.id, slot, card)}
                        className={`px-2 py-1.5 rounded-lg border text-[11px] font-medium flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-amber-400/20 border-amber-500 dark:border-amber-400 text-slate-900 dark:text-white font-semibold'
                            : 'bg-slate-50 dark:bg-[#0B0D12] border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:border-slate-400 dark:hover:border-white/25'
                        }`}
                      >
                        {opt.dot && <span className={`w-2 h-2 rounded-full shrink-0 ${opt.dot}`} />}
                        <span className="truncate">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Missing Card Marketplace Links (LigaPokémon & MYP Cards) */}
            {isInBinderSlot && slot?.isMissing && (
              <div className="mt-4 pt-3 border-t border-slate-200 dark:border-white/10 space-y-2">
                <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Procurar carta faltando:
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={marketplaceLinks.ligaPokemonUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <span>LigaPokémon</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                  <a
                    href={marketplaceLinks.mypCardsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.08] dark:hover:bg-white/[0.15] text-slate-900 dark:text-white border border-slate-300 dark:border-white/12 text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <span>MYP Cards</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                </div>
              </div>
            )}
          </div>

          {isInBinderSlot && slot && globalIndex !== null ? (
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => onToggleMissing(globalIndex)}
                className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  slot.isMissing
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'bg-slate-100 hover:bg-rose-600 dark:bg-white/[0.08] dark:hover:bg-rose-600 text-slate-900 dark:text-slate-100 hover:text-white border border-slate-200 dark:border-transparent'
                }`}
              >
                {slot.isMissing ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Marcar como Tenho</span>
                  </>
                ) : (
                  <>
                    <EyeOff className="w-4 h-4" />
                    <span>Marcar como Falta</span>
                  </>
                )}
              </button>

              {onMoveToTray && (
                <button
                  type="button"
                  onClick={() => {
                    onMoveToTray(globalIndex);
                    onClose();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-amber-700 dark:text-amber-300 hover:text-slate-950 bg-amber-400/15 hover:bg-amber-400 border border-amber-500/35 dark:border-amber-400/30 transition-colors cursor-pointer"
                >
                  <Inbox className="w-3.5 h-3.5" />
                  <span>Tirar para Bandeja (mudar de página)</span>
                </button>
              )}

              {onMoveToPage && (
                <div className="flex items-center gap-1.5 pt-0.5">
                  <select
                    aria-label="Escolher página de destino"
                    value={targetPage}
                    onChange={(e) => setTargetPage(Number(e.target.value))}
                    className="flex-1 px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-[#0B0D12] border border-slate-300 dark:border-white/12 text-xs text-slate-900 dark:text-slate-100 focus:border-amber-400 focus:outline-none"
                  >
                    {Array.from({ length: totalPages }, (_, idx) => (
                      <option key={idx} value={idx}>
                        Página {idx + 1}
                      </option>
                    ))}
                    <option value={totalPages}>Nova página ({totalPages + 1})</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      onMoveToPage(globalIndex, targetPage);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.08] dark:hover:bg-white/[0.15] text-xs font-medium text-slate-900 dark:text-white border border-slate-300 dark:border-white/10 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
                    <span>Mover</span>
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  onClearSlot(globalIndex);
                  onClose();
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-300 hover:text-rose-700 dark:hover:text-rose-200 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Esvaziar Bolso (VAZIO)</span>
              </button>
            </div>
          ) : (
            onAddFromPreview && (
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onAddFromPreview(card, false);
                    onClose();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Adicionar como Tenho</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onAddFromPreview(card, true);
                    onClose();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-slate-100 hover:bg-rose-600 dark:bg-white/[0.08] dark:hover:bg-rose-600 text-slate-900 dark:text-slate-100 hover:text-white border border-slate-200 dark:border-transparent text-xs font-medium transition-colors cursor-pointer"
                >
                  <EyeOff className="w-4 h-4" />
                  <span>Adicionar como Falta</span>
                </button>
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
};
