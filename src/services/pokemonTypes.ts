import type {
  BinderCustomization,
  BinderSlot,
  CardCondition,
  PokemonCardData,
} from '../types/binder';
import { formatRarityLabel, toCanonicalRarity } from './rarityUtils';
import {
  CARD_CONDITIONS,
  resolveCardCondition,
  resolveCustomLigaPrice,
} from '../utils/binderStorage';
import type { CardMetadataEnrichment } from './cardPricing';

export type NormalizedPokemonType =
  | 'Fogo'
  | 'Água'
  | 'Planta'
  | 'Elétrico'
  | 'Psíquico'
  | 'Lutador'
  | 'Sombrio'
  | 'Metálico'
  | 'Dragão'
  | 'Fada'
  | 'Incolor';

export interface TypeVisualStyle {
  key: NormalizedPokemonType;
  color: string;
}

export const POKEMON_TYPE_STYLES: Record<NormalizedPokemonType, TypeVisualStyle> = {
  Fogo: { key: 'Fogo', color: '#EF4444' },
  'Água': { key: 'Água', color: '#3B82F6' },
  Planta: { key: 'Planta', color: '#10B981' },
  'Elétrico': { key: 'Elétrico', color: '#F59E0B' },
  'Psíquico': { key: 'Psíquico', color: '#A855F7' },
  Lutador: { key: 'Lutador', color: '#EA580C' },
  Sombrio: { key: 'Sombrio', color: '#475569' },
  'Metálico': { key: 'Metálico', color: '#64748B' },
  'Dragão': { key: 'Dragão', color: '#C28E1A' },
  Fada: { key: 'Fada', color: '#EC4899' },
  Incolor: { key: 'Incolor', color: '#94A3B8' },
};

const RAW_TYPE_MAP: Record<string, NormalizedPokemonType> = {
  fire: 'Fogo',
  water: 'Água',
  grass: 'Planta',
  lightning: 'Elétrico',
  electric: 'Elétrico',
  psychic: 'Psíquico',
  fighting: 'Lutador',
  darkness: 'Sombrio',
  dark: 'Sombrio',
  metal: 'Metálico',
  steel: 'Metálico',
  dragon: 'Dragão',
  fairy: 'Fada',
  colorless: 'Incolor',
  normal: 'Incolor',
  bug: 'Planta',
  ice: 'Água',
  poison: 'Psíquico',
  ghost: 'Psíquico',
  rock: 'Lutador',
  ground: 'Lutador',
  flying: 'Incolor',
  fogo: 'Fogo',
  fuego: 'Fogo',
  feu: 'Fogo',
  agua: 'Água',
  eau: 'Água',
  planta: 'Planta',
  grama: 'Planta',
  plante: 'Planta',
  eletrico: 'Elétrico',
  elétrico: 'Elétrico',
  rayo: 'Elétrico',
  electrique: 'Elétrico',
  psiquico: 'Psíquico',
  psíquico: 'Psíquico',
  lutador: 'Lutador',
  luta: 'Lutador',
  lucha: 'Lutador',
  combat: 'Lutador',
  sombrio: 'Sombrio',
  noturno: 'Sombrio',
  oscuridad: 'Sombrio',
  obscurite: 'Sombrio',
  metalico: 'Metálico',
  metálico: 'Metálico',
  metalica: 'Metálico',
  acero: 'Metálico',
  dragao: 'Dragão',
  dragão: 'Dragão',
  fada: 'Fada',
  hada: 'Fada',
  incolor: 'Incolor',
  incoloro: 'Incolor',
};

export function normalizePokemonType(raw: string): NormalizedPokemonType {
  const clean = raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return RAW_TYPE_MAP[clean] ?? 'Incolor';
}

export type NormalizedSupertype = 'Pokémon' | 'Treinador' | 'Energia';

export function normalizeCardSupertype(
  card: PokemonCardData | null,
  enrichedSupertype?: string,
): NormalizedSupertype {
  const raw = (card?.supertype || enrichedSupertype || '').toLowerCase();
  if (
    raw.includes('trainer') ||
    raw.includes('treinador') ||
    raw.includes('entrenador') ||
    raw.includes('dresseur')
  ) {
    return 'Treinador';
  }
  if (raw.includes('energy') || raw.includes('energia') || raw.includes('energie')) {
    return 'Energia';
  }
  return 'Pokémon';
}

