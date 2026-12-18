import type { CardLanguage } from '../types/binder';

export type CanonicalRarityKey =
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'rare_holo'
  | 'double_rare'
  | 'ultra_rare'
  | 'illustration_rare'
  | 'special_illustration_rare'
  | 'hyper_rare'
  | 'secret_rare'
  | 'ace_spec'
  | 'shiny_rare'
  | 'shiny_ultra_rare'
  | 'shiny_v'
  | 'shiny_vmax'
  | 'radiant_rare'
  | 'amazing_rare'
  | 'holo_v'
  | 'holo_vmax'
  | 'holo_vstar'
  | 'holo_ex'
  | 'holo_gx'
  | 'holo_lvx'
  | 'prime'
  | 'legend'
  | 'break'
  | 'full_art_trainer'
  | 'promo'
  | 'classic_collection'
  | 'black_white_rare'
  | 'mega_hyper_rare'
  | 'mega_attack_rare'
  | 'basic_energy';

const GARBAGE_RARITIES = new Set([
  '',
  'none',
  'null',
  'undefined',
  'unknown',
  'sem raridade',
  'n/a',
  '-',
]);

export function sanitizeRawRarity(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed || GARBAGE_RARITIES.has(trimmed.toLowerCase())) {
    return undefined;
  }
  return trimmed;
}

