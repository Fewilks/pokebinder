import React from 'react';
import {
  Check,
  Loader2,
  Plus,
  Search,
  X,
  EyeOff,
  AlertCircle,
} from 'lucide-react';
import type { CardCategory, CardLanguage, PokemonCardData } from '../types/binder';
import {
  fetchTcgdexRarities,
  fetchTcgdexSetsList,
  getBinderLineForCard,
  searchCardsCatalog,
  type TcgdexSetSummary,
} from '../services/pokemonTcgApi';
import { findSet, stripLeadingZeros } from '../services/setSync';
import { formatRarityLabel } from '../services/rarityUtils';

interface CardCatalogSearchProps {
  language: CardLanguage;
  onLanguageChange: (lang: CardLanguage) => void;
  onAddCardToBinder: (card: PokemonCardData, isMissing: boolean) => void;
  onInspectCard: (card: PokemonCardData) => void;
  onViewBinder?: () => void;
  existingCacheKeys: Set<string>;
}

const LANGUAGE_OPTIONS: Array<{ value: CardLanguage; label: string }> = [
  { value: 'pt', label: 'Português (PT)' },
  { value: 'en', label: 'Inglês (EN)' },
  { value: 'es', label: 'Espanhol (ES)' },
  { value: 'ja', label: 'Japonês (JA)' },
];

const CATEGORY_OPTIONS: Array<{ value: CardCategory; label: string }> = [
  { value: '', label: 'Todas categorias' },
  { value: 'Pokemon', label: 'Pokémon' },
  { value: 'Trainer', label: 'Treinador' },
  { value: 'Energy', label: 'Energias' },
];

const QUICK_SETS_BY_LANG: Record<CardLanguage, Array<{ id: string; label: string }>> = {
  pt: [
    { id: 'sv03.5', label: '151' },
    { id: 'sve', label: 'Energias (SV)' },
    { id: 'base1', label: 'Coleção Básica' },
    { id: 'neo1', label: 'Neo Genesis' },
    { id: 'ex1', label: 'EX Rubi & Safira' },
  ],
  en: [
    { id: 'sv03.5', label: '151' },
    { id: 'sve', label: 'Energies (SV)' },
    { id: 'base1', label: 'Base Set' },
    { id: 'neo1', label: 'Neo Genesis' },
    { id: 'ex1', label: 'EX Ruby & Sapphire' },
  ],
  es: [
    { id: 'sv03.5', label: '151' },
    { id: 'sve', label: 'Energías (SV)' },
    { id: 'base1', label: 'Set Base' },
    { id: 'neo1', label: 'Neo Genesis' },
  ],
  ja: [
    { id: 'sv2a', label: '151 (JP)' },
    { id: 'sve', label: 'Energies' },
    { id: 'sv3', label: 'Ruler of the Black Flame' },
  ],
};

interface SearchResultCardItemProps {
  card: PokemonCardData;
  alreadyInBinder: boolean;
  onAdd: (isMissing: boolean) => void;
  onInspect: () => void;
}

