import type {
  BinderGridConfig,
  BinderGridSize,
  BinderRecord,
  CardLanguage,
  TrayCardItem,
} from '../types/binder';
import { DEFAULT_BINDER_TEXT } from './binderParser';

export const BINDER_GRID_CONFIGS: Record<BinderGridSize, BinderGridConfig> = {
  '2x2': {
    id: '2x2',
    label: '2×2',
    cols: 2,
    rows: 2,
    slotsPerPage: 4,
    description: 'Compacta (4 por página)',
  },
  '3x3': {
    id: '3x3',
    label: '3×3',
    cols: 3,
    rows: 3,
    slotsPerPage: 9,
    description: 'Padrão (9 por página)',
  },
  '4x3': {
    id: '4x3',
    label: '4×3',
    cols: 4,
    rows: 3,
    slotsPerPage: 12,
    description: 'Master Set (12 por página)',
  },
  '4x4': {
    id: '4x4',
    label: '4×4',
    cols: 4,
    rows: 4,
    slotsPerPage: 16,
    description: 'Jumbo (16 por página)',
  },
};

export const BINDER_GRID_SIZE_LIST: BinderGridConfig[] = [
  BINDER_GRID_CONFIGS['2x2'],
  BINDER_GRID_CONFIGS['3x3'],
  BINDER_GRID_CONFIGS['4x3'],
  BINDER_GRID_CONFIGS['4x4'],
];

const BINDERS_STORAGE_KEY = 'pokevault_binders_v1';
const ACTIVE_BINDER_STORAGE_KEY = 'pokevault_active_binder_v1';
const TRAY_STORAGE_KEY = 'pokevault_tray_v1';
const LEGACY_LIST_STORAGE_KEY = 'pokevault_binder_list_v1';
const LEGACY_LANG_STORAGE_KEY = 'pokevault_binder_lang_v1';

export function isValidGridSize(val: unknown): val is BinderGridSize {
  return val === '2x2' || val === '3x3' || val === '4x3' || val === '4x4';
}

function isValidLang(val: unknown): val is CardLanguage {
  return val === 'pt' || val === 'en' || val === 'es' || val === 'ja';
}

export function createBinderRecord(params: {
  name: string;
  size?: BinderGridSize;
  language?: CardLanguage;
  listText?: string;
}): BinderRecord {
  const now = Date.now();
  return {
    id: `binder-${now}-${Math.random().toString(36).slice(2, 7)}`,
    name: params.name.trim() || 'Nova Binder',
    size: params.size ?? '3x3',
    language: params.language ?? 'pt',
    listText: params.listText ?? '',
    createdAt: now,
    updatedAt: now,
  };
}

export function loadBindersState(): {
  binders: BinderRecord[];
  activeBinderId: string;
} {
  try {
    const rawBinders = localStorage.getItem(BINDERS_STORAGE_KEY);
    const rawActiveId = localStorage.getItem(ACTIVE_BINDER_STORAGE_KEY);

    if (rawBinders) {
      const parsed = JSON.parse(rawBinders) as unknown[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        const validBinders: BinderRecord[] = parsed
          .filter((item): item is BinderRecord => Boolean(item && typeof item === 'object'))
          .map((item, idx) => ({
            id: typeof item.id === 'string' && item.id ? item.id : `binder-${idx}`,
            name: typeof item.name === 'string' && item.name.trim() ? item.name : `Binder ${idx + 1}`,
            size: isValidGridSize(item.size) ? item.size : '3x3',
            language: isValidLang(item.language) ? item.language : 'pt',
            listText: typeof item.listText === 'string' ? item.listText : '',
            createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
            updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : Date.now(),
          }));

        if (validBinders.length > 0) {
          const active =
            validBinders.find((b) => b.id === rawActiveId)?.id ?? validBinders[0].id;
          return { binders: validBinders, activeBinderId: active };
        }
      }
    }
  } catch {
    // fallback to migration / default
  }

  // Migrate legacy single-binder storage if present
  let initialText = DEFAULT_BINDER_TEXT;
  let initialLang: CardLanguage = 'pt';
  try {
    const legacyText = localStorage.getItem(LEGACY_LIST_STORAGE_KEY);
    if (legacyText !== null && legacyText.trim().length > 0) {
      initialText = legacyText;
    }
    const legacyLang = localStorage.getItem(LEGACY_LANG_STORAGE_KEY);
    if (isValidLang(legacyLang)) {
      initialLang = legacyLang;
    }
  } catch {
    // ignore
  }

  const defaultBinder = createBinderRecord({
    name: 'Coleção 151',
    size: '3x3',
    language: initialLang,
    listText: initialText,
  });

  saveBindersState([defaultBinder], defaultBinder.id);
  return { binders: [defaultBinder], activeBinderId: defaultBinder.id };
}

