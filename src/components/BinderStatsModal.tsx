import React from 'react';
import {
  BarChart3,
  ExternalLink,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  BinderCustomization,
  BinderSlot,
  CardCondition,
  PokemonCardData,
} from '../types/binder';
import { CARD_CONDITIONS } from '../utils/binderStorage';
import {
  fetchBinderMetadataBatch,
  formatBrlCurrency,
  getCachedCardMetadata,
} from '../services/cardPricing';
import { computeBinderStats, type CardValuationRow } from '../services/pokemonTypes';
import { getLigaPokemonCardUrl } from '../utils/marketplaceLinks';

interface BinderStatsModalProps {
  isOpen: boolean;
  onClose: () => void;
  binderName: string;
  slots: BinderSlot[];
  customization: BinderCustomization;
  getSlotCard: (slot: BinderSlot) => PokemonCardData | null;
  onSetCardCondition: (
    condition: CardCondition | null,
    slot: BinderSlot | null,
    card: PokemonCardData | null,
  ) => void;
  onBatchSetUngradedAsNm: (
    items: Array<{ slot: BinderSlot; card: PokemonCardData | null }>,
  ) => void;
  onSetCustomLigaPrice: (
    priceBrl: number | null,
    slot: BinderSlot | null,
    card: PokemonCardData | null,
  ) => void;
  onInspectCard?: (card: PokemonCardData, slot: BinderSlot, globalIndex: number) => void;
}

type TableConditionFilter = 'all' | 'ungraded' | CardCondition;
type TableSort = 'position' | 'value_desc' | 'value_asc' | 'rarity';

function parseBrlInput(raw: string): number | null {
  const cleaned = raw.trim().replace(/R\$\s*/i, '').replace(/\s+/g, '');
  if (!cleaned) return null;
  // Support both "30,00" / "1.250,00" and "30.00"
  const normalized = cleaned.includes(',')
    ? cleaned.replace(/\./g, '').replace(',', '.')
    : cleaned;
  const num = Number.parseFloat(normalized);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.round(num * 100) / 100;
}

interface LigaPriceInputProps {
  row: CardValuationRow;
  onSave: (priceBrl: number | null) => void;
}

const LigaPriceInput: React.FC<LigaPriceInputProps> = ({ row, onSave }) => {
  const formattedProp =
    row.ligaPriceBrl !== null ? row.ligaPriceBrl.toFixed(2).replace('.', ',') : '';
  const [draft, setDraft] = React.useState(formattedProp);

  React.useEffect(() => {
    setDraft(formattedProp);
  }, [formattedProp]);

  const commit = () => {
    const trimmed = draft.trim();
    if (!trimmed) {
      if (row.ligaPriceBrl !== null) onSave(null);
      return;
    }
    const parsed = parseBrlInput(trimmed);
    if (parsed !== null) {
      if (parsed !== row.ligaPriceBrl) {
        onSave(parsed);
      }
      setDraft(parsed.toFixed(2).replace('.', ','));
    } else {
      setDraft(formattedProp);
    }
  };

  return (
    <div className="inline-flex items-center justify-end gap-1">
      <div className="relative inline-flex items-center">
        <span className="pointer-events-none absolute left-2 text-[11px] font-mono text-slate-400">
          R$
        </span>
        <input
          type="text"
          inputMode="decimal"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              commit();
              (e.currentTarget as HTMLInputElement).blur();
            } else if (e.key === 'Escape') {
              setDraft(formattedProp);
              (e.currentTarget as HTMLInputElement).blur();
            }
          }}
          placeholder="0,00"
          aria-label={`Valor NM da LigaPokémon para ${row.displayName}`}
          className={`w-24 pl-7 pr-2 py-1.5 rounded-lg border text-xs text-right font-mono tabular-nums focus:border-amber-400 focus:outline-none ${
            row.ligaPriceBrl !== null
              ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-800 dark:text-emerald-200 font-semibold'
              : 'bg-slate-50 dark:bg-[#0B0D12] border-slate-200 dark:border-white/10 text-slate-900 dark:text-slate-100 placeholder:text-slate-400'
          }`}
        />
      </div>
      {row.ligaPriceBrl !== null && (
        <button
          type="button"
          onClick={() => {
            setDraft('');
            onSave(null);
          }}
          title="Remover valor salvo"
          aria-label={`Remover valor de ${row.displayName}`}
          className="p-1 rounded text-slate-400 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
        >
          <X className="w-3 h-3" />
        </button>
      )}
    </div>
  );
};