export function getRarityChartColor(label: string): string {
  const canon = toCanonicalRarity(label);
  switch (canon) {
    case 'common':
      return '#64748B';
    case 'uncommon':
      return '#0EA5E9';
    case 'rare':
      return '#10B981';
    case 'rare_holo':
      return '#14B8A6';
    case 'double_rare':
    case 'holo_v':
    case 'holo_ex':
      return '#6366F1';
    case 'ultra_rare':
    case 'full_art_trainer':
    case 'holo_vmax':
    case 'holo_vstar':
    case 'holo_gx':
      return '#8B5CF6';
    case 'illustration_rare':
      return '#F59E0B';
    case 'special_illustration_rare':
      return '#EC4899';
    case 'hyper_rare':
    case 'secret_rare':
    case 'mega_hyper_rare':
      return '#EAB308';
    case 'ace_spec':
      return '#F43F5E';
    case 'shiny_rare':
    case 'shiny_ultra_rare':
    case 'shiny_v':
    case 'shiny_vmax':
      return '#06B6D4';
    case 'radiant_rare':
    case 'amazing_rare':
      return '#D946EF';
    case 'promo':
      return '#F97316';
    case 'basic_energy':
      return '#94A3B8';
    default:
      return '#78716C';
  }
}

export interface DistributionDatum {
  key: string;
  label: string;
  count: number;
  pct: number;
  color: string;
}

export interface CardValuationRow {
  slot: BinderSlot;
  globalIndex: number;
  card: PokemonCardData | null;
  displayName: string;
  rarityLabel: string;
  supertype: NormalizedSupertype;
  types: NormalizedPokemonType[];
  condition: CardCondition | null;
  ligaPriceBrl: number | null;
}

export interface BinderStatsSummary {
  scopedTotal: number;
  ownedCount: number;
  missingCount: number;
  identifiedCount: number;
  rarityDistribution: DistributionDatum[];
  typeDistribution: DistributionDatum[];
  pokemonWithTypesCount: number;
  supertypeCounts: Record<NormalizedSupertype, number>;
  conditionDistribution: Array<{
    key: CardCondition | 'ungraded';
    label: string;
    shortLabel: string;
    count: number;
    pct: number;
    totalBrl: number;
  }>;
  gradedCount: number;
  // Total & average across all cards with user-entered value (any chosen quality)
  valuedCount: number;
  valuedTotalBrl: number;
  valuedAvgBrl: number | null;
  // NM-only breakdown
  strictNmCount: number;
  strictNmPricedCount: number;
  strictNmTotalBrl: number;
  strictNmAvgBrl: number | null;
  rows: CardValuationRow[];
}

