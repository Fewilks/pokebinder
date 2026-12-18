export type CardLanguage = 'en' | 'pt' | 'es' | 'ja';

export interface PokemonCardData {
  id: string;
  name: string;
  number: string;
  rarity?: string;
  artist?: string;
  supertype?: string;
  subtypes?: string[];
  hp?: string;
  types?: string[];
  nationalPokedexNumbers?: number[];
  language?: CardLanguage;
  set: {
    id: string;
    name: string;
    series: string;
    printedTotal: number;
    releaseDate?: string;
  };
  images: {
    small: string;
    large: string;
  };
  fallbackImages?: string[];
  source?: 'pokemon-tcg-data' | 'tcgdex' | 'pokemontcg-api' | 'pokedex';
  tcgplayer?: {
    url?: string;
  };
}

export type SlotKind = 'card' | 'empty';

export interface BinderSlot {
  /** Deterministic unique key for React rendering & drag tracking */
  uid: string;
  kind: SlotKind;
  /** Original normalized text line (without [FALTA] if owned, or with [FALTA] if missing) */
  rawLine: string;
  /** Canonical search key used for API lookup & cache */
  cacheKey: string;
  /** Set ID if specified (e.g. sv3pt5, base1) */
  setId?: string;
  /** Card number if specified (e.g. 1, 4, TG01) */
  cardNumber?: string;
  /** Card name if searched by name */
  cardName?: string;
  /** Whether the collector is missing this card */
  isMissing: boolean;
}

export type CardFetchStatus = 'idle' | 'loading' | 'success' | 'not_found' | 'error';

export interface CachedCardEntry {
  status: 'success' | 'not_found';
  card: PokemonCardData | null;
  cachedAt: number;
}

export type BinderFilter = 'all' | 'owned' | 'missing';

export type BinderGridSize = '2x2' | '3x3' | '4x3' | '4x4';

export interface BinderGridConfig {
  id: BinderGridSize;
  label: string;
  cols: number;
  rows: number;
  slotsPerPage: number;
  description: string;
}

export interface BinderRecord {
  id: string;
  name: string;
  size: BinderGridSize;
  language: CardLanguage;
  listText: string;
  createdAt: number;
  updatedAt: number;
}

export type ThemeMode = 'dark' | 'light';

export type CardBorderTheme = 'default' | 'yellow' | 'gray';

export type CardCondition = 'M' | 'NM' | 'SP' | 'MP' | 'HP' | 'DM';

export interface BinderCustomization {
  coverImage?: string;
  borderTheme?: CardBorderTheme;
  cardBorders?: Record<string, CardBorderTheme>;
  cardConditions?: Record<string, CardCondition>;
  customLigaPrices?: Record<string, number>;
}

export type CardCategory = '' | 'Pokemon' | 'Trainer' | 'Energy';

export interface CatalogSearchParams {
  query: string;
  setId: string;
  rarity: string;
  category?: CardCategory;
  lang: CardLanguage;
}

export interface TrayCardItem {
  uid: string;
  line: string;
  cacheKey: string;
  isMissing: boolean;
  card: PokemonCardData | null;
}
