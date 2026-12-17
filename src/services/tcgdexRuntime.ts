// ============================================================================
// tcgdexRuntime.ts — Cliente da API TCGdex com cache em 2 níveis + fallback
// automático para EN e pokemon-tcg-data (coleções clássicas e energias)
// ============================================================================

import type { CardCategory, CardLanguage } from '../types/binder';
import { findSet, ptcgIoUrl, SET_SYNC_TABLE, stripLeadingZeros } from './setSync';

const API_BASE = 'https://api.tcgdex.net/v2';

export interface TcgdexCardBrief {
  id: string; // "sv03-125"
  localId: string; // "125"
  name: string; // "Charizard ex"
  image?: string; // "https://assets.tcgdex.net/pt/sv/sv03/125"
  directSmallImage?: string;
  directLargeImage?: string;
  rarity?: string;
  supertype?: string;
  artist?: string;
  hp?: string;
  types?: string[];
  nationalPokedexNumbers?: number[];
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

const LS_PREFIX = 'tcgdex:v2:';
const LS_SET_PREFIX = 'tcgdex:set:v2:';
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

async function fetchRawTcgdexSets(lang: CardLanguage): Promise<TcgdexSetSummary[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const r = await fetch(`${API_BASE}/${lang}/sets`, { signal: controller.signal });
    if (!r.ok) return [];
    const json = (await r.json()) as TcgdexSetSummary[];
    return Array.isArray(json) ? [...json].reverse() : [];
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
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
    try {
      const [localized, english] = await Promise.all([
        fetchRawTcgdexSets(lang),
        lang === 'en' ? Promise.resolve<TcgdexSetSummary[]>([]) : fetchRawTcgdexSets('en'),
      ]);

      const merged = new Map<string, TcgdexSetSummary>();
      for (const s of localized) {
        if (s?.id) merged.set(s.id.toLowerCase(), s);
      }
      // Include all classic/energy sets from EN when missing in localized sets (e.g. Base Set 2, Gym, Neo, EX, DP, Platinum)
      for (const s of english) {
        if (s?.id && !merged.has(s.id.toLowerCase())) {
          merged.set(s.id.toLowerCase(), s);
        }
      }
      // Guarantee every set in SET_SYNC_TABLE is selectable (including SVE / MEE / classic sets)
      for (const entry of SET_SYNC_TABLE) {
        const key = (entry.tcgdexSet || entry.ptcgIo || entry.tpci).toLowerCase();
        if (!merged.has(key)) {
          merged.set(key, {
            id: entry.tcgdexSet || entry.ptcgIo || entry.tpci.toLowerCase(),
            name: entry.name,
          });
        }
      }

      const list = Array.from(merged.values());
      if (list.length > 0) {
        memSetsListCache.set(lang, list);
        saveToLS(lsKey, list);
      }
      return list;
    } finally {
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

async function fetchGithubSetAsTcgdex(setId: string): Promise<TcgdexSetDetail | null> {
  const mapped = findSet(setId);
  const ptcgSetId = (mapped?.ptcgIo || setId).toLowerCase();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 11000);
  try {
    const res = await fetch(
      `https://raw.githubusercontent.com/PokemonTCG/pokemon-tcg-data/master/cards/en/${encodeURIComponent(ptcgSetId)}.json`,
      { signal: controller.signal },
    );
    if (!res.ok) return null;
    const raw = (await res.json()) as Array<{
      id: string;
      name: string;
      number: string;
      rarity?: string;
      supertype?: string;
      artist?: string;
      hp?: string;
      types?: string[];
      nationalPokedexNumbers?: number[];
      images?: { small?: string; large?: string };
    }>;
    if (!Array.isArray(raw) || raw.length === 0) return null;

    const cards: TcgdexCardBrief[] = raw.map((c) => {
      const large = c.images?.large || ptcgIoUrl(ptcgSetId, c.number, true) || '';
      const small = c.images?.small || ptcgIoUrl(ptcgSetId, c.number, false) || large;
      return {
        id: c.id,
        localId: c.number,
        name: c.name,
        directLargeImage: large,
        directSmallImage: small,
        rarity: c.rarity,
        supertype: c.supertype,
        artist: c.artist,
        hp: c.hp,
        types: c.types,
        nationalPokedexNumbers: c.nationalPokedexNumbers,
      };
    });

    return {
      id: mapped?.tcgdexSet || ptcgSetId,
      name: mapped?.name || ptcgSetId.toUpperCase(),
      cardCount: { official: cards.length, total: cards.length },
      cards,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchRawTcgdexSet(
  setId: string,
  lang: CardLanguage,
): Promise<TcgdexSetDetail | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const r = await fetch(`${API_BASE}/${lang}/sets/${encodeURIComponent(setId)}`, {
      signal: controller.signal,
    });
    if (!r.ok) return null;
    const json = (await r.json()) as TcgdexSetDetail;
    if (!json || !Array.isArray(json.cards)) return null;
    return json;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchTcgdexSet(
  setId: string,
  lang: CardLanguage = 'en',
): Promise<TcgdexSetDetail | null> {
  const mapped = findSet(setId);
  const resolvedTcgdexId = mapped?.tcgdexSet || setId;
  const key = `${lang}:${resolvedTcgdexId.toLowerCase()}`;

  if (memSetCache.has(key)) return memSetCache.get(key) ?? null;
  if (inflightSet.has(key)) return inflightSet.get(key)!;

  const cached = loadFromLS<TcgdexSetDetail | null>(LS_SET_PREFIX + key);
  if (cached && cached.cards && cached.cards.length > 0) {
    memSetCache.set(key, cached);
    return cached;
  }

  const promise = (async (): Promise<TcgdexSetDetail | null> => {
    try {
      // 1) Try requested language first
      let detail = await fetchRawTcgdexSet(resolvedTcgdexId, lang);

      // 2) Many classic sets (base1, base2, base3, ex1, dp1, hgss1, bw1) return cards: [] in PT -> fallback to EN!
      if ((!detail || detail.cards.length === 0) && lang !== 'en') {
        const enDetail = await fetchRawTcgdexSet(resolvedTcgdexId, 'en');
        if (enDetail && enDetail.cards.length > 0) {
          detail = {
            ...enDetail,
            name: detail?.name || enDetail.name,
          };
        }
      }

      // 3) Check if TCGdex cards lack images (e.g., SVE / MEE Energy sets) -> enrich with pokemon-tcg-data images
      if (detail && detail.cards.length > 0) {
        const hasAnyImage = detail.cards.some((c) => Boolean(c.image || c.directLargeImage));
        if (!hasAnyImage) {
          const gh = await fetchGithubSetAsTcgdex(setId);
          if (gh && gh.cards.length > 0) {
            const byNum = new Map<string, TcgdexCardBrief>();
            for (const gc of gh.cards) {
              byNum.set(stripLeadingZeros(gc.localId).toLowerCase(), gc);
            }
            detail = {
              ...detail,
              cards: detail.cards.map((c) => {
                const match = byNum.get(stripLeadingZeros(c.localId).toLowerCase());
                return match
                  ? {
                      ...c,
                      directLargeImage: match.directLargeImage,
                      directSmallImage: match.directSmallImage,
                      rarity: match.rarity,
                      supertype: match.supertype,
                    }
                  : {
                      ...c,
                      directLargeImage:
                        ptcgIoUrl(mapped?.ptcgIo || setId, c.localId, true) || undefined,
                      directSmallImage:
                        ptcgIoUrl(mapped?.ptcgIo || setId, c.localId, false) || undefined,
                    };
              }),
            };
          }
        }
      }

      // 4) Full fallback to pokemon-tcg-data if TCGdex has no cards at all (e.g. me2, me3, zsv10pt5, etc.)
      if (!detail || detail.cards.length === 0) {
        const gh = await fetchGithubSetAsTcgdex(setId);
        if (gh && gh.cards.length > 0) {
          detail = gh;
        }
      }

      if (detail && detail.cards.length > 0) {
        memSetCache.set(key, detail);
        saveToLS(LS_SET_PREFIX + key, detail);
        return detail;
      }

      return null;
    } finally {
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

  let found = set.cards.find((c) => normalizeCardLookup(c.name) === target);
  if (found) return found;

  const stripped = target
    .replace(/\s+(ex|v|vstar|vmax|gx|break)$/i, '')
    .replace(/\s+(da|do|de)\s+[a-z0-9\s]+$/i, '')
    .trim();

  if (stripped && stripped !== target) {
    found = set.cards.find((c) => normalizeCardLookup(c.name) === stripped);
    if (found) return found;
  }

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

function mapCategoryForLang(category: CardCategory, lang: CardLanguage): string {
  if (!category) return '';
  if (lang === 'pt') {
    if (category === 'Pokemon') return 'Pokémon';
    if (category === 'Trainer') return 'Treinador';
    if (category === 'Energy') return 'Energia';
  }
  if (lang === 'es') {
    if (category === 'Pokemon') return 'Pokémon';
    if (category === 'Trainer') return 'Entrenador';
    if (category === 'Energy') return 'Energía';
  }
  return category;
}

export async function searchTcgdexCatalog(options: {
  query?: string;
  setId?: string;
  rarity?: string;
  category?: CardCategory;
  lang?: CardLanguage;
}): Promise<{
  cards: TcgdexCardBrief[];
  setInfo?: TcgdexSetDetail | null;
}> {
  const lang = options.lang ?? 'en';
  const q = (options.query ?? '').trim();
  const setId = (options.setId ?? '').trim();
  const rarity = (options.rarity ?? '').trim();
  const category = options.category ?? '';

  // Fast path: set selected and no rarity filter -> read directly from cached/auto-fallback set
  if (setId && !rarity) {
    const setDetail = await fetchTcgdexSet(setId, lang);
    if (!setDetail?.cards) return { cards: [], setInfo: null };

    let filtered = setDetail.cards;

    if (category) {
      filtered = filtered.filter((c) => {
        if (c.supertype) {
          return c.supertype.toLowerCase() === category.toLowerCase();
        }
        const n = normalizeCardLookup(c.name);
        if (category === 'Energy') return n.includes('energy') || n.includes('energia');
        return true;
      });
    }

    if (q) {
      const normQ = normalizeCardLookup(q);
      const numQ = q.replace(/^#/, '').trim().toLowerCase();
      const numQStripped = numQ.replace(/^0+(?=\d)/, '');

      filtered = filtered.filter((c) => {
        const nameMatch = normalizeCardLookup(c.name).includes(normQ);
        const localNorm = c.localId.toLowerCase();
        const localStripped = localNorm.replace(/^0+(?=\d)/, '');
        const numMatch = localNorm === numQ || localStripped === numQStripped;
        return nameMatch || numMatch;
      });
    }

    return { cards: filtered, setInfo: setDetail };
  }

  const queryLangList = async (targetLang: CardLanguage): Promise<TcgdexCardBrief[]> => {
    const isNumericQuery = /^#?\d+[a-z]?$/i.test(q);
    const params = new URLSearchParams();
    if (q && !isNumericQuery) params.set('name', q);
    if (setId) params.set('set', setId);
    if (rarity) params.set('rarity', rarity);
    if (category) params.set('category', mapCategoryForLang(category, targetLang));

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const r = await fetch(`${API_BASE}/${targetLang}/cards?${params.toString()}`, {
        signal: controller.signal,
      });
      if (!r.ok) return [];
      let list = (await r.json()) as TcgdexCardBrief[];
      if (!Array.isArray(list)) return [];

      if (q && isNumericQuery) {
        const numQ = q.replace(/^#/, '').trim().toLowerCase();
        const numQStripped = numQ.replace(/^0+(?=\d)/, '');
        list = list.filter((c) => {
          const localNorm = c.localId.toLowerCase();
          const localStripped = localNorm.replace(/^0+(?=\d)/, '');
          return localNorm === numQ || localStripped === numQStripped;
        });
      }
      return list;
    } catch {
      return [];
    } finally {
      clearTimeout(timer);
    }
  };

  let list = await queryLangList(lang);

  // Fallback to EN if localized query returned nothing (e.g. old collections or English Energy names)
  if (list.length === 0 && lang !== 'en') {
    list = await queryLangList('en');
  }

  // Fallback to SVE / Github Energies if filtering Energy returned nothing
  if (list.length === 0 && category === 'Energy') {
    const sveDetail = await fetchTcgdexSet(setId || 'sve', lang);
    if (sveDetail?.cards) {
      const normQ = normalizeCardLookup(q);
      list = normQ
        ? sveDetail.cards.filter((c) => normalizeCardLookup(c.name).includes(normQ))
        : sveDetail.cards;
    }
  }

  // Prioritize cards with native image first, keep energy/classic cards that rely on CDN fallbacks too
  const withImage = list.filter((c) => Boolean(c.image || c.directLargeImage));
  const withoutImage = list.filter((c) => !c.image && !c.directLargeImage);
  const combined = [...withImage, ...withoutImage];

  const setInfo = setId ? await fetchTcgdexSet(setId, lang) : null;
  return { cards: combined, setInfo };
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
        if (k?.startsWith('tcgdex:')) keys.push(k);
      }
      for (const k of keys) localStorage.removeItem(k);
    }
  } catch {
    // ignora
  }
}