export function computeBinderStats(params: {
  slots: BinderSlot[];
  scope: 'owned' | 'all';
  customization?: BinderCustomization;
  getSlotCard: (slot: BinderSlot) => PokemonCardData | null;
  getMetadata: (card: PokemonCardData | null, slot: BinderSlot) => CardMetadataEnrichment | null;
}): BinderStatsSummary {
  const { slots, scope, customization, getSlotCard, getMetadata } = params;

  let ownedCount = 0;
  let missingCount = 0;
  const scopedEntries: Array<{ slot: BinderSlot; globalIndex: number }> = [];

  slots.forEach((slot, globalIndex) => {
    if (slot.kind !== 'card') return;
    if (slot.isMissing) {
      missingCount++;
    } else {
      ownedCount++;
    }
    if (scope === 'all' || !slot.isMissing) {
      scopedEntries.push({ slot, globalIndex });
    }
  });

  const rarityMap = new Map<string, number>();
  const typeMap = new Map<NormalizedPokemonType, number>();
  const supertypeCounts: Record<NormalizedSupertype, number> = {
    Pokémon: 0,
    Treinador: 0,
    Energia: 0,
  };
  const conditionCounts: Record<CardCondition | 'ungraded', number> = {
    M: 0,
    NM: 0,
    SP: 0,
    MP: 0,
    HP: 0,
    DM: 0,
    ungraded: 0,
  };
  const conditionTotalsBrl: Record<CardCondition | 'ungraded', number> = {
    M: 0,
    NM: 0,
    SP: 0,
    MP: 0,
    HP: 0,
    DM: 0,
    ungraded: 0,
  };

  let identifiedCount = 0;
  let pokemonWithTypesCount = 0;
  let strictNmCount = 0;
  let strictNmPricedCount = 0;
  let strictNmTotalBrl = 0;
  let valuedCount = 0;
  let valuedTotalBrl = 0;

  const rows: CardValuationRow[] = [];

  for (const { slot, globalIndex } of scopedEntries) {
    const card = getSlotCard(slot);
    const meta = getMetadata(card, slot);

    if (card) identifiedCount++;

    const rawRarity = card?.rarity || meta?.enrichedRarity;
    const rarityLabel =
      (rawRarity ? formatRarityLabel(rawRarity, 'pt') ?? rawRarity : null) ?? 'Sem raridade';

    if (card || rawRarity) {
      rarityMap.set(rarityLabel, (rarityMap.get(rarityLabel) ?? 0) + 1);
    }

    const supertype = normalizeCardSupertype(card, meta?.enrichedSupertype);
    if (card) {
      supertypeCounts[supertype]++;
    }

    const rawTypes =
      card?.types && card.types.length > 0 ? card.types : meta?.enrichedTypes ?? [];

    const normalizedTypes = Array.from(new Set(rawTypes.map((t) => normalizePokemonType(t))));

    if (supertype === 'Pokémon' && normalizedTypes.length > 0) {
      pokemonWithTypesCount++;
      for (const t of normalizedTypes) {
        typeMap.set(t, (typeMap.get(t) ?? 0) + 1);
      }
    }

    const condition = resolveCardCondition(customization, slot, card);
    const condBucket: CardCondition | 'ungraded' = condition ?? 'ungraded';
    conditionCounts[condBucket]++;

    const ligaPriceBrl = resolveCustomLigaPrice(customization, slot, card);
    if (ligaPriceBrl !== null) {
      valuedCount++;
      valuedTotalBrl += ligaPriceBrl;
      conditionTotalsBrl[condBucket] += ligaPriceBrl;
    }

    if (condition === 'NM') {
      strictNmCount++;
      if (ligaPriceBrl !== null) {
        strictNmPricedCount++;
        strictNmTotalBrl += ligaPriceBrl;
      }
    }

    const displayName =
      card?.name ||
      slot.cardName ||
      `${slot.setId?.toUpperCase() ?? ''} #${slot.cardNumber ?? ''}`.trim() ||
      `Carta #${globalIndex + 1}`;

    rows.push({
      slot,
      globalIndex,
      card,
      displayName,
      rarityLabel,
      supertype,
      types: normalizedTypes,
      condition,
      ligaPriceBrl,
    });
  }

  const rarityTotal = Array.from(rarityMap.values()).reduce((sum, n) => sum + n, 0) || 1;
  const rarityDistribution: DistributionDatum[] = Array.from(rarityMap.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([label, count]) => ({
      key: label,
      label,
      count,
      pct: Math.round((count / rarityTotal) * 1000) / 10,
      color: getRarityChartColor(label),
    }));

  const typeTotal = Array.from(typeMap.values()).reduce((sum, n) => sum + n, 0) || 1;
  const typeDistribution: DistributionDatum[] = Array.from(typeMap.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([typeKey, count]) => ({
      key: typeKey,
      label: typeKey,
      count,
      pct: Math.round((count / typeTotal) * 1000) / 10,
      color: POKEMON_TYPE_STYLES[typeKey].color,
    }));

  const scopedTotal = scopedEntries.length;
  const denom = scopedTotal || 1;
  const conditionDistribution = [
    ...CARD_CONDITIONS.map((c) => ({
      key: c.id as CardCondition | 'ungraded',
      label: c.label,
      shortLabel: c.shortLabel,
      count: conditionCounts[c.id],
      pct: Math.round((conditionCounts[c.id] / denom) * 1000) / 10,
      totalBrl: conditionTotalsBrl[c.id],
    })),
    {
      key: 'ungraded' as const,
      label: 'Sem qualidade definida',
      shortLabel: 'Sem definir',
      count: conditionCounts.ungraded,
      pct: Math.round((conditionCounts.ungraded / denom) * 1000) / 10,
      totalBrl: conditionTotalsBrl.ungraded,
    },
  ];

  const gradedCount = scopedTotal - conditionCounts.ungraded;

  return {
    scopedTotal,
    ownedCount,
    missingCount,
    identifiedCount,
    rarityDistribution,
    typeDistribution,
    pokemonWithTypesCount,
    supertypeCounts,
    conditionDistribution,
    gradedCount,
    valuedCount,
    valuedTotalBrl,
    valuedAvgBrl: valuedCount > 0 ? valuedTotalBrl / valuedCount : null,
    strictNmCount,
    strictNmPricedCount,
    strictNmTotalBrl,
    strictNmAvgBrl: strictNmPricedCount > 0 ? strictNmTotalBrl / strictNmPricedCount : null,
    rows,
  };
}