function normKey(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9.\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const ALIAS_TO_CANONICAL: Record<string, CanonicalRarityKey> = {
  common: 'common',
  comum: 'common',
  'one diamond': 'common',

  uncommon: 'uncommon',
  incomum: 'uncommon',
  'two diamond': 'uncommon',

  rare: 'rare',
  rara: 'rare',
  'three diamond': 'rare',

  'rare holo': 'rare_holo',
  'holo rare': 'rare_holo',
  'rara holo': 'rare_holo',
  'holo rara': 'rare_holo',
  'four diamond': 'double_rare',

  'double rare': 'double_rare',
  'rara dupla': 'double_rare',
  'dupla rara': 'double_rare',

  'ultra rare': 'ultra_rare',
  'ultra rara': 'ultra_rare',
  'rare ultra': 'ultra_rare',

  'illustration rare': 'illustration_rare',
  'ilustracao rara': 'illustration_rare',
  'one star': 'illustration_rare',

  'special illustration rare': 'special_illustration_rare',
  'ilustracao rara especial': 'special_illustration_rare',
  'two star': 'special_illustration_rare',

  'hyper rare': 'hyper_rare',
  'hiper rara': 'hyper_rare',
  'rare rainbow': 'hyper_rare',
  'three star': 'hyper_rare',
  crown: 'hyper_rare',

  'rare secret': 'secret_rare',
  'secret rare': 'secret_rare',
  'rare secreta': 'secret_rare',
  'rara secreta': 'secret_rare',

  'ace spec rare': 'ace_spec',
  'ace spec raro': 'ace_spec',
  'ace spec rara': 'ace_spec',

  'shiny rare': 'shiny_rare',
  'shiny rara': 'shiny_rare',
  'rare shiny': 'shiny_rare',
  'one shiny': 'shiny_rare',

  'shiny ultra rare': 'shiny_ultra_rare',
  'brilhante ultra rara': 'shiny_ultra_rare',
  'shiny ultra rara': 'shiny_ultra_rare',
  'rare shiny gx': 'shiny_ultra_rare',
  'two shiny': 'shiny_ultra_rare',

  'shiny rare v': 'shiny_v',
  'shiny rara v': 'shiny_v',

  'shiny rare vmax': 'shiny_vmax',
  'shiny rara vmax': 'shiny_vmax',

  'radiant rare': 'radiant_rare',
  'rara radiante': 'radiant_rare',

  'amazing rare': 'amazing_rare',
  'raras incriveis': 'amazing_rare',
  'rara incrivel': 'amazing_rare',

  'holo rare v': 'holo_v',
  'rare holo v': 'holo_v',
  'rara holo v': 'holo_v',

  'holo rare vmax': 'holo_vmax',
  'rare holo vmax': 'holo_vmax',
  'rara holo vmax': 'holo_vmax',

  'holo rare vstar': 'holo_vstar',
  'rare holo vstar': 'holo_vstar',
  'rara holo vstar': 'holo_vstar',

  'rare holo ex': 'holo_ex',
  'rare holo gx': 'holo_gx',
  'rare holo lv.x': 'holo_lvx',
  'rare prime': 'prime',
  legend: 'legend',
  'rare break': 'break',

  'full art trainer': 'full_art_trainer',
  'arte completa de treinador': 'full_art_trainer',

  promo: 'promo',
  'black star promo': 'promo',

  'classic collection': 'classic_collection',
  'colecao classica': 'classic_collection',

  'black white rare': 'black_white_rare',
  'rara preto e branco': 'black_white_rare',

  'mega hyper rare': 'mega_hyper_rare',
  'mega hiper raro': 'mega_hyper_rare',
  'mega hiper rara': 'mega_hyper_rare',

  'mega attack rare': 'mega_attack_rare',

  'basic energy': 'basic_energy',
  'energia basica': 'basic_energy',
};

const CANONICAL_TO_PT: Record<CanonicalRarityKey, string> = {
  common: 'Comum',
  uncommon: 'Incomum',
  rare: 'Rara',
  rare_holo: 'Rara Holo',
  double_rare: 'Rara Dupla',
  ultra_rare: 'Ultra Rara',
  illustration_rare: 'Ilustração Rara',
  special_illustration_rare: 'Ilustração Rara Especial',
  hyper_rare: 'Hiper Rara',
  secret_rare: 'Rara Secreta',
  ace_spec: 'ACE SPEC Rara',
  shiny_rare: 'Shiny Rara',
  shiny_ultra_rare: 'Shiny Ultra Rara',
  shiny_v: 'Shiny Rara V',
  shiny_vmax: 'Shiny Rara VMAX',
  radiant_rare: 'Rara Radiante',
  amazing_rare: 'Rara Incrível',
  holo_v: 'Rara Holo V',
  holo_vmax: 'Rara Holo VMAX',
  holo_vstar: 'Rara Holo VSTAR',
  holo_ex: 'Rara Holo EX',
  holo_gx: 'Rara Holo GX',
  holo_lvx: 'Rara Holo LV.X',
  prime: 'Rara PRIME',
  legend: 'LEGEND',
  break: 'Rara BREAK',
  full_art_trainer: 'Treinador Full Art',
  promo: 'Promo',
  classic_collection: 'Coleção Clássica',
  black_white_rare: 'Rara Preto & Branco',
  mega_hyper_rare: 'Mega Hiper Rara',
  mega_attack_rare: 'Mega Attack Rare',
  basic_energy: 'Energia Básica',
};

const CANONICAL_TO_EN: Record<CanonicalRarityKey, string> = {
  common: 'Common',
  uncommon: 'Uncommon',
  rare: 'Rare',
  rare_holo: 'Rare Holo',
  double_rare: 'Double Rare',
  ultra_rare: 'Ultra Rare',
  illustration_rare: 'Illustration Rare',
  special_illustration_rare: 'Special Illustration Rare',
  hyper_rare: 'Hyper Rare',
  secret_rare: 'Secret Rare',
  ace_spec: 'ACE SPEC Rare',
  shiny_rare: 'Shiny Rare',
  shiny_ultra_rare: 'Shiny Ultra Rare',
  shiny_v: 'Shiny Rare V',
  shiny_vmax: 'Shiny Rare VMAX',
  radiant_rare: 'Radiant Rare',
  amazing_rare: 'Amazing Rare',
  holo_v: 'Holo Rare V',
  holo_vmax: 'Holo Rare VMAX',
  holo_vstar: 'Holo Rare VSTAR',
  holo_ex: 'Rare Holo EX',
  holo_gx: 'Rare Holo GX',
  holo_lvx: 'Rare Holo LV.X',
  prime: 'Rare PRIME',
  legend: 'LEGEND',
  break: 'Rare BREAK',
  full_art_trainer: 'Full Art Trainer',
  promo: 'Promo',
  classic_collection: 'Classic Collection',
  black_white_rare: 'Black White Rare',
  mega_hyper_rare: 'Mega Hyper Rare',
  mega_attack_rare: 'Mega Attack Rare',
  basic_energy: 'Basic Energy',
};

// TCGdex EN query string mapping (note TCGdex uses lowercase 'rare' on some SV rarities)
const CANONICAL_TO_TCGDEX_EN: Record<CanonicalRarityKey, string> = {
  ...CANONICAL_TO_EN,
  rare_holo: 'Rare Holo',
  double_rare: 'Double rare',
  illustration_rare: 'Illustration rare',
  special_illustration_rare: 'Special illustration rare',
  hyper_rare: 'Hyper rare',
  shiny_rare: 'Shiny rare',
  shiny_v: 'Shiny rare V',
  shiny_vmax: 'Shiny rare VMAX',
};

export function toCanonicalRarity(raw?: string): CanonicalRarityKey | null {
  const clean = sanitizeRawRarity(raw);
  if (!clean) return null;
  const k = normKey(clean);
  return ALIAS_TO_CANONICAL[k] ?? null;
}

export function mapRarityToTcgdexEn(raw?: string): string {
  const clean = sanitizeRawRarity(raw);
  if (!clean) return '';
  const canonical = toCanonicalRarity(clean);
  if (canonical) return CANONICAL_TO_TCGDEX_EN[canonical];
  return clean;
}

export function matchesRarityFilter(cardRarity: string | undefined, selectedFilter: string): boolean {
  if (!selectedFilter) return true;
  const cleanCard = sanitizeRawRarity(cardRarity);
  if (!cleanCard) return false;
  const cardCanon = toCanonicalRarity(cleanCard);
  const filterCanon = toCanonicalRarity(selectedFilter);
  if (cardCanon && filterCanon) {
    return cardCanon === filterCanon;
  }
  return normKey(cleanCard) === normKey(selectedFilter);
}

/**
 * Picks the most accurate rarity across TCGdex & pokemon-tcg-data.
 * Fixes known TCGdex classic-era misclassifications (e.g. Base Set Charizard marked 'Rare' instead of 'Rare Holo')
 * and avoids losing rarity on Basic Energy / missing PT records.
 */
export function pickBestRarity(
  primaryRarity?: string,
  authoritativeRarity?: string,
  supertype?: string,
  cardName?: string,
): string | undefined {
  const pClean = sanitizeRawRarity(primaryRarity);
  const aClean = sanitizeRawRarity(authoritativeRarity);

  if (!pClean && aClean) return aClean;
  if (pClean && !aClean) return pClean;

  if (pClean && aClean) {
    const pCanon = toCanonicalRarity(pClean);
    const aCanon = toCanonicalRarity(aClean);

    // Prefer more specific rarity when TCGdex only gave generic 'Rare' / 'Common'
    if (pCanon === 'rare' && aCanon && aCanon !== 'rare' && aCanon !== 'common' && aCanon !== 'uncommon') {
      return aClean;
    }
    if (pCanon === 'common' && aCanon && aCanon !== 'common') {
      return aClean;
    }
    return pClean;
  }

  // Fallback for classic Basic Energy cards where API omits rarity
  const n = (cardName ?? '').toLowerCase();
  const s = (supertype ?? '').toLowerCase();
  if (
    s.includes('energy') ||
    s.includes('energia') ||
    (/\b(basic\s+)?(grass|fire|water|lightning|psychic|fighting|darkness|metal|fairy)\s+energy\b/i.test(n)) ||
    (/\benergia\s+(basica|básica|de\s+)/i.test(n))
  ) {
    return 'Basic Energy';
  }

  return undefined;
}

export function formatRarityLabel(
  rawRarity: string | undefined,
  lang: CardLanguage = 'pt',
): string | undefined {
  const clean = sanitizeRawRarity(rawRarity);
  if (!clean) return undefined;
  const canonical = toCanonicalRarity(clean);
  if (!canonical) return clean;
  if (lang === 'en') return CANONICAL_TO_EN[canonical];
  return CANONICAL_TO_PT[canonical];
}

export type RarityShineTier = 'none' | 'rare' | 'holo';

const NON_SHINING_CANONICAL = new Set<CanonicalRarityKey>([
  'common',
  'uncommon',
  'basic_energy',
]);

export function getRarityShineTier(rawRarity?: string): RarityShineTier {
  const clean = sanitizeRawRarity(rawRarity);
  if (!clean) return 'none';
  const canonical = toCanonicalRarity(clean);
  if (canonical) {
    if (NON_SHINING_CANONICAL.has(canonical)) return 'none';
    if (canonical === 'rare') return 'rare';
    return 'holo';
  }
  const lower = clean.toLowerCase();
  if (
    lower === 'common' ||
    lower === 'comum' ||
    lower === 'uncommon' ||
    lower === 'incomum' ||
    lower === 'basic energy' ||
    lower === 'energia básica' ||
    lower === 'energia basica'
  ) {
    return 'none';
  }
  return 'holo';
}