export const BinderStatsModal: React.FC<BinderStatsModalProps> = ({
  isOpen,
  onClose,
  binderName,
  slots,
  customization,
  getSlotCard,
  onSetCardCondition,
  onBatchSetUngradedAsNm,
  onSetCustomLigaPrice,
  onInspectCard,
}) => {
  const [scope, setScope] = React.useState<'owned' | 'all'>('owned');
  const [metaEpoch, setMetaEpoch] = React.useState(0);
  const [isEnrichingMeta, setIsEnrichingMeta] = React.useState(false);
  const [hoveredRarityKey, setHoveredRarityKey] = React.useState<string | null>(null);

  const [searchQuery, setSearchQuery] = React.useState('');
  const [conditionFilter, setConditionFilter] = React.useState<TableConditionFilter>('all');
  const [sortBy, setSortBy] = React.useState<TableSort>('position');

  React.useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  React.useEffect(() => {
    if (!isOpen) return;
    const controller = new AbortController();
    const cardEntries = slots
      .filter((s) => s.kind === 'card')
      .map((slot) => ({
        slot,
        card: getSlotCard(slot),
      }));

    setIsEnrichingMeta(true);
    void fetchBinderMetadataBatch(cardEntries, {
      signal: controller.signal,
      onItemResolved: () => {
        setMetaEpoch((e) => e + 1);
      },
    }).finally(() => {
      if (!controller.signal.aborted) {
        setIsEnrichingMeta(false);
        setMetaEpoch((e) => e + 1);
      }
    });

    return () => controller.abort();
  }, [isOpen, slots, getSlotCard]);

  const stats = React.useMemo(() => {
    void metaEpoch;
    return computeBinderStats({
      slots,
      scope,
      customization,
      getSlotCard,
      getMetadata: (card, slot) => getCachedCardMetadata(card, slot),
    });
  }, [slots, scope, customization, getSlotCard, metaEpoch]);

  const filteredRows = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = stats.rows.filter((row) => {
      if (conditionFilter === 'ungraded' && row.condition !== null) return false;
      if (
        conditionFilter !== 'all' &&
        conditionFilter !== 'ungraded' &&
        row.condition !== conditionFilter
      ) {
        return false;
      }
      if (!q) return true;
      const haystack = `${row.displayName} ${row.card?.set?.name ?? ''} ${row.card?.set?.id ?? row.slot.setId ?? ''} ${row.card?.number ?? row.slot.cardNumber ?? ''} ${row.rarityLabel}`.toLowerCase();
      return haystack.includes(q);
    });

    const sorted = [...list];
    if (sortBy === 'value_desc') {
      sorted.sort((a, b) => (b.ligaPriceBrl ?? -1) - (a.ligaPriceBrl ?? -1));
    } else if (sortBy === 'value_asc') {
      sorted.sort(
        (a, b) =>
          (a.ligaPriceBrl ?? Number.POSITIVE_INFINITY) -
          (b.ligaPriceBrl ?? Number.POSITIVE_INFINITY),
      );
    } else if (sortBy === 'rarity') {
      sorted.sort((a, b) => a.rarityLabel.localeCompare(b.rarityLabel));
    } else {
      sorted.sort((a, b) => a.globalIndex - b.globalIndex);
    }
    return sorted;
  }, [stats.rows, searchQuery, conditionFilter, sortBy]);

  const ungradedItems = React.useMemo(
    () =>
      stats.rows
        .filter((r) => r.condition === null)
        .map((r) => ({ slot: r.slot, card: r.card })),
    [stats.rows],
  );

  if (!isOpen) return null;

  // Prepare SVG Donut segments for Rarity distribution
  const DONUT_RADIUS = 64;
  const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;
  const rarityTotal = stats.rarityDistribution.reduce((acc, item) => acc + item.count, 0);
  let cumulativeOffset = 0;
  const donutSegments = stats.rarityDistribution.map((item) => {
    const fraction = rarityTotal > 0 ? item.count / rarityTotal : 0;
    const strokeLength = Math.max(
      0,
      fraction * DONUT_CIRCUMFERENCE - (stats.rarityDistribution.length > 1 ? 2 : 0),
    );
    const dashOffset = -cumulativeOffset;
    cumulativeOffset += fraction * DONUT_CIRCUMFERENCE;
    return {
      ...item,
      strokeLength,
      dashOffset,
    };
  });

  const activeRarityHover =
    hoveredRarityKey !== null
      ? stats.rarityDistribution.find((r) => r.key === hoveredRarityKey) ?? null
      : null;

  const maxTypeCount = stats.typeDistribution[0]?.count ?? 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 dark:bg-black/80 backdrop-blur-sm p-2.5 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="binder-stats-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[92dvh] flex flex-col rounded-2xl bg-white dark:bg-[#10141D] border border-slate-200 dark:border-white/12 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Bar */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 shrink-0">
              <BarChart3 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="binder-stats-title"
                className="text-base font-bold text-slate-900 dark:text-white truncate"
              >
                Estatísticas da Pasta — {binderName}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Raridades · Tipos de Pokémon · Qualidade e valor individual na pasta
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div
              className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-[#0B0D12] border border-slate-200 dark:border-white/10"
              role="group"
              aria-label="Escopo das estatísticas"
            >
              <button
                type="button"
                onClick={() => setScope('owned')}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  scope === 'owned'
                    ? 'bg-white dark:bg-[#1D2333] text-slate-900 dark:text-white font-semibold shadow-xs dark:shadow-none'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Cartas que Tenho ({stats.ownedCount})
              </button>
              <button
                type="button"
                onClick={() => setScope('all')}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  scope === 'all'
                    ? 'bg-white dark:bg-[#1D2333] text-slate-900 dark:text-white font-semibold shadow-xs dark:shadow-none'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Todas da Pasta ({stats.ownedCount + stats.missingCount})
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar painel de estatísticas"
              className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-200 dark:divide-white/10">
          {/* Section 1: 4-Column Hairline KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-white/10 bg-slate-50/70 dark:bg-[#0D1017]">
            <div className="px-5 py-4">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Cartas analisadas
              </p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {stats.scopedTotal}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {stats.ownedCount} Tenho · {stats.missingCount} Faltam
              </p>
            </div>

            <div className="px-5 py-4">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Valor médio por carta
              </p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
                {stats.valuedAvgBrl !== null ? formatBrlCurrency(stats.valuedAvgBrl) : '—'}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {stats.strictNmAvgBrl !== null
                  ? `Média NM: ${formatBrlCurrency(stats.strictNmAvgBrl)}`
                  : stats.valuedCount > 0
                  ? `Base: ${stats.valuedCount} ${stats.valuedCount === 1 ? 'carta com valor' : 'cartas com valor'}`
                  : 'Informe o valor das cartas'}
              </p>
            </div>

            <div className="px-5 py-4">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Valor total da pasta
              </p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                {formatBrlCurrency(stats.valuedTotalBrl)}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {stats.strictNmPricedCount > 0
                  ? `Só NM: ${formatBrlCurrency(stats.strictNmTotalBrl)} (${stats.strictNmPricedCount})`
                  : `${stats.valuedCount} cartas com valor informado`}
              </p>
            </div>

            <div className="px-5 py-4">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Qualidade definida
              </p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {stats.gradedCount} / {stats.scopedTotal}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {stats.strictNmCount} NM · {stats.valuedCount} c/ valor salvo
              </p>
            </div>
          </div>

          {/* Section 2: Distribution Charts (Rarity Donut + Pokémon Types Bars) */}
          {stats.scopedTotal === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              Nenhuma carta encontrada neste filtro. Adicione cartas à sua pasta ou alterne para
              &ldquo;Todas da Pasta&rdquo;.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-white/10">
              {/* Left Chart: Rarity Distribution */}
              <div className="p-5 sm:p-6">
                <div className="flex items-baseline justify-between gap-2 mb-4">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Distribuição por Raridade
                  </h3>
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {stats.rarityDistribution.length} categorias
                  </span>
                </div>

                {stats.rarityDistribution.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                    Aguardando carregamento das raridades das cartas…
                  </p>
                ) : (
                  <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
                    <div className="relative w-44 h-44 shrink-0 flex items-center justify-center">
                      <svg viewBox="0 0 180 180" className="w-full h-full -rotate-90">
                        <circle
                          cx="90"
                          cy="90"
                          r={DONUT_RADIUS}
                          fill="transparent"
                          stroke="currentColor"
                          strokeWidth="24"
                          className="text-slate-100 dark:text-white/[0.06]"
                        />
                        {donutSegments.map((seg) => {
                          const isHovered = hoveredRarityKey === seg.key;
                          const isDimmed = hoveredRarityKey !== null && !isHovered;
                          return (
                            <circle
                              key={seg.key}
                              cx="90"
                              cy="90"
                              r={DONUT_RADIUS}
                              fill="transparent"
                              stroke={seg.color}
                              strokeWidth={isHovered ? 28 : 24}
                              strokeDasharray={`${seg.strokeLength} ${DONUT_CIRCUMFERENCE}`}
                              strokeDashoffset={seg.dashOffset}
                              strokeLinecap="butt"
                              opacity={isDimmed ? 0.35 : 1}
                              className="transition-all duration-150 cursor-pointer"
                              onMouseEnter={() => setHoveredRarityKey(seg.key)}
                              onMouseLeave={() => setHoveredRarityKey(null)}
                            />
                          );
                        })}
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
                        <span className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                          {activeRarityHover ? activeRarityHover.count : rarityTotal}
                        </span>
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 leading-tight max-w-[92px] truncate">
                          {activeRarityHover
                            ? `${activeRarityHover.label} (${activeRarityHover.pct}%)`
                            : 'Cartas'}
                        </span>
                      </div>
                    </div>

                    <div className="flex-1 w-full space-y-2.5">
                      {stats.rarityDistribution.map((item) => {
                        const isHovered = hoveredRarityKey === item.key;
                        return (
                          <div
                            key={item.key}
                            onMouseEnter={() => setHoveredRarityKey(item.key)}
                            onMouseLeave={() => setHoveredRarityKey(null)}
                            className={`rounded-md px-2 py-1 transition-colors cursor-default ${
                              isHovered
                                ? 'bg-slate-100 dark:bg-white/[0.06]'
                                : 'hover:bg-slate-50 dark:hover:bg-white/[0.03]'
                            }`}
                          >
                            <div className="flex items-center justify-between text-xs mb-1">
                              <span className="flex items-center gap-2 font-medium text-slate-800 dark:text-slate-200 truncate">
                                <span
                                  aria-hidden="true"
                                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                                  style={{ backgroundColor: item.color }}
                                />
                                <span className="truncate">{item.label}</span>
                              </span>
                              <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300 shrink-0 ml-2">
                                {item.count} · {item.pct}%
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all duration-300"
                                style={{
                                  width: `${Math.max(item.pct, 2)}%`,
                                  backgroundColor: item.color,
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Right Chart: Pokémon Type Distribution + Supertypes */}
              <div className="p-5 sm:p-6 flex flex-col justify-between gap-5">
                <div>
                  <div className="flex items-baseline justify-between gap-2 mb-4">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Tipos de Pokémon na Pasta
                    </h3>
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {stats.pokemonWithTypesCount} Pokémon c/ tipo
                    </span>
                  </div>

                  {stats.typeDistribution.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                      {isEnrichingMeta
                        ? 'Carregando tipagem dos Pokémon…'
                        : 'Nenhum Pokémon com tipo elementar identificado neste filtro.'}
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {stats.typeDistribution.map((item) => {
                        const relWidth = Math.max((item.count / maxTypeCount) * 100, 3);
                        return (
                          <div key={item.key}>
                            <div className="flex items-center justify-between text-xs mb-1">
                              <span className="flex items-center gap-2 font-medium text-slate-800 dark:text-slate-200">
                                <span
                                  aria-hidden="true"
                                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                                  style={{ backgroundColor: item.color }}
                                />
                                <span>{item.label}</span>
                              </span>
                              <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                                {item.count} · {item.pct}%
                              </span>
                            </div>
                            <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all duration-300"
                                style={{
                                  width: `${relWidth}%`,
                                  backgroundColor: item.color,
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Supertypes & Quality Breakdown Strip */}
                <div className="pt-4 border-t border-slate-200 dark:border-white/10 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      Categorias da pasta
                    </span>
                    <span className="text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                      Pokémon {stats.supertypeCounts['Pokémon']} · Treinador{' '}
                      {stats.supertypeCounts['Treinador']} · Energia{' '}
                      {stats.supertypeCounts['Energia']}
                    </span>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        Resumo por qualidade
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {stats.gradedCount} avaliadas
                      </span>
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-7 gap-1.5 text-center">
                      {stats.conditionDistribution.map((cond) => (
                        <button
                          key={cond.key}
                          type="button"
                          onClick={() =>
                            setConditionFilter(
                              conditionFilter === cond.key ? 'all' : cond.key,
                            )
                          }
                          className={`px-2 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                            conditionFilter === cond.key
                              ? 'border-amber-500 bg-amber-400/15 text-slate-900 dark:text-white'
                              : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0D12] text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-white/25'
                          }`}
                        >
                          <div className="text-[11px] font-semibold truncate">
                            {cond.shortLabel}
                          </div>
                          <div className="text-xs font-mono tabular-nums font-bold mt-0.5">
                            {cond.count}
                          </div>
                          {cond.totalBrl > 0 && (
                            <div className="text-[10px] font-mono tabular-nums text-emerald-600 dark:text-emerald-400 truncate mt-0.5">
                              {formatBrlCurrency(cond.totalBrl)}
                            </div>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Section 3: Valuation & Card Quality Ledger Table */}
          <div className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Qualidade e Valor Individual na Pasta
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Escolha a qualidade de cada carta (M, NM, SP/LP, MP, HP ou DM/D) e informe o
                  valor em R$ — use o botão Liga para consultar a carta diretamente na LigaPokémon.
                </p>
              </div>

              {ungradedItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => onBatchSetUngradedAsNm(ungradedItems)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Definir {ungradedItems.length} sem qualidade como NM</span>
                </button>
              )}
            </div>

            {/* Table Filters */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filtrar carta, coleção, número ou raridade…"
                  className="w-full pl-8 pr-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0B0D12] border border-slate-300 dark:border-white/12 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-amber-400 focus:outline-none"
                />
              </div>

              <select
                aria-label="Filtrar por qualidade"
                value={conditionFilter}
                onChange={(e) => setConditionFilter(e.target.value as TableConditionFilter)}
                className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0B0D12] border border-slate-300 dark:border-white/12 text-xs text-slate-900 dark:text-slate-100 focus:border-amber-400 focus:outline-none"
              >
                <option value="all">Todas as qualidades</option>
                <option value="NM">Somente NM (Near Mint)</option>
                <option value="ungraded">Sem qualidade definida</option>
                {CARD_CONDITIONS.filter((c) => c.id !== 'NM').map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Ordenar cartas"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as TableSort)}
                className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0B0D12] border border-slate-300 dark:border-white/12 text-xs text-slate-900 dark:text-slate-100 focus:border-amber-400 focus:outline-none"
              >
                <option value="position">Ordem na Pasta</option>
                <option value="value_desc">Maior Valor (R$)</option>
                <option value="value_asc">Menor Valor (R$)</option>
                <option value="rarity">Raridade</option>
              </select>
            </div>

            {/* Data Table */}
            <div className="border border-slate-200 dark:border-white/10 rounded-xl overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-[#0D1017] border-b border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400 font-medium">
                    <th className="py-2.5 px-3 w-12 font-mono">#</th>
                    <th className="py-2.5 px-3">Carta</th>
                    <th className="py-2.5 px-3 hidden sm:table-cell">Raridade · Tipo</th>
                    <th className="py-2.5 px-3">Qualidade na Pasta</th>
                    <th className="py-2.5 px-3 text-right">Valor (R$)</th>
                    <th className="py-2.5 px-3 text-right">LigaPokémon</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-white/8">
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-8 px-4 text-center text-slate-500 dark:text-slate-400"
                      >
                        Nenhuma carta corresponde aos filtros selecionados.
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map((row) => {
                      const rowKey = `${row.slot.uid}-${row.globalIndex}`;
                      const ligaUrl = getLigaPokemonCardUrl(row.card, row.slot);

                      return (
                        <tr
                          key={rowKey}
                          className="hover:bg-slate-50/80 dark:hover:bg-white/[0.025] transition-colors"
                        >
                          <td className="py-2.5 px-3 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {row.globalIndex + 1}
                          </td>

                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                              {row.card?.images.small ? (
                                <img
                                  src={row.card.images.small}
                                  alt={row.displayName}
                                  referrerPolicy="no-referrer"
                                  className="w-7 h-10 object-cover rounded-xs shrink-0 border border-slate-200 dark:border-white/10"
                                />
                              ) : (
                                <div className="w-7 h-10 rounded-xs bg-slate-100 dark:bg-white/[0.06] shrink-0" />
                              )}
                              <div className="min-w-0">
                                {row.card && onInspectCard ? (
                                  <button
                                    type="button"
                                    onClick={() => onInspectCard(row.card!, row.slot, row.globalIndex)}
                                    className="font-semibold text-slate-900 dark:text-white hover:text-amber-600 dark:hover:text-amber-400 truncate max-w-[190px] block text-left cursor-pointer"
                                  >
                                    {row.displayName}
                                  </button>
                                ) : (
                                  <span className="font-semibold text-slate-900 dark:text-white truncate max-w-[190px] block">
                                    {row.displayName}
                                  </span>
                                )}
                                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate block">
                                  {row.card
                                    ? `${row.card.set.id} #${row.card.number}${
                                        row.card.set.printedTotal > 0
                                          ? `/${row.card.set.printedTotal}`
                                          : ''
                                      }`
                                    : row.slot.rawLine}
                                  {row.slot.isMissing ? ' · Falta' : ''}
                                </span>
                              </div>
                            </div>
                          </td>

                          <td className="py-2.5 px-3 hidden sm:table-cell text-slate-600 dark:text-slate-300">
                            <div className="truncate max-w-[180px]">{row.rarityLabel}</div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {row.supertype === 'Pokémon' && row.types.length > 0
                                ? row.types.join(' / ')
                                : row.supertype}
                            </div>
                          </td>

                          <td className="py-2.5 px-3">
                            <select
                              aria-label={`Qualidade de ${row.displayName}`}
                              value={row.condition ?? ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                onSetCardCondition(
                                  val ? (val as CardCondition) : null,
                                  row.slot,
                                  row.card,
                                );
                              }}
                              className={`px-2 py-1.5 rounded-lg border text-xs font-medium focus:border-amber-400 focus:outline-none cursor-pointer ${
                                row.condition === 'NM'
                                  ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                                  : row.condition
                                  ? 'bg-white dark:bg-[#0B0D12] border-slate-300 dark:border-white/15 text-slate-900 dark:text-white'
                                  : 'bg-slate-50 dark:bg-[#0B0D12] border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              <option value="">Sem definir</option>
                              {CARD_CONDITIONS.map((cond) => (
                                <option key={cond.id} value={cond.id}>
                                  {cond.label}
                                </option>
                              ))}
                            </select>
                          </td>

                          <td className="py-2.5 px-3 text-right">
                            <LigaPriceInput
                              row={row}
                              onSave={(val) => onSetCustomLigaPrice(val, row.slot, row.card)}
                            />
                          </td>

                          <td className="py-2.5 px-3 text-right">
                            <a
                              href={ligaUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-400/20 hover:bg-amber-400 text-amber-800 dark:text-amber-300 hover:text-slate-950 border border-amber-500/30 text-[11px] font-semibold transition-colors whitespace-nowrap"
                              title="Consultar menor preço NM na LigaPokémon"
                            >
                              <span>Liga</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
