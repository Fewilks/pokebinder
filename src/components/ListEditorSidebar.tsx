import React from 'react';
import {
  Copy,
  Check,
  RotateCcw,
  PlusSquare,
  Trash2,
  HelpCircle,
  Search,
  List,
} from 'lucide-react';
import type { CardLanguage, PokemonCardData } from '../types/binder';
import { CardCatalogSearch } from './CardCatalogSearch';

interface ListEditorSidebarProps {
  textValue: string;
  onTextChange: (next: string) => void;
  language: CardLanguage;
  onLanguageChange: (lang: CardLanguage) => void;
  activeTab: 'list' | 'search';
  onTabChange: (tab: 'list' | 'search') => void;
  onAddCardFromCatalog: (card: PokemonCardData, isMissing: boolean) => void;
  onInspectCatalogCard: (card: PokemonCardData) => void;
  onViewBinder?: () => void;
  existingCacheKeys: Set<string>;
  onRestoreSample: () => void;
  onAddEmptyPage: () => void;
  onClearAll: () => void;
  slotsPerPage: number;
  isSyncing: boolean;
}

export const ListEditorSidebar: React.FC<ListEditorSidebarProps> = ({
  textValue,
  onTextChange,
  language,
  onLanguageChange,
  activeTab,
  onTabChange,
  onAddCardFromCatalog,
  onInspectCatalogCard,
  onViewBinder,
  existingCacheKeys,
  onRestoreSample,
  onAddEmptyPage,
  onClearAll,
  slotsPerPage,
  isSyncing,
}) => {
  const [copied, setCopied] = React.useState(false);
  const [showSyntaxHelp, setShowSyntaxHelp] = React.useState(false);

  const handleCopyList = async () => {
    try {
      await navigator.clipboard.writeText(textValue);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <aside className="flex flex-col bg-white dark:bg-[#10131B] border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-white/10 w-full lg:w-[370px] xl:w-[395px] shrink-0">
      {/* Sidebar Header + Mode Switcher */}
      <div className="px-5 pt-4 pb-3.5 border-b border-slate-200 dark:border-white/8 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              {activeTab === 'list' ? 'Lista da Coleção' : 'Buscar Cartas'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isSyncing ? 'Sincronizando grade…' : 'Salvo automaticamente no navegador'}
            </p>
          </div>

          {activeTab === 'list' && (
            <button
              type="button"
              onClick={() => setShowSyntaxHelp((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] border border-slate-200 dark:border-white/10 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              aria-expanded={showSyntaxHelp}
            >
              <HelpCircle className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
              <span>Formato</span>
            </button>
          )}
        </div>

        {/* Segmented Tab Switch */}
        <div
          className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-[#0B0D12] border border-slate-200 dark:border-white/8 rounded-lg"
          role="tablist"
          aria-label="Modo do painel lateral"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'search'}
            onClick={() => onTabChange('search')}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'search'
                ? 'bg-amber-400 text-slate-950 font-semibold shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            <span>Buscar Cartas</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'list'}
            onClick={() => onTabChange('list')}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'list'
                ? 'bg-white dark:bg-[#1D2333] text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>Lista de Texto</span>
          </button>
        </div>
      </div>

      {activeTab === 'search' ? (
        <CardCatalogSearch
          language={language}
          onLanguageChange={onLanguageChange}
          onAddCardToBinder={onAddCardFromCatalog}
          onInspectCard={onInspectCatalogCard}
          onViewBinder={onViewBinder}
          existingCacheKeys={existingCacheKeys}
        />
      ) : (
        <>
          {/* Collapsible Syntax Guide */}
          {showSyntaxHelp && (
            <div className="px-5 py-3.5 bg-slate-50 dark:bg-[#151925] border-b border-slate-200 dark:border-white/10 text-xs text-slate-700 dark:text-slate-300 space-y-2">
              <p className="font-medium text-slate-900 dark:text-slate-200">Uma carta por linha:</p>
              <div className="font-mono text-[11px] space-y-1 text-slate-600 dark:text-slate-300">
                <div>
                  <span className="text-amber-600 dark:text-amber-400">sv3pt5 1</span> ou{' '}
                  <span className="text-amber-600 dark:text-amber-400">MEW 1</span> — ID do set + número
                </div>
                <div>
                  <span className="text-amber-600 dark:text-amber-400">base1 4</span> /{' '}
                  <span className="text-amber-600 dark:text-amber-400">sve 2</span> — Clássicas &amp; Energias
                </div>
                <div>
                  <span className="text-amber-600 dark:text-amber-400">Pikachu</span> — Busca por nome
                </div>
                <div>
                  <span className="text-rose-600 dark:text-rose-400">sv3pt5 25 [FALTA]</span> ou{' '}
                  <span className="text-rose-600 dark:text-rose-400">[X]</span> — Carta faltante
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">VAZIO</span> ou{' '}
                  <span className="text-slate-500 dark:text-slate-400">-</span> — Bolso em branco
                </div>
              </div>
            </div>
          )}

          {/* Monospace Textarea */}
          <div className="flex-1 flex flex-col p-5 min-h-[300px] lg:min-h-0">
            <div className="flex items-center justify-between mb-2">
              <label
                htmlFor="binder-list-textarea"
                className="text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Editor em tempo real
              </label>
              <button
                type="button"
                onClick={handleCopyList}
                className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 hover:text-amber-600 dark:hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
                    <span className="text-emerald-600 dark:text-emerald-400">Copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copiar lista</span>
                  </>
                )}
              </button>
            </div>

            <textarea
              id="binder-list-textarea"
              value={textValue}
              onChange={(e) => onTextChange(e.target.value)}
              spellCheck={false}
              placeholder={`sv3pt5 1\nsve 2\nbase1 4 [FALTA]\nVAZIO\nPikachu`}
              className="w-full flex-1 min-h-[260px] lg:min-h-[360px] resize-none rounded-lg bg-slate-50 dark:bg-[#0B0D12] border border-slate-300 dark:border-white/10 focus:border-amber-400/70 focus:outline-none focus:ring-2 focus:ring-amber-400/20 p-3.5 font-mono text-[13px] leading-6 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 transition-colors"
            />

            {/* Quick Actions */}
            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onRestoreSample}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.05] dark:hover:bg-white/[0.1] border border-slate-200 dark:border-white/10 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
                <span>Exemplo 151</span>
              </button>

              <button
                type="button"
                onClick={onAddEmptyPage}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.05] dark:hover:bg-white/[0.1] border border-slate-200 dark:border-white/10 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <PlusSquare className="w-3.5 h-3.5 text-slate-500 dark:text-slate-300" />
                <span>+{slotsPerPage} bolsos</span>
              </button>

              <button
                type="button"
                onClick={onClearAll}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-300 hover:text-rose-700 dark:hover:text-rose-200 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ml-auto"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Limpar</span>
              </button>
            </div>
          </div>
        </>
      )}
    </aside>
  );
};
