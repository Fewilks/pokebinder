// ============================================================================
// tcgdexRuntime.ts — Cliente da API TCGdex com cache em 2 níveis + fallback
// automático para EN e pokemon-tcg-data (coleções clássicas, energias e busca por numeração)
// ============================================================================

import type { CardCategory, CardLanguage } from '../types/binder';
import {
  findSet,
  limitlessUrl,
  pocketLimitlessUrl,
  SET_SYNC_TABLE,
  stripLeadingZeros,
  tcgdexUrl,
  wrapPtcgIoProxy,
} from './setSync';
import {
  mapRarityToTcgdexEn,
  matchesRarityFilter,
  pickBestRarity,
  sanitizeRawRarity,
} from './rarityUtils';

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
  variants_detailed?: Array<{
    type?: string;
    size?: string;
    thirdParty?: {
      tcgplayer?: number;
      cardmarket?: number;
    };
  }>;
  pricing?: {
    tcgplayer?: Record<string, { productId?: number } | undefined>;
  };
}

export function extractTcgplayerProductId(
  detail: TcgdexCardDetail | null | undefined,
): number | null {
  if (!detail) return null;
  if (Array.isArray(detail.variants_detailed)) {
    for (const v of detail.variants_detailed) {
      const id = v?.thirdParty?.tcgplayer;
      if (typeof id === 'number' && Number.isFinite(id) && id > 0) {
        return id;
      }
    }
  }
  const pricingTcg = detail.pricing?.tcgplayer;
  if (pricingTcg && typeof pricingTcg === 'object') {
    for (const val of Object.values(pricingTcg)) {
      const id = val?.productId;
      if (typeof id === 'number' && Number.isFinite(id) && id > 0) {
        return id;
      }
    }
  }
  return null;
}

export interface GithubCardMeta {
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
}

export type ParsedCatalogQuery =
  | { kind: 'empty' }
  | { kind: 'set_number'; setId: string; cardNumber: string; expectedTotal?: number }
  | { kind: 'number'; cardNumber: string; expectedTotal?: number }
  | { kind: 'name_number'; nameQuery: string; cardNumber: string; expectedTotal?: number }
  | { kind: 'name'; nameQuery: string };

const COLLECTOR_NUMBER_TOKEN_RE = /^#?([a-z]{0,5}\d+[a-z]?)(?:\/(?:[a-z]{0,5})(\d+))?$/i;

