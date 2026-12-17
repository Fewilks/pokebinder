import React from 'react';
import { ArrowDownToLine, EyeOff, CheckCircle2, Inbox, X } from 'lucide-react';
import type { TrayCardItem } from '../types/binder';

interface CardTrayBarProps {
  items: TrayCardItem[];
  currentPageNumber: number;
  onPlaceOnCurrentPage: (uid: string) => void;
  onToggleTrayItemMissing: (uid: string) => void;
  onRemoveTrayItem: (uid: string) => void;
  onClearTray: () => void;
}

interface TrayCardChipProps {
  item: TrayCardItem;
  onPlaceOnCurrentPage: (uid: string) => void;
  onToggleMissing: (uid: string) => void;
  onRemove: (uid: string) => void;
}

const TrayCardChip: React.FC<TrayCardChipProps> = ({
  item,
  onPlaceOnCurrentPage,
  onToggleMissing,
  onRemove,
}) => {
  const [imgIdx, setImgIdx] = React.useState(0);

  const candidates = React.useMemo(() => {
    if (!item.card) return [];
    const primary = item.card.images.small || item.card.images.large;
    const fallbacks = item.card.fallbackImages ?? [];
    return Array.from(new Set([primary, ...fallbacks, item.card.images.large].filter(Boolean)));
  }, [item.card]);

  React.useEffect(() => {
    setImgIdx(0);
  }, [item.uid]);

  const activeSrc = candidates[imgIdx];
  const displayName = item.card?.name || item.line;

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>) => {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('application/x-pokevault-tray', item.uid);
    e.dataTransfer.setData('text/plain', `tray:${item.uid}`);
  };

  return (
    <div
      draggable
      onDragStart={handleDragStart}
      className="group flex items-center gap-2.5 p-1.5 pr-2 rounded-lg bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-white/12 hover:border-amber-500 dark:hover:border-amber-400/50 transition-colors cursor-grab active:cursor-grabbing shrink-0"
      title={`Arraste para qualquer bolso ou clique em "Pôr na pág." (${displayName})`}
    >
      <div className="w-9 h-[50px] rounded overflow-hidden bg-slate-200 dark:bg-[#151A25] border border-slate-300 dark:border-white/10 shrink-0">
        {activeSrc ? (
          <img
            src={activeSrc}
            alt={displayName}
            referrerPolicy="no-referrer"
            draggable={false}
            onError={() => setImgIdx((i) => i + 1)}
            className={`w-full h-full object-cover ${
              item.isMissing ? 'card-missing-bw opacity-75' : ''
            }`}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-[9px] font-mono text-slate-600 dark:text-slate-400 px-0.5 text-center leading-tight">
            {item.line}
          </div>
        )}
      </div>

      <div className="min-w-0 max-w-[140px]">
        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">{displayName}</p>
        <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">{item.line}</p>

        <div className="flex items-center gap-1 mt-1">
          <button
            type="button"
            onClick={() => onPlaceOnCurrentPage(item.uid)}
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 text-[10px] font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            <ArrowDownToLine className="w-2.5 h-2.5" />
            <span>Pôr aqui</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleMissing(item.uid)}
            title={item.isMissing ? 'Marcar como Tenho' : 'Marcar como Falta'}
            aria-label={item.isMissing ? 'Marcar como Tenho' : 'Marcar como Falta'}
            className={`p-1 rounded border text-[10px] transition-colors cursor-pointer ${
              item.isMissing
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/25'
                : 'bg-slate-200/70 dark:bg-white/[0.04] border-slate-300 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-300'
            }`}
          >
            {item.isMissing ? (
              <CheckCircle2 className="w-3 h-3" />
            ) : (
              <EyeOff className="w-3 h-3" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onRemove(item.uid)}
            title="Descartar da bandeja"
            aria-label={`Remover ${displayName} da bandeja`}
            className="p-1 rounded bg-slate-200/70 dark:bg-white/[0.04] hover:bg-rose-500/20 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-300 border border-slate-300 dark:border-white/10 transition-colors cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
};

export const CardTrayBar: React.FC<CardTrayBarProps> = ({
  items,
  currentPageNumber,
  onPlaceOnCurrentPage,
  onToggleTrayItemMissing,
  onRemoveTrayItem,
  onClearTray,
}) => {
  if (items.length === 0) return null;

  return (
    <section
      aria-label="Cartas retiradas para reorganizar"
      className="w-full max-w-[920px] mb-4 rounded-xl bg-white dark:bg-[#10141D] border border-amber-500/35 dark:border-amber-400/25 p-3 space-y-2.5 shadow-sm dark:shadow-none"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <Inbox className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />
          <span className="font-semibold text-slate-900 dark:text-slate-100">
            Cartas retiradas ({items.length})
          </span>
          <span className="text-slate-500 dark:text-slate-400 hidden sm:inline">
            · Navegue até a página desejada (Pág. {currentPageNumber}) e clique em &ldquo;Pôr aqui&rdquo; ou arraste para um bolso
          </span>
        </div>

        <button
          type="button"
          onClick={onClearTray}
          className="text-[11px] text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-300 transition-colors whitespace-nowrap cursor-pointer"
        >
          Limpar bandeja
        </button>
      </div>

      <div className="flex items-stretch gap-2 overflow-x-auto pb-1">
        {items.map((item) => (
          <TrayCardChip
            key={item.uid}
            item={item}
            onPlaceOnCurrentPage={onPlaceOnCurrentPage}
            onToggleMissing={onToggleTrayItemMissing}
            onRemove={onRemoveTrayItem}
          />
        ))}
      </div>
    </section>
  );
};