export function saveBindersState(binders: BinderRecord[], activeBinderId: string): void {
  try {
    localStorage.setItem(BINDERS_STORAGE_KEY, JSON.stringify(binders));
    localStorage.setItem(ACTIVE_BINDER_STORAGE_KEY, activeBinderId);
  } catch {
    // ignore storage quota errors
  }
}

export function loadTrayState(): TrayCardItem[] {
  try {
    const raw = localStorage.getItem(TRAY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is TrayCardItem =>
        Boolean(item && typeof item === 'object' && 'uid' in item && 'line' in item),
    );
  } catch {
    return [];
  }
}

export function saveTrayState(items: TrayCardItem[]): void {
  try {
    localStorage.setItem(TRAY_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

const CUSTOMIZATIONS_STORAGE_KEY = 'pokebinder_customizations_v1';

export type BinderCustomizationMap = Record<
  string,
  import('../types/binder').BinderCustomization
>;

export function getCardBorderKey(
  slot?: { cacheKey?: string; rawLine?: string } | null,
  card?: { id?: string } | null,
): string {
  return slot?.cacheKey || card?.id || slot?.rawLine || '';
}

export function resolveCardBorder(
  customization: import('../types/binder').BinderCustomization | undefined,
  slot?: { cacheKey?: string; rawLine?: string } | null,
  card?: { id?: string } | null,
): import('../types/binder').CardBorderTheme {
  const key = getCardBorderKey(slot, card);
  if (key && customization?.cardBorders?.[key]) {
    return customization.cardBorders[key];
  }
  return customization?.borderTheme ?? 'default';
}

export interface CardConditionInfo {
  id: import('../types/binder').CardCondition;
  shortLabel: string;
  label: string;
  description: string;
}

export const CARD_CONDITIONS: CardConditionInfo[] = [
  {
    id: 'M',
    shortLabel: 'M',
    label: 'M (Mint)',
    description: 'Mint — Perfeita, sem marcas',
  },
  {
    id: 'NM',
    shortLabel: 'NM',
    label: 'NM (Near Mint)',
    description: 'Near Mint — Quase perfeita (base de avaliação)',
  },
  {
    id: 'SP',
    shortLabel: 'SP / LP',
    label: 'SP / LP (Slightly / Lightly Played)',
    description: 'Slightly / Lightly Played — Leve desgaste',
  },
  {
    id: 'MP',
    shortLabel: 'MP',
    label: 'MP (Moderately Played)',
    description: 'Moderately Played — Desgaste moderado',
  },
  {
    id: 'HP',
    shortLabel: 'HP',
    label: 'HP (Heavily Played)',
    description: 'Heavily Played — Muito jogada',
  },
  {
    id: 'DM',
    shortLabel: 'DM / D',
    label: 'DM / D (Damaged)',
    description: 'Damaged — Danificada',
  },
];

export function resolveCardCondition(
  customization: import('../types/binder').BinderCustomization | undefined,
  slot?: { cacheKey?: string; rawLine?: string } | null,
  card?: { id?: string } | null,
): import('../types/binder').CardCondition | null {
  const key = getCardBorderKey(slot, card);
  if (key && customization?.cardConditions?.[key]) {
    return customization.cardConditions[key];
  }
  return null;
}

export function resolveCustomLigaPrice(
  customization: import('../types/binder').BinderCustomization | undefined,
  slot?: { cacheKey?: string; rawLine?: string } | null,
  card?: { id?: string } | null,
): number | null {
  const key = getCardBorderKey(slot, card);
  const val = key ? customization?.customLigaPrices?.[key] : undefined;
  return typeof val === 'number' && Number.isFinite(val) && val >= 0 ? val : null;
}

export function loadBinderCustomizations(): BinderCustomizationMap {
  try {
    const raw = localStorage.getItem(CUSTOMIZATIONS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as BinderCustomizationMap;
  } catch {
    return {};
  }
}

export function saveBinderCustomizations(map: BinderCustomizationMap): void {
  try {
    localStorage.setItem(CUSTOMIZATIONS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}