const SearchResultCardItem: React.FC<SearchResultCardItemProps> = ({
  card,
  alreadyInBinder,
  onAdd,
  onInspect,
}) => {
  const [imgIdx, setImgIdx] = React.useState(0);
  const [justAdded, setJustAdded] = React.useState<'owned' | 'missing' | null>(null);

  const candidates = React.useMemo(() => {
    const primary = card.images.large || card.images.small;
    const fallbacks = card.fallbackImages ?? [];
    return Array.from(new Set([primary, ...fallbacks, card.images.small].filter(Boolean)));
  }, [card]);

  React.useEffect(() => {
    setImgIdx(0);
  }, [card.id]);

  const activeSrc = candidates[imgIdx];
  const binderLine = getBinderLineForCard(card);

  const handleAddClick = (isMissing: boolean) => {
    onAdd(isMissing);
    setJustAdded(isMissing ? 'missing' : 'owned');
    window.setTimeout(() => setJustAdded(null), 1200);
  };

  return (
    <div className="rounded-xl bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-white/10 overflow-hidden flex flex-col">
      <button
        type="button"
        onClick={onInspect}
        className="relative aspect-[2.5/3.5] w-full bg-slate-200 dark:bg-[#141925] overflow-hidden cursor-pointer group"
        title="Ampliar carta"
      >
        {activeSrc ? (
          <img
            src={activeSrc}
            alt={card.name}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setImgIdx((i) => i + 1)}
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-150"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-2 text-center">
            <AlertCircle className="w-5 h-5 text-slate-400 dark:text-slate-500 mb-1" />
            <span className="text-[11px] text-slate-600 dark:text-slate-400">{card.name}</span>
          </div>
        )}
      </button>

      <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
        <div>
          <p
            className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate"
            title={card.name}
          >
            {card.name}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate mt-0.5">
            {binderLine}
            {card.set.printedTotal ? ` (${card.number}/${card.set.printedTotal})` : ''}
          </p>
          <p className="text-[10px] text-slate-500 truncate mt-0.5">
            {card.set.name}
            {card.rarity ? ` · ${card.rarity}` : ''}
          </p>
          {alreadyInBinder && (
            <p className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400 mt-1">
              Já está na pasta
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => handleAddClick(false)}
            className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-md bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            {justAdded === 'owned' ? (
              <Check className="w-3 h-3" />
            ) : (
              <Plus className="w-3 h-3" />
            )}
            <span>Tenho</span>
          </button>

          <button
            type="button"
            onClick={() => handleAddClick(true)}
            className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-md bg-white hover:bg-rose-600 dark:bg-white/[0.06] dark:hover:bg-rose-600 text-slate-700 dark:text-slate-200 hover:text-white border border-slate-300 dark:border-white/10 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer"
          >
            {justAdded === 'missing' ? (
              <Check className="w-3 h-3" />
            ) : (
              <EyeOff className="w-3 h-3" />
            )}
            <span>Falta</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export const CardCatalogSearch: React.FC<CardCatalogSearchProps> = ({
  language,
  onLanguageChange,
  onAddCardToBinder,
  onInspectCard,
  onViewBinder,
  existingCacheKeys,
}) => {
  const [query, setQuery] = React.useState('');
  const [selectedSetId, setSelectedSetId] = React.useState('');
  const [selectedRarity, setSelectedRarity] = React.useState('');
  const [selectedCategory, setSelectedCategory] = React.useState<CardCategory>('');

  const [setsList, setSetsList] = React.useState<TcgdexSetSummary[]>([]);
  const [raritiesList, setRaritiesList] = React.useState<Array<{ value: string; label: string }>>([]);
  const [isLoadingFilters, setIsLoadingFilters] = React.useState(false);

  const [results, setResults] = React.useState<PokemonCardData[]>([]);
  const [totalMatched, setTotalMatched] = React.useState(0);
  const [hasMore, setHasMore] = React.useState(false);
  const [nextOffset, setNextOffset] = React.useState(0);
  const [isSearching, setIsSearching] = React.useState(false);
  const [isLoadingMore, setIsLoadingMore] = React.useState(false);
  const [hasSearched, setHasSearched] = React.useState(false);
  const [lastAddedNotice, setLastAddedNotice] = React.useState<string | null>(null);
  const searchRequestIdRef = React.useRef(0);

  React.useEffect(() => {
    let cancelled = false;
    setIsLoadingFilters(true);
    setSelectedSetId('');
    setSelectedRarity('');

    Promise.all([
      fetchTcgdexSetsList(language),
      fetchTcgdexRarities(language),
    ])
      .then(([sets, rarities]) => {
        if (cancelled) return;
        setSetsList(sets);
        const byLabel = new Map<string, { value: string; label: string }>();
        for (const r of rarities) {
          const label = formatRarityLabel(r, language) ?? r;
          if (!byLabel.has(label.toLowerCase())) {
            byLabel.set(label.toLowerCase(), { value: r, label });
          }
        }
        setRaritiesList(Array.from(byLabel.values()));
      })
      .finally(() => {
        if (!cancelled) setIsLoadingFilters(false);
      });

    return () => {
      cancelled = true;
    };
  }, [language]);

  React.useEffect(() => {
    const trimmed = query.trim();
    searchRequestIdRef.current += 1;
    const reqId = searchRequestIdRef.current;
    setIsLoadingMore(false);

    if (!trimmed && !selectedSetId && !selectedRarity && !selectedCategory) {
      setResults([]);
      setTotalMatched(0);
      setHasMore(false);
      setNextOffset(0);
      setHasSearched(false);
      setIsSearching(false);
      return;
    }

    let cancelled = false;
    setIsSearching(true);

    const timer = window.setTimeout(() => {
      searchCardsCatalog(
        {
          query: trimmed,
          setId: selectedSetId,
          rarity: selectedRarity,
          category: selectedCategory,
          lang: language,
        },
        40,
        0,
      )
        .then((res) => {
          if (cancelled || reqId !== searchRequestIdRef.current) return;
          setResults(res.cards);
          setTotalMatched(res.totalMatched);
          setHasMore(res.hasMore);
          setNextOffset(res.nextOffset);
          setHasSearched(true);
        })
        .catch(() => {
          if (cancelled || reqId !== searchRequestIdRef.current) return;
          setResults([]);
          setTotalMatched(0);
          setHasMore(false);
          setNextOffset(0);
          setHasSearched(true);
        })
        .finally(() => {
          if (!cancelled && reqId === searchRequestIdRef.current) setIsSearching(false);
        });
    }, 320);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, selectedSetId, selectedRarity, selectedCategory, language]);

  const handleLoadMore = async (batchSize = 40) => {
    if (isSearching || isLoadingMore || !hasMore) return;
    const reqId = searchRequestIdRef.current;
    setIsLoadingMore(true);

    try {
      const res = await searchCardsCatalog(
        {
          query: query.trim(),
          setId: selectedSetId,
          rarity: selectedRarity,
          category: selectedCategory,
          lang: language,
        },
        batchSize,
        nextOffset,
      );
      if (reqId !== searchRequestIdRef.current) return;

      setResults((prev) => {
        const seen = new Set(prev.map((c) => `${c.id}-${c.language ?? language}`));
        const incoming = res.cards.filter(
          (c) => !seen.has(`${c.id}-${c.language ?? language}`),
        );
        return [...prev, ...incoming];
      });
      setTotalMatched(res.totalMatched);
      setHasMore(res.hasMore);
      setNextOffset(res.nextOffset);
    } finally {
      if (reqId === searchRequestIdRef.current) {
        setIsLoadingMore(false);
      }
    }
  };

  const handleResetFilters = () => {
    setQuery('');
    setSelectedSetId('');
    setSelectedRarity('');
    setSelectedCategory('');
  };

  const isCardInBinder = (card: PokemonCardData): boolean => {
    const rawNum = card.number.toLowerCase();
    const cleanNum = stripLeadingZeros(card.number).toLowerCase();
    const mapped = findSet(card.set.id);
    const setIds = Array.from(
      new Set(
        [
          card.set.id.toLowerCase(),
          mapped?.ptcgIo?.toLowerCase(),
          mapped?.tcgdexSet?.toLowerCase(),
          mapped?.tpci?.toLowerCase(),
        ].filter((v): v is string => Boolean(v)),
      ),
    );
    for (const sid of setIds) {
      if (
        existingCacheKeys.has(`set:${sid}:${rawNum}`) ||
        existingCacheKeys.has(`set:${sid}:${cleanNum}`)
      ) {
        return true;
      }
    }
    return existingCacheKeys.has(`name:${card.name.toLowerCase()}`);
  };

  const quickSets = QUICK_SETS_BY_LANG[language] ?? QUICK_SETS_BY_LANG.en;

  return (
    <div className="flex-1 flex flex-col p-4 sm:p-5 min-h-0 overflow-hidden">
      {/* Search Input */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Nome ou número (ex: 150, 4/102, OBF 125, Charizard)..."
          aria-label="Buscar carta por nome ou numeração"
          className="w-full pl-9 pr-8 py-2 rounded-lg bg-slate-50 dark:bg-[#0B0D12] border border-slate-300 dark:border-white/12 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/20 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Limpar busca"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Filters: Idioma, Categoria, Raridade, Coleção */}
      <div className="mt-3 space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label
              htmlFor="catalog-lang"
              className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1"
            >
              Idioma
            </label>
            <select
              id="catalog-lang"
              value={language}
              onChange={(e) => onLanguageChange(e.target.value as CardLanguage)}
              className="w-full px-2.5 py-1.5 rounded-md bg-slate-50 dark:bg-[#0B0D12] border border-slate-300 dark:border-white/12 focus:border-amber-400 focus:outline-none text-xs text-slate-900 dark:text-slate-100"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="catalog-category"
              className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1"
            >
              Categoria
            </label>
            <select
              id="catalog-category"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value as CardCategory)}
              className="w-full px-2.5 py-1.5 rounded-md bg-slate-50 dark:bg-[#0B0D12] border border-slate-300 dark:border-white/12 focus:border-amber-400 focus:outline-none text-xs text-slate-900 dark:text-slate-100"
            >
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value || 'all'} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label
              htmlFor="catalog-set"
              className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1"
            >
              Coleção (Set)
            </label>
            <select
              id="catalog-set"
              value={selectedSetId}
              onChange={(e) => setSelectedSetId(e.target.value)}
              disabled={isLoadingFilters}
              className="w-full px-2.5 py-1.5 rounded-md bg-slate-50 dark:bg-[#0B0D12] border border-slate-300 dark:border-white/12 focus:border-amber-400 focus:outline-none text-xs text-slate-900 dark:text-slate-100 disabled:opacity-50"
            >
              <option value="">
                {isLoadingFilters ? 'Carregando…' : 'Todas coleções'}
              </option>
              {setsList.map((set) => (
                <option key={set.id} value={set.id}>
                  {set.name} ({set.id})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="catalog-rarity"
              className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1"
            >
              Raridade
            </label>
            <select
              id="catalog-rarity"
              value={selectedRarity}
              onChange={(e) => setSelectedRarity(e.target.value)}
              disabled={isLoadingFilters}
              className="w-full px-2.5 py-1.5 rounded-md bg-slate-50 dark:bg-[#0B0D12] border border-slate-300 dark:border-white/12 focus:border-amber-400 focus:outline-none text-xs text-slate-900 dark:text-slate-100 disabled:opacity-50"
            >
              <option value="">Todas raridades</option>
              {raritiesList.map((rar) => (
                <option key={rar.value} value={rar.value}>
                  {rar.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Results Header */}
      <div className="mt-3 pt-3 border-t border-slate-200 dark:border-white/8 flex items-center justify-between text-xs">
        <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
          {isSearching
            ? 'Buscando cartas…'
            : hasSearched
            ? `${totalMatched} encontrada${totalMatched === 1 ? '' : 's'}${
                hasMore && totalMatched > results.length ? ` (exibindo ${results.length})` : ''
              }`
            : 'Explore cartas, antigas ou energias'}
        </span>

        {(query || selectedSetId || selectedRarity || selectedCategory) && (
          <button
            type="button"
            onClick={handleResetFilters}
            className="text-amber-600 dark:text-amber-400 hover:text-amber-500 dark:hover:text-amber-300 text-xs font-medium cursor-pointer"
          >
            Limpar filtros
          </button>
        )}
      </div>

      {lastAddedNotice && (
        <div className="mt-2.5 px-3 py-2 rounded-lg bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-between gap-2 text-xs">
          <span className="text-emerald-700 dark:text-emerald-300 truncate">{lastAddedNotice}</span>
          {onViewBinder && (
            <button
              type="button"
              onClick={onViewBinder}
              className="lg:hidden font-semibold text-amber-600 dark:text-amber-300 hover:text-amber-500 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ver na Pasta
            </button>
          )}
        </div>
      )}

      {/* Results Area */}
      <div className="mt-3 flex-1 overflow-y-auto pr-1 min-h-[260px] max-h-[58dvh] lg:max-h-[calc(100vh-345px)]">
        {isSearching && (
          <div className="h-44 flex flex-col items-center justify-center text-slate-500 dark:text-slate-400 text-xs gap-2">
            <Loader2 className="w-5 h-5 text-amber-500 dark:text-amber-400 animate-spin" />
            <span>Consultando catálogo em alta definição…</span>
          </div>
        )}

        {!isSearching && !hasSearched && (
          <div className="space-y-3 py-2">
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Busque pelo nome, pela numeração (ex: <span className="font-mono text-slate-800 dark:text-slate-200">150</span>, <span className="font-mono text-slate-800 dark:text-slate-200">199/165</span>, <span className="font-mono text-slate-800 dark:text-slate-200">TG01</span> ou <span className="font-mono text-slate-800 dark:text-slate-200">OBF 125</span>), ou escolha uma coleção abaixo.
            </p>
            <div>
              <p className="text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-2">
                Acesso rápido (Clássicas &amp; Energias):
              </p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('Energy')}
                  className="px-2.5 py-1.5 rounded-md bg-amber-400/15 hover:bg-amber-400/25 border border-amber-500/35 text-xs font-semibold text-amber-700 dark:text-amber-300 transition-colors cursor-pointer"
                >
                  Todas Energias
                </button>
                {quickSets.map((qs) => (
                  <button
                    key={qs.id}
                    type="button"
                    onClick={() => setSelectedSetId(qs.id)}
                    className="px-2.5 py-1.5 rounded-md bg-slate-100 hover:bg-slate-200 dark:bg-[#0B0D12] dark:hover:bg-white/[0.08] border border-slate-200 dark:border-white/10 text-xs text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
                  >
                    {qs.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {!isSearching && hasSearched && results.length === 0 && (
          <div className="h-40 flex flex-col items-center justify-center text-center px-4 text-xs text-slate-500 dark:text-slate-400">
            <p className="font-medium text-slate-800 dark:text-slate-200">
              Nenhuma carta encontrada
            </p>
            <p className="mt-1">
              Tente outro termo, mude o idioma para Inglês (EN) ou remova o filtro de raridade.
            </p>
          </div>
        )}

        {!isSearching && results.length > 0 && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2.5 pb-2">
              {results.map((card) => (
                <SearchResultCardItem
                  key={`${card.id}-${card.language ?? language}`}
                  card={card}
                  alreadyInBinder={isCardInBinder(card)}
                  onAdd={(isMissing) => {
                    onAddCardToBinder(card, isMissing);
                    setLastAddedNotice(
                      `${card.name} adicionada (${isMissing ? 'Falta' : 'Tenho'})`,
                    );
                  }}
                  onInspect={() => onInspectCard(card)}
                />
              ))}
            </div>

            {hasMore && (() => {
              const remainingCount = Math.max(0, totalMatched - nextOffset);
              const nextBatchCount = Math.min(40, remainingCount);
              return (
                <div className="mt-2 pt-3 pb-1 border-t border-slate-200 dark:border-white/10 flex flex-col gap-2">
                  <p className="text-[11px] text-center text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    Exibindo {results.length} de {totalMatched} cartas
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isLoadingMore}
                      onClick={() => handleLoadMore(40)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      {isLoadingMore ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Carregando…</span>
                        </>
                      ) : (
                        <span>
                          {remainingCount <= 40
                            ? `Carregar restantes (${remainingCount})`
                            : `Carregar mais ${nextBatchCount}`}
                        </span>
                      )}
                    </button>

                    {remainingCount > 40 && remainingCount <= 200 && (
                      <button
                        type="button"
                        disabled={isLoadingMore}
                        onClick={() => handleLoadMore(remainingCount)}
                        className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] disabled:opacity-60 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-white/10 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Ver todas ({totalMatched})
                      </button>
                    )}
                  </div>
                </div>
              );
            })()}
          </>
        )}
      </div>
    </div>
  );
};
