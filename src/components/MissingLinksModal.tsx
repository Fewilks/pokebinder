import React from 'react';
import { ExternalLink, ShoppingBag, X } from 'lucide-react';
import type { BinderSlot, PokemonCardData } from '../types/binder';
import { getMissingCardMarketplaceLinks } from '../utils/marketplaceLinks';

interface MissingLinksModalProps {
  isOpen: boolean;
  onClose: () => void;
  binderName: string;
  missingSlots: Array<{
    slot: BinderSlot;
    globalIndex: number;
    card: PokemonCardData | null;
  }>;
}

export const MissingLinksModal: React.FC<MissingLinksModalProps> = ({
  isOpen,
  onClose,
  binderName,
  missingSlots,
}) => {
  React.useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 dark:bg-black/80 backdrop-blur-sm p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="missing-links-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88dvh] flex flex-col rounded-2xl bg-white dark:bg-[#121620] border border-slate-200 dark:border-white/12 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 shrink-0">
              <ShoppingBag className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3
                id="missing-links-title"
                className="text-base font-bold text-slate-900 dark:text-white truncate"
              >
                Cartas Faltantes — {binderName}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {missingSlots.length} {missingSlots.length === 1 ? 'carta faltando' : 'cartas faltando'} · Links diretos para LigaPokémon e MYP Cards
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar lista de faltantes"
            className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-2.5">
          {missingSlots.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Nenhuma carta marcada como falta nesta pasta.
            </div>
          ) : (
            missingSlots.map(({ slot, globalIndex, card }) => {
              const links = getMissingCardMarketplaceLinks(card, slot);
              const displayName =
                card?.name ||
                slot.cardName ||
                `${slot.setId?.toUpperCase() ?? ''} #${slot.cardNumber ?? ''}`.trim();
              const subInfo = card
                ? `${card.set.name} · ${card.set.id} #${card.number}`
                : slot.rawLine.replace(/\s*\[(?:FALTA|X)\]\s*$/i, '');

              return (
                <div
                  key={`${slot.uid}-${globalIndex}`}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-300 tabular-nums shrink-0">
                        #{globalIndex + 1}
                      </span>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {displayName}
                      </p>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono truncate mt-1">
                      {subInfo}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={links.ligaPokemonUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      <span>LigaPokémon</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <a
                      href={links.mypCardsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 dark:bg-white/[0.08] dark:hover:bg-white/[0.15] text-slate-900 dark:text-white border border-slate-300 dark:border-white/10 text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      <span>MYP Cards</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
