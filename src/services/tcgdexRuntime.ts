// ============================================================================
// tcgdexRuntime.ts — Cliente da API TCGdex com cache em 2 níveis
//
// Endpoints usados:
//   - https://api.tcgdex.net/v2/{lang}/sets
//   - https://api.tcgdex.net/v2/{lang}/sets/{setId}
//   - https://api.tcgdex.net/v2/{lang}/rarities
//   - https://api.tcgdex.net/v2/{lang}/cards
//   - https://api.tcgdex.net/v2/{lang}/cards/{cardId}
// ============================================================================

import type { CardLanguage } from '../types/binder';

const API_BASE = 'https://api.tcgdex.net/v2';

export interface TcgdexCardBrief {
  id: string; // "sv03-125"
  localId: string; // "125"
  name: string; // "Charizard ex"
  image?: string; // "https://assets.tcgdex.net/pt/sv/sv03/125"
}

export interface TcgdexSetSummary {
  id: string;
  name: string;
  logo?: string;
  symbol?: string;
  cardCount?: { official?: number; total?: number };
}

export interface TcgdexSetDetail {
  id: string; // "sv03"
  name: string; // "Obsidian Flames"
  cardCount?: { official?: number; total?: number };
  cards: TcgdexCardBrief[];
}

export interface TcgdexCardDetail {
  id: string;
  localId: string;
  name: string;
  image?: string;
  rarity?: string;
  illustrator?: string;
  category?: string;
  hp?: number;
  types?: string[];
  dexId?: number[];
  set?: {
    id: string;
    name: string;
    cardCount?: { official?: number; total?: number };
  };
}

const memSetCache = new Map<string, TcgdexSetDetail | null>();
const inflightSet = new Map<string, Promise<TcgdexSetDetail | null>>();
const memSetsListCache = new Map<string, TcgdexSetSummary[]>();
const inflightSetsList = new Map<string, Promise<TcgdexSetSummary[]>>();
const memRaritiesCache = new Map<string, string[]>();
const inflightRarities = new Map<string, Promise<string[]>>();
const memCardDetailCache = new Map<string, TcgdexCardDetail | null>();
const inflightCardDetail = new Map<string, Promise<TcgdexCardDetail | null>>();

const LS_PREFIX = 'tcgdex:';
const LS_SET_PREFIX = 'tcgdex:set:';
const LS_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 dias

function loadFromLS<T>(fullKey: string): T | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(fullKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ts: number; data: T };
    if (Date.now() - parsed.ts > LS_TTL_MS) {
      localStorage.removeItem(fullKey);
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

function saveToLS<T>(fullKey: string, data: T): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(fullKey, JSON.stringify({ ts: Date.now(), data }));
  } catch {
    // quota — ignora
  }
}

export function normalizeCardLookup(s: string): string {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function fetchTcgdexSetsList(
  lang: CardLanguage = 'en',
): Promise<TcgdexSetSummary[]> {
  if (memSetsListCache.has(lang)) return memSetsListCache.get(lang)!;
  if (inflightSetsList.has(lang)) return inflightSetsList.get(lang)!;

  const lsKey = `${LS_PREFIX}sets-list:${lang}`;
  const cached = loadFromLS<TcgdexSetSummary[]>(lsKey);
  if (cached && cached.length > 0) {
    memSetsListCache.set(lang, cached);
    return cached;
  }

  const promise = (async (): Promise<TcgdexSetSummary[]> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const r = await fetch(`${API_BASE}/${lang}/sets`, { signal: controller.signal });
      if (!r.ok) return [];
      const json = (await r.json()) as TcgdexSetSummary[];
      if (!Array.isArray(json)) return [];
      // Newest sets appear at the end of TCGdex list -> reverse for collector convenience
      const reversed = [...json].reverse();
      memSetsListCache.set(lang, reversed);
      saveToLS(lsKey, reversed);
      return reversed;
    } catch {
      return [];
    } finally {
      clearTimeout(timer);
      inflightSetsList.delete(lang);
    }
  })();

  inflightSetsList.set(lang, promise);
  return promise;
}

