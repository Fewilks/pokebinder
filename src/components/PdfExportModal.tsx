import React from 'react';
import {
  CheckSquare,
  FileDown,
  LayoutGrid,
  Loader2,
  Moon,
  Square,
  Sun,
  X,
} from 'lucide-react';
import type {
  BinderFilter,
  BinderGridSize,
  BinderSlot,
  CardBorderTheme,
  PokemonCardData,
} from '../types/binder';
import {
  exportBinderToPdf,
  type PdfLayoutMode,
  type PdfThemeMode,
} from '../utils/binderPdfExport';

interface PdfExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  binderName: string;
  gridSize: BinderGridSize;
  slots: BinderSlot[];
  totalPages: number;
  currentFilter: BinderFilter;
  coverImage?: string;
  getSlotCard: (slot: BinderSlot | null) => PokemonCardData | null;
  getCardBorder: (slot: BinderSlot | null, card: PokemonCardData | null) => CardBorderTheme;
}

export const PdfExportModal: React.FC<PdfExportModalProps> = ({
  isOpen,
  onClose,
  binderName,
  gridSize,
  slots,
  totalPages,
  currentFilter,
  coverImage,
  getSlotCard,
  getCardBorder,
}) => {
  const [layout, setLayout] = React.useState<PdfLayoutMode>('spread');
  const [paperTheme, setPaperTheme] = React.useState<PdfThemeMode>('dark');
  const [filter, setFilter] = React.useState<BinderFilter>(currentFilter);
  const [includeCover, setIncludeCover] = React.useState(true);
  const [includeChecklist, setIncludeChecklist] = React.useState(true);
  const [isExporting, setIsExporting] = React.useState(false);
  const [progress, setProgress] = React.useState<{
    current: number;
    total: number;
    label: string;
  } | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [doneNotice, setDoneNotice] = React.useState<string | null>(null);
  const cancelSignalRef = React.useRef<{ cancelled: boolean }>({ cancelled: false });

  React.useEffect(() => {
    if (isOpen) {
      setFilter(currentFilter);
      setError(null);
      setDoneNotice(null);
      setProgress(null);
    }
  }, [isOpen, currentFilter]);

  React.useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isExporting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, isExporting, onClose]);

  if (!isOpen) return null;

  const handleStartExport = async () => {
    setError(null);
    setDoneNotice(null);
    setIsExporting(true);
    cancelSignalRef.current = { cancelled: false };

    try {
      const completed = await exportBinderToPdf({
        binderName,
        gridSize,
        slots,
        totalPages,
        filter,
        layout,
        paperTheme,
        includeCover,
        includeChecklist,
        coverImage,
        getSlotCard,
        getCardBorder,
        onProgress: (p) => setProgress(p),
        signal: cancelSignalRef.current,
      });

      if (completed) {
        setDoneNotice('PDF gerado e baixado com sucesso!');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao gerar o PDF.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleCancelOrClose = () => {
    if (isExporting) {
      cancelSignalRef.current.cancelled = true;
      setIsExporting(false);
      setProgress(null);
      return;
    }
    onClose();
  };

  const progressPct =
    progress && progress.total > 0
      ? Math.min(100, Math.round((progress.current / progress.total) * 100))
      : 0;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 dark:bg-black/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-export-title"
      onClick={handleCancelOrClose}
    >
      <div
        className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-2xl bg-white dark:bg-[#121620] border border-slate-200 dark:border-white/12 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-amber-400/20 text-amber-600 dark:text-amber-400">
              <FileDown className="w-4 h-4" />
            </div>
            <div>
              <h3 id="pdf-export-title" className="text-base font-bold text-slate-900 dark:text-white">
                Exportar Pasta em PDF
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[260px]">
                {binderName} · {totalPages} página{totalPages > 1 ? 's' : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCancelOrClose}
            aria-label="Fechar"
            className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Layout Mode */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Formato da pasta no PDF
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={isExporting}
                onClick={() => setLayout('spread')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  layout === 'spread'
                    ? 'bg-amber-400/15 border-amber-500 dark:border-amber-400 text-slate-900 dark:text-white'
                    : 'bg-slate-50 dark:bg-[#0B0D12] border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:border-slate-400'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold text-xs">
                  <LayoutGrid className="w-3.5 h-3.5 text-amber-500" />
                  <span>Pasta Aberta (2-3)</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">
                  Paisagem A4 · Página 1 sozinha e 2+3 juntas.
                </p>
              </button>

              <button
                type="button"
                disabled={isExporting}
                onClick={() => setLayout('single')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  layout === 'single'
                    ? 'bg-amber-400/15 border-amber-500 dark:border-amber-400 text-slate-900 dark:text-white'
                    : 'bg-slate-50 dark:bg-[#0B0D12] border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:border-slate-400'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold text-xs">
                  <Square className="w-3.5 h-3.5 text-amber-500" />
                  <span>1 Página por Folha</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">
                  Retrato A4 · Ideal para imprimir ou ler no celular.
                </p>
              </button>
            </div>
          </div>

          {/* Paper Theme + Filter */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Estilo das folhas
              </span>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-slate-100 dark:bg-[#0B0D12] border border-slate-200 dark:border-white/10">
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => setPaperTheme('dark')}
                  className={`py-1.5 px-2 rounded-md text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    paperTheme === 'dark'
                      ? 'bg-white dark:bg-[#1D2333] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                  <span>Escuro</span>
                </button>
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => setPaperTheme('light')}
                  className={`py-1.5 px-2 rounded-md text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    paperTheme === 'light'
                      ? 'bg-white dark:bg-[#1D2333] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                  <span>Claro</span>
                </button>
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Cartas incluídas
              </span>
              <select
                value={filter}
                disabled={isExporting}
                onChange={(e) => setFilter(e.target.value as BinderFilter)}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0B0D12] border border-slate-300 dark:border-white/12 text-xs text-slate-900 dark:text-slate-100 focus:border-amber-400 focus:outline-none"
              >
                <option value="all">Todas (Tenho + Faltam P&B)</option>
                <option value="owned">Somente Tenho</option>
                <option value="missing">Somente Faltantes</option>
              </select>
            </div>
          </div>

          {/* Extras */}
          <div className="space-y-2 pt-1">
            <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                disabled={isExporting}
                checked={includeCover}
                onChange={(e) => setIncludeCover(e.target.checked)}
                className="rounded border-slate-300 text-amber-500 focus:ring-amber-400"
              />
              <span>Incluir capa personalizada (ou capa padrão 3:4) como primeira página</span>
            </label>

            <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                disabled={isExporting}
                checked={includeChecklist}
                onChange={(e) => setIncludeChecklist(e.target.checked)}
                className="rounded border-slate-300 text-amber-500 focus:ring-amber-400"
              />
              <span className="inline-flex items-center gap-1.5">
                <CheckSquare className="w-3.5 h-3.5 text-amber-500" />
                <span>Incluir resumo e checklist de cartas faltantes no final</span>
              </span>
            </label>
          </div>

          {isExporting && progress && (
            <div className="rounded-xl bg-slate-100 dark:bg-[#0B0D12] border border-slate-200 dark:border-white/10 p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-700 dark:text-slate-200 truncate pr-2">
                  {progress.label}
                </span>
                <span className="font-mono font-semibold text-amber-600 dark:text-amber-400 tabular-nums shrink-0">
                  {progressPct}%
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all duration-150"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}

          {doneNotice && (
            <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 rounded-lg px-3 py-2">
              {doneNotice}
            </p>
          )}

          {error && (
            <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/25 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
        </div>

        <div className="px-6 py-4 bg-slate-50 dark:bg-[#0E1118] border-t border-slate-200 dark:border-white/10 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={handleCancelOrClose}
            className="px-4 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white hover:bg-slate-100 dark:bg-white/[0.05] dark:hover:bg-white/[0.1] border border-slate-300 dark:border-white/10 cursor-pointer"
          >
            {isExporting ? 'Cancelar' : 'Fechar'}
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={() => void handleStartExport()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 cursor-pointer"
          >
            {isExporting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Gerando PDF…</span>
              </>
            ) : (
              <>
                <FileDown className="w-3.5 h-3.5" />
                <span>Baixar PDF</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