export function parseCatalogSearchQuery(rawQuery: string): ParsedCatalogQuery {
  const q = rawQuery.trim();
  if (!q) return { kind: 'empty' };

  // 1) Slash or set+number with hyphen, e.g. "sv3pt5-150" or "OBF 125" or "MEW 199/165"
  const hyphenSetNum = q.match(/^([a-z0-9]+(?:pt\d+|\.\d+)?)\s*-\s*#?([a-z]{0,5}\d+[a-z]?)(?:\/(?:[a-z]{0,5})(\d+))?$/i);
  if (hyphenSetNum && findSet(hyphenSetNum[1])) {
    return {
      kind: 'set_number',
      setId: hyphenSetNum[1],
      cardNumber: hyphenSetNum[2],
      expectedTotal: hyphenSetNum[3] ? Number.parseInt(hyphenSetNum[3], 10) : undefined,
    };
  }

  const parts = q.split(/\s+/);
  if (parts.length === 2) {
    const maybeSet = parts[0];
    const numMatch = parts[1].match(COLLECTOR_NUMBER_TOKEN_RE);
    if (numMatch && findSet(maybeSet)) {
      return {
        kind: 'set_number',
        setId: maybeSet,
        cardNumber: numMatch[1],
        expectedTotal: numMatch[2] ? Number.parseInt(numMatch[2], 10) : undefined,
      };
    }
  }

  // 2) Pure number / alphanumeric collector code / slash format (e.g. "150", "#025", "150/165", "TG01", "GG35")
  const pureNumMatch = q.match(COLLECTOR_NUMBER_TOKEN_RE);
  if (pureNumMatch) {
    return {
      kind: 'number',
      cardNumber: pureNumMatch[1],
      expectedTotal: pureNumMatch[2] ? Number.parseInt(pureNumMatch[2], 10) : undefined,
    };
  }

  // 3) Name + collector number at end (e.g. "Charizard 4", "Pikachu 025", "Mewtwo 150/165")
  if (parts.length >= 2) {
    const lastToken = parts[parts.length - 1];
    const trailingNum = lastToken.match(COLLECTOR_NUMBER_TOKEN_RE);
    if (trailingNum) {
      const nameQuery = parts.slice(0, -1).join(' ').trim();
      if (nameQuery && /[a-z]/i.test(nameQuery)) {
        return {
          kind: 'name_number',
          nameQuery,
          cardNumber: trailingNum[1],
          expectedTotal: trailingNum[2] ? Number.parseInt(trailingNum[2], 10) : undefined,
        };
      }
    }
  }

  return { kind: 'name', nameQuery: q };
}

export function isMatchingCardNumber(localId: string, targetNumber: string): boolean {
  const a = localId.replace(/^#/, '').trim().toLowerCase();
  const b = targetNumber.replace(/^#/, '').trim().toLowerCase();
  if (!a || !b) return false;
  if (a === b) return true;
  const aStripped = stripLeadingZeros(a).toLowerCase();
  const bStripped = stripLeadingZeros(b).toLowerCase();
  return aStripped === bStripped;
}

const memSetCache = new Map<string, TcgdexSetDetail | null>();
const inflightSet = new Map<string, Promise<TcgdexSetDetail | null>>();
const memSetsListCache = new Map<string, TcgdexSetSummary[]>();
const inflightSetsList = new Map<string, Promise<TcgdexSetSummary[]>>();
const memRaritiesCache = new Map<string, string[]>();
const inflightRarities = new Map<string, Promise<string[]>>();
const memCardDetailCache = new Map<string, TcgdexCardDetail | null>();
const inflightCardDetail = new Map<string, Promise<TcgdexCardDetail | null>>();
const memGithubRawCache = new Map<string, Map<string, GithubCardMeta> | null>();
const inflightGithubRaw = new Map<string, Promise<Map<string, GithubCardMeta> | null>>();
const memCatalogSearchCache = new Map<
  string,
  { cards: TcgdexCardBrief[]; setInfo?: TcgdexSetDetail | null }
>();

const LS_PREFIX = 'tcgdex:v3:';
const LS_SET_PREFIX = 'tcgdex:set:v7:';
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

export async function fetchGithubSetMetadataMap(
  setId: string,
): Promise<Map<string, GithubCardMeta> | null> {
  const mapped = findSet(setId);
  const ptcgSetId = (mapped?.ptcgIo || setId).toLowerCase().trim();
  if (!ptcgSetId) return null;

  if (memGithubRawCache.has(ptcgSetId)) {
    return memGithubRawCache.get(ptcgSetId) ?? null;
  }
  if (inflightGithubRaw.has(ptcgSetId)) {
    return inflightGithubRaw.get(ptcgSetId)!;
  }

  const promise = (async (): Promise<Map<string, GithubCardMeta> | null> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch(
        `https://raw.githubusercontent.com/PokemonTCG/pokemon-tcg-data/master/cards/en/${encodeURIComponent(ptcgSetId)}.json`,
        { signal: controller.signal },
      );
      if (!res.ok) {
        memGithubRawCache.set(ptcgSetId, null);
        return null;
      }
      const raw = (await res.json()) as GithubCardMeta[];
      if (!Array.isArray(raw) || raw.length === 0) {
        memGithubRawCache.set(ptcgSetId, null);
        return null;
      }
      const byNum = new Map<string, GithubCardMeta>();
      for (const item of raw) {
        if (!item?.number) continue;
        byNum.set(item.number.toLowerCase(), item);
        byNum.set(stripLeadingZeros(item.number).toLowerCase(), item);
      }
      memGithubRawCache.set(ptcgSetId, byNum);
      return byNum;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
      inflightGithubRaw.delete(ptcgSetId);
    }
  })();

  inflightGithubRaw.set(ptcgSetId, promise);
  return promise;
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
      for (const s of english) {
        if (s?.id) {
          const existing = merged.get(s.id.toLowerCase());
          if (!existing) {
            merged.set(s.id.toLowerCase(), s);
          } else if (!existing.cardCount?.official && s.cardCount?.official) {
            merged.set(s.id.toLowerCase(), { ...existing, cardCount: s.cardCount });
          }
        }
      }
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
      const cleaned = json
        .map((item) => sanitizeRawRarity(item))
        .filter((item): item is string => Boolean(item));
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
  const byNum = await fetchGithubSetMetadataMap(ptcgSetId);
  if (!byNum || byNum.size === 0) return null;

  const uniqueById = new Map<string, GithubCardMeta>();
  for (const item of byNum.values()) {
    uniqueById.set(item.id, item);
  }

  const cards: TcgdexCardBrief[] = Array.from(uniqueById.values()).map((c) => {
    const rawLarge = c.images?.large || `https://images.pokemontcg.io/${ptcgSetId}/${stripLeadingZeros(c.number)}_hires.png`;
    const rawSmall = c.images?.small || `https://images.pokemontcg.io/${ptcgSetId}/${stripLeadingZeros(c.number)}.png`;
    return {
      id: c.id,
      localId: c.number,
      name: c.name,
      directLargeImage: wrapPtcgIoProxy(rawLarge),
      directSmallImage: wrapPtcgIoProxy(rawSmall),
      rarity: pickBestRarity(c.rarity, undefined, c.supertype, c.name),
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
      let detail = await fetchRawTcgdexSet(resolvedTcgdexId, lang);

      // Classic sets return empty cards[] in PT, and promo sets often omit image URLs in PT -> merge EN images
      const missingImages =
        detail?.cards?.filter((c) => !c.image && !c.directLargeImage).length ?? 0;
      if ((!detail || detail.cards.length === 0 || (lang !== 'en' && missingImages > 0)) && lang !== 'en') {
        const enDetail = await fetchRawTcgdexSet(resolvedTcgdexId, 'en');
        if (enDetail && enDetail.cards.length > 0) {
          if (!detail || detail.cards.length === 0) {
            detail = {
              ...enDetail,
              name: detail?.name || enDetail.name,
            };
          } else {
            const enByNum = new Map<string, TcgdexCardBrief>();
            for (const ec of enDetail.cards) {
              enByNum.set(ec.localId.toLowerCase(), ec);
              enByNum.set(stripLeadingZeros(ec.localId).toLowerCase(), ec);
            }
            detail = {
              ...detail,
              cards: detail.cards.map((c) => {
                if (c.image) return c;
                const enMatch =
                  enByNum.get(c.localId.toLowerCase()) ??
                  enByNum.get(stripLeadingZeros(c.localId).toLowerCase());
                return enMatch?.image ? { ...c, image: enMatch.image } : c;
              }),
            };
          }
        }
      }

      // Cross-enrich brief cards with pokemon-tcg-data metadata + Limitless/TCGdex images
      if (detail && detail.cards.length > 0) {
        const ghMap = await fetchGithubSetMetadataMap(mapped?.ptcgIo || resolvedTcgdexId);
        const hasAnyImage = detail.cards.some((c) => Boolean(c.image || c.directLargeImage));
        if (ghMap || !hasAnyImage || detail.cards.some((c) => !c.image && !c.directLargeImage)) {
          const preferLang: 'pt' | 'en' = lang === 'pt' ? 'pt' : 'en';
          detail = {
            ...detail,
            cards: detail.cards.map((c) => {
              const stripped = stripLeadingZeros(c.localId).toLowerCase();
              const match = ghMap?.get(c.localId.toLowerCase()) ?? ghMap?.get(stripped);
              const bestRarity = pickBestRarity(
                c.rarity,
                match?.rarity,
                match?.supertype || c.supertype,
                c.name,
              );
              const assetScanUrl =
                mapped?.tcgdexAssetSet
                  ? tcgdexUrl(resolvedTcgdexId, c.localId, preferLang)
                  : null;
              const directLarge =
                c.directLargeImage ||
                (!c.image
                  ? assetScanUrl ||
                    (match?.images?.large ? wrapPtcgIoProxy(match.images.large) : null) ||
                    pocketLimitlessUrl(setId, c.localId) ||
                    (mapped?.tpci ? limitlessUrl(mapped.tpci, c.localId, preferLang) : null) ||
                    (mapped?.tpci ? limitlessUrl(mapped.tpci, c.localId, 'en') : null) ||
                    undefined
                  : undefined);
              const directSmall =
                c.directSmallImage ||
                (!c.image
                  ? assetScanUrl ||
                    (match?.images?.small ? wrapPtcgIoProxy(match.images.small) : null) ||
                    pocketLimitlessUrl(setId, c.localId) ||
                    (mapped?.tpci ? limitlessUrl(mapped.tpci, c.localId, preferLang) : null) ||
                    (mapped?.tpci ? limitlessUrl(mapped.tpci, c.localId, 'en') : null) ||
                    undefined
                  : undefined);
              // Keep tcgdexUrl unused warning away when set has no verified Limitless code
              void tcgdexUrl;

              return {
                ...c,
                rarity: bestRarity,
                supertype: c.supertype || match?.supertype,
                artist: c.artist || match?.artist,
                hp: c.hp || match?.hp,
                types: c.types || match?.types,
                nationalPokedexNumbers: c.nationalPokedexNumbers || match?.nationalPokedexNumbers,
                directLargeImage: directLarge,
                directSmallImage: directSmall,
              };
            }),
          };
        }
      }

      // Full fallback to pokemon-tcg-data if TCGdex has no cards at all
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

async function fetchRawCardDetail(
  cardId: string,
  lang: CardLanguage,
): Promise<TcgdexCardDetail | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const r = await fetch(`${API_BASE}/${lang}/cards/${encodeURIComponent(cardId)}`, {
      signal: controller.signal,
    });
    if (!r.ok) return null;
    return (await r.json()) as TcgdexCardDetail;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchTcgdexCardDetail(
  cardId: string,
  lang: CardLanguage = 'en',
): Promise<TcgdexCardDetail | null> {
  const key = `${lang}:${cardId}`;
  if (memCardDetailCache.has(key)) return memCardDetailCache.get(key) ?? null;
  if (inflightCardDetail.has(key)) return inflightCardDetail.get(key)!;

  const promise = (async (): Promise<TcgdexCardDetail | null> => {
    try {
      const primary = await fetchRawCardDetail(cardId, lang);

      let merged = primary;
      // Fallback to EN detail if localized detail is missing, lacks valid rarity, lacks image, or lacks TCGplayer ID
      const primaryTcgpId = extractTcgplayerProductId(primary);
      if (
        lang !== 'en' &&
        (!primary || !sanitizeRawRarity(primary.rarity) || (!primary.image && !primaryTcgpId))
      ) {
        const enDetail = await fetchRawCardDetail(cardId, 'en');
        if (enDetail) {
          merged = primary
            ? {
                ...enDetail,
                ...primary,
                image: primary.image || enDetail.image,
                variants_detailed:
                  primaryTcgpId ? primary.variants_detailed : enDetail.variants_detailed ?? primary.variants_detailed,
                pricing:
                  primaryTcgpId ? primary.pricing : enDetail.pricing ?? primary.pricing,
                rarity: pickBestRarity(
                  primary.rarity,
                  enDetail.rarity,
                  primary.category || enDetail.category,
                  primary.name || enDetail.name,
                ),
              }
            : enDetail;
        }
      }

      if (merged) {
        memCardDetailCache.set(key, merged);
      }
      return merged ?? null;
    } finally {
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

  const match = set.cards.find((c) => isMatchingCardNumber(c.localId, cardNumber)) ?? null;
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

function matchesCategory(card: TcgdexCardBrief, category: CardCategory): boolean {
  if (!category) return true;
  if (card.supertype) {
    const s = card.supertype.toLowerCase();
    if (category === 'Pokemon') return s === 'pokémon' || s === 'pokemon';
    if (category === 'Trainer') return s === 'trainer' || s === 'treinador' || s === 'entrenador';
    if (category === 'Energy') return s === 'energy' || s === 'energia' || s === 'energía';
  }
  const n = normalizeCardLookup(card.name);
  if (category === 'Energy') return n.includes('energy') || n.includes('energia');
  return true;
}

function prioritizeNumberMatches(
  list: TcgdexCardBrief[],
  targetNumber: string,
  expectedTotalSetIds: Set<string>,
): TcgdexCardBrief[] {
  const exact = list.filter((c) => isMatchingCardNumber(c.localId, targetNumber));
  if (expectedTotalSetIds.size === 0) {
    return exact;
  }

  const fromExpectedSet: TcgdexCardBrief[] = [];
  const otherMatches: TcgdexCardBrief[] = [];

  for (const c of exact) {
    const idx = c.id.lastIndexOf(`-${c.localId}`);
    const setPart = (idx > 0 ? c.id.slice(0, idx) : '').toLowerCase();
    if (expectedTotalSetIds.has(setPart)) {
      fromExpectedSet.push(c);
    } else {
      otherMatches.push(c);
    }
  }
  return [...fromExpectedSet, ...otherMatches];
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
  const rawQuery = (options.query ?? '').trim();
  const parsed = parseCatalogSearchQuery(rawQuery);
  const effectiveSetId =
    parsed.kind === 'set_number' ? parsed.setId : (options.setId ?? '').trim();
  const rarity = (options.rarity ?? '').trim();
  const category = options.category ?? '';

  const searchCacheKey = `${lang}|${rawQuery.toLowerCase()}|${effectiveSetId.toLowerCase()}|${rarity.toLowerCase()}|${category}`;
  const cachedResult = memCatalogSearchCache.get(searchCacheKey);
  if (cachedResult) {
    return cachedResult;
  }

  const saveSearchCache = (res: {
    cards: TcgdexCardBrief[];
    setInfo?: TcgdexSetDetail | null;
  }) => {
    if (memCatalogSearchCache.size >= 40) {
      const oldestKey = memCatalogSearchCache.keys().next().value;
      if (oldestKey !== undefined) memCatalogSearchCache.delete(oldestKey);
    }
    memCatalogSearchCache.set(searchCacheKey, res);
    return res;
  };

  // Fast path: specific set selected (via dropdown OR "OBF 125" / "sv3pt5 150")
  if (effectiveSetId) {
    const setDetail = await fetchTcgdexSet(effectiveSetId, lang);
    if (!setDetail?.cards) return { cards: [], setInfo: null };

    let filtered = setDetail.cards;

    if (category) {
      filtered = filtered.filter((c) => matchesCategory(c, category));
    }

    if (rarity) {
      filtered = filtered.filter((c) => matchesRarityFilter(c.rarity, rarity));
    }

    if (parsed.kind === 'set_number' || parsed.kind === 'number') {
      const targetNum = parsed.cardNumber;
      filtered = filtered.filter((c) => isMatchingCardNumber(c.localId, targetNum));
    } else if (parsed.kind === 'name_number') {
      const normName = normalizeCardLookup(parsed.nameQuery);
      filtered = filtered.filter(
        (c) =>
          normalizeCardLookup(c.name).includes(normName) &&
          isMatchingCardNumber(c.localId, parsed.cardNumber),
      );
    } else if (parsed.kind === 'name') {
      const normQ = normalizeCardLookup(parsed.nameQuery);
      filtered = filtered.filter((c) => normalizeCardLookup(c.name).includes(normQ));
    }

    return saveSearchCache({ cards: filtered, setInfo: setDetail });
  }

  // Slash query with printed total (e.g. "199/165" or "4/102") -> lookup sets with matching official/total cardCount
  const expectedTotalSetIds = new Set<string>();
  const expectedSetCards: TcgdexCardBrief[] = [];
  if ((parsed.kind === 'number' || parsed.kind === 'name_number') && parsed.expectedTotal) {
    const setsList = await fetchTcgdexSetsList(lang);
    const matchingSets = setsList.filter(
      (s) =>
        s.cardCount?.official === parsed.expectedTotal ||
        s.cardCount?.total === parsed.expectedTotal,
    );
    for (const s of matchingSets) {
      expectedTotalSetIds.add(s.id.toLowerCase());
    }

    if (matchingSets.length > 0 && matchingSets.length <= 6) {
      const loadedSets = await Promise.all(
        matchingSets.map((ms) => fetchTcgdexSet(ms.id, lang)),
      );
      for (const sd of loadedSets) {
        if (!sd?.cards) continue;
        for (const c of sd.cards) {
          if (!isMatchingCardNumber(c.localId, parsed.cardNumber)) continue;
          if (
            parsed.kind === 'name_number' &&
            !normalizeCardLookup(c.name).includes(normalizeCardLookup(parsed.nameQuery))
          ) {
            continue;
          }
          if (category && !matchesCategory(c, category)) continue;
          if (rarity && !matchesRarityFilter(c.rarity, rarity)) continue;
          expectedSetCards.push(c);
        }
      }
    }
  }

  const queryLangList = async (targetLang: CardLanguage): Promise<TcgdexCardBrief[]> => {
    const params = new URLSearchParams();

    if (parsed.kind === 'number') {
      params.set('localId', stripLeadingZeros(parsed.cardNumber));
    } else if (parsed.kind === 'name_number') {
      params.set('name', parsed.nameQuery);
      params.set('localId', stripLeadingZeros(parsed.cardNumber));
    } else if (parsed.kind === 'name') {
      params.set('name', parsed.nameQuery);
    }

    if (rarity) {
      params.set('rarity', targetLang === 'en' ? mapRarityToTcgdexEn(rarity) : rarity);
    }
    if (category) {
      params.set('category', mapCategoryForLang(category, targetLang));
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const r = await fetch(`${API_BASE}/${targetLang}/cards?${params.toString()}`, {
        signal: controller.signal,
      });
      if (!r.ok) return [];
      let list = (await r.json()) as TcgdexCardBrief[];
      if (!Array.isArray(list)) return [];

      if (parsed.kind === 'number' || parsed.kind === 'name_number') {
        list = prioritizeNumberMatches(list, parsed.cardNumber, expectedTotalSetIds);
      }
      return list;
    } catch {
      return [];
    } finally {
      clearTimeout(timer);
    }
  };

  let list = await queryLangList(lang);

  // Merge EN results for classic sets or empty PT queries (crucial for searching by number across all eras!)
  if (lang !== 'en' && (list.length === 0 || parsed.kind === 'number' || parsed.kind === 'name_number')) {
    const enList = await queryLangList('en');
    if (list.length === 0) {
      list = enList;
    } else if (enList.length > 0) {
      const seenIds = new Set(list.map((c) => c.id.toLowerCase()));
      for (const c of enList) {
        if (!seenIds.has(c.id.toLowerCase())) {
          seenIds.add(c.id.toLowerCase());
          list.push(c);
        }
      }
    }
  }

  // Fallback to SVE Energies if filtering Energy returned nothing
  if (list.length === 0 && category === 'Energy') {
    const sveDetail = await fetchTcgdexSet('sve', lang);
    if (sveDetail?.cards) {
      const normQ = normalizeCardLookup(rawQuery);
      list = normQ
        ? sveDetail.cards.filter((c) => normalizeCardLookup(c.name).includes(normQ))
        : sveDetail.cards;
    }
  }

  // Put exact set-total matches from slash queries ("199/165") at the very top, deduped
  const combinedMap = new Map<string, TcgdexCardBrief>();
  for (const c of expectedSetCards) {
    combinedMap.set(c.id.toLowerCase(), c);
  }
  const withImage: TcgdexCardBrief[] = [];
  const withoutImage: TcgdexCardBrief[] = [];
  for (const c of list) {
    if (combinedMap.has(c.id.toLowerCase())) continue;
    if (c.image || c.directLargeImage) withImage.push(c);
    else withoutImage.push(c);
  }

  return saveSearchCache({
    cards: [...combinedMap.values(), ...withImage, ...withoutImage],
    setInfo: null,
  });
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
  memGithubRawCache.clear();
  inflightGithubRaw.clear();
  memCatalogSearchCache.clear();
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