export async function fetchTcgdexRarities(lang: CardLanguage = 'en'): Promise<string[]> {
  if (memRaritiesCache.has(lang)) return memRaritiesCache.get(lang)!;
  if (inflightRarities.has(lang)) return inflightRarities.get(lang)!;

  const lsKey = `${LS_PREFIX}rarities:${lang}`;
  const cached = loadFromLS<string[]>(lsKey);
  if (cached && cached.length > 0) {
    memRaritiesCache.set(lang, cached);
    return cached;
  }

  const promise = (async (): Promise<string[]> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    try {
      const r = await fetch(`${API_BASE}/${lang}/rarities`, { signal: controller.signal });
      if (!r.ok) return [];
      const json = (await r.json()) as string[];
      if (!Array.isArray(json)) return [];
      const cleaned = json.filter((item) => item && item !== 'None');
      memRaritiesCache.set(lang, cleaned);
      saveToLS(lsKey, cleaned);
      return cleaned;
    } catch {
      return [];
    } finally {
      clearTimeout(timer);
      inflightRarities.delete(lang);
    }
  })();

  inflightRarities.set(lang, promise);
  return promise;
}

export async function fetchTcgdexSet(
  setId: string,
  lang: CardLanguage = 'en',
): Promise<TcgdexSetDetail | null> {
  const key = `${lang}:${setId}`;

  if (memSetCache.has(key)) return memSetCache.get(key) ?? null;
  if (inflightSet.has(key)) return inflightSet.get(key)!;

  const cached = loadFromLS<TcgdexSetDetail | null>(LS_SET_PREFIX + key);
  if (cached) {
    memSetCache.set(key, cached);
    return cached;
  }

  const promise = (async (): Promise<TcgdexSetDetail | null> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    try {
      const r = await fetch(`${API_BASE}/${lang}/sets/${encodeURIComponent(setId)}`, {
        signal: controller.signal,
      });
      if (!r.ok) {
        if (r.status === 404) {
          memSetCache.set(key, null);
          saveToLS(LS_SET_PREFIX + key, null);
        }
        return null;
      }
      const json = (await r.json()) as TcgdexSetDetail;
      memSetCache.set(key, json);
      saveToLS(LS_SET_PREFIX + key, json);
      return json;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
      inflightSet.delete(key);
    }
  })();

  inflightSet.set(key, promise);
  return promise;
}

export async function fetchTcgdexCardDetail(
  cardId: string,
  lang: CardLanguage = 'en',
): Promise<TcgdexCardDetail | null> {
  const key = `${lang}:${cardId}`;
  if (memCardDetailCache.has(key)) return memCardDetailCache.get(key) ?? null;
  if (inflightCardDetail.has(key)) return inflightCardDetail.get(key)!;

  const promise = (async (): Promise<TcgdexCardDetail | null> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const r = await fetch(`${API_BASE}/${lang}/cards/${encodeURIComponent(cardId)}`, {
        signal: controller.signal,
      });
      if (!r.ok) {
        return null;
      }
      const json = (await r.json()) as TcgdexCardDetail;
      memCardDetailCache.set(key, json);
      return json;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
      inflightCardDetail.delete(key);
    }
  })();

  inflightCardDetail.set(key, promise);
  return promise;
}

export async function findCardByNumberInSet(
  setId: string,
  cardNumber: string,
  lang: CardLanguage = 'en',
): Promise<{ set: TcgdexSetDetail; card: TcgdexCardBrief } | null> {
  const set = await fetchTcgdexSet(setId, lang);
  if (!set?.cards || !Array.isArray(set.cards)) return null;

  const targetLower = cardNumber.replace(/^#/, '').trim().toLowerCase();
  const stripped = targetLower.replace(/^0+(?=\d)/, '');

  const match =
    set.cards.find((c) => c.localId.toLowerCase() === targetLower) ??
    set.cards.find((c) => c.localId.replace(/^0+(?=\d)/, '').toLowerCase() === stripped) ??
    null;

  return match ? { set, card: match } : null;
}

export async function findCardInSet(
  setId: string,
  cardName: string,
  lang: CardLanguage = 'en',
): Promise<TcgdexCardBrief | null> {
  const set = await fetchTcgdexSet(setId, lang);
  if (!set?.cards || !Array.isArray(set.cards)) return null;

  const target = normalizeCardLookup(cardName);

  // 1) match exato
  let found = set.cards.find((c) => normalizeCardLookup(c.name) === target);
  if (found) return found;

  // 2) match com strip de sufixos (ex, v, vstar, vmax, gx, "da lilian" etc)
  const stripped = target
    .replace(/\s+(ex|v|vstar|vmax|gx|break)$/i, '')
    .replace(/\s+(da|do|de)\s+[a-z0-9\s]+$/i, '')
    .trim();

  if (stripped && stripped !== target) {
    found = set.cards.find((c) => normalizeCardLookup(c.name) === stripped);
    if (found) return found;
  }

  // 3) match por prefixo seguro com mesmo core
  if (stripped) {
    const candidates = set.cards.filter((c) => {
      const cNorm = normalizeCardLookup(c.name);
      return cNorm === stripped || cNorm.startsWith(stripped + ' ');
    });
    if (candidates.length === 1) return candidates[0];
    if (candidates.length > 1) {
      const exactCore = candidates.find((c) => normalizeCardLookup(c.name) === stripped);
      return exactCore || candidates[0];
    }
  }

  return null;
}

export async function findCardInSets(
  setIds: string[],
  cardName: string,
  lang: CardLanguage = 'en',
): Promise<{ set: TcgdexSetDetail; card: TcgdexCardBrief } | null> {
  const results = await Promise.all(
    setIds.map(async (setId) => {
      const set = await fetchTcgdexSet(setId, lang);
      if (!set) return null;
      const card = await findCardInSet(setId, cardName, lang);
      return card ? { set, card } : null;
    }),
  );
  for (const r of results) {
    if (r) return r;
  }
  return null;
}

export async function searchTcgdexCatalog(options: {
  query?: string;
  setId?: string;
  rarity?: string;
  lang?: CardLanguage;
}): Promise<{
  cards: TcgdexCardBrief[];
  setInfo?: TcgdexSetDetail | null;
}> {
  const lang = options.lang ?? 'en';
  const q = (options.query ?? '').trim();
  const setId = (options.setId ?? '').trim();
  const rarity = (options.rarity ?? '').trim();

  // Fast path: set selected and no rarity filter -> read directly from cached set
  if (setId && !rarity) {
    const setDetail = await fetchTcgdexSet(setId, lang);
    if (!setDetail?.cards) return { cards: [], setInfo: null };

    if (!q) {
      return { cards: setDetail.cards, setInfo: setDetail };
    }

    const normQ = normalizeCardLookup(q);
    const numQ = q.replace(/^#/, '').trim().toLowerCase();
    const numQStripped = numQ.replace(/^0+(?=\d)/, '');

    const filtered = setDetail.cards.filter((c) => {
      const nameMatch = normalizeCardLookup(c.name).includes(normQ);
      const localNorm = c.localId.toLowerCase();
      const localStripped = localNorm.replace(/^0+(?=\d)/, '');
      const numMatch = localNorm === numQ || localStripped === numQStripped;
      return nameMatch || numMatch;
    });
    return { cards: filtered, setInfo: setDetail };
  }

  // Server-filtered TCGdex query supporting name + set + rarity
  const isNumericQuery = /^#?\d+[a-z]?$/i.test(q);
  const params = new URLSearchParams();
  if (q && !isNumericQuery) params.set('name', q);
  if (setId) params.set('set', setId);
  if (rarity) params.set('rarity', rarity);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const r = await fetch(`${API_BASE}/${lang}/cards?${params.toString()}`, {
      signal: controller.signal,
    });
    if (!r.ok) return { cards: [] };
    let list = (await r.json()) as TcgdexCardBrief[];
    if (!Array.isArray(list)) return { cards: [] };

    if (q && isNumericQuery) {
      const numQ = q.replace(/^#/, '').trim().toLowerCase();
      const numQStripped = numQ.replace(/^0+(?=\d)/, '');
      list = list.filter((c) => {
        const localNorm = c.localId.toLowerCase();
        const localStripped = localNorm.replace(/^0+(?=\d)/, '');
        return localNorm === numQ || localStripped === numQStripped;
      });
    }

    // Prioritize cards with artwork available
    const withImage = list.filter((c) => Boolean(c.image));
    const withoutImage = list.filter((c) => !c.image);
    const combined = [...withImage, ...withoutImage];

    const setInfo = setId ? await fetchTcgdexSet(setId, lang) : null;
    return { cards: combined, setInfo };
  } catch {
    return { cards: [] };
  } finally {
    clearTimeout(timer);
  }
}

export function warmupSets(setIds: string[], lang: CardLanguage = 'en'): void {
  for (const id of setIds) {
    fetchTcgdexSet(id, lang).catch(() => {
      // ignora
    });
  }
}

export function clearTcgdexCache(): void {
  memSetCache.clear();
  inflightSet.clear();
  memSetsListCache.clear();
  inflightSetsList.clear();
  memRaritiesCache.clear();
  inflightRarities.clear();
  memCardDetailCache.clear();
  inflightCardDetail.clear();
  try {
    if (typeof localStorage !== 'undefined') {
      const keys: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k?.startsWith(LS_PREFIX)) keys.push(k);
      }
      for (const k of keys) localStorage.removeItem(k);
    }
  } catch {
    // ignora
  }
}
