import type {
  BinderSlot,
  CachedCardEntry,
  CardLanguage,
  CatalogSearchParams,
  PokemonCardData,
} from '../types/binder';
import {
  buildImageHierarchy,
  findSet,
  limitlessUrl,
  pocketLimitlessUrl,
  PRIORITY_TCGDEX_SETS,
  proxiedPtcgIoUrl,
  PT_BR_CARD_ALIASES,
  ptcgIoUrl,
  stripLeadingZeros,
  tcgdexUrl,
  tcgplayerCdnUrls,
  wrapPtcgIoProxy,
} from './setSync';
import {
  clearTcgdexCache,
  extractTcgplayerProductId,
  fetchGithubSetMetadataMap,
  fetchTcgdexCardDetail,
  fetchTcgdexRarities,
  fetchTcgdexSet,
  fetchTcgdexSetsList,
  findCardByNumberInSet,
  findCardInSets,
  normalizeCardLookup,
  parseCatalogSearchQuery,
  searchTcgdexCatalog,
  type GithubCardMeta,
  type TcgdexCardBrief,
  type TcgdexSetSummary,
} from './tcgdexRuntime';
import { formatRarityLabel, pickBestRarity } from './rarityUtils';

const CACHE_STORAGE_KEY = 'pokevault_tcg_card_cache_v11';
const CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days

const memoryCache = new Map<string, CachedCardEntry>();
const inflightRequests = new Map<string, Promise<CachedCardEntry>>();

let cacheLoaded = false;

function ensureCacheLoaded(): void {
  if (cacheLoaded) return;
  cacheLoaded = true;
  try {
    localStorage.removeItem('pokevault_tcg_card_cache_v1');
    localStorage.removeItem('pokevault_tcg_card_cache_v2');
    localStorage.removeItem('pokevault_tcg_card_cache_v3');
    localStorage.removeItem('pokevault_tcg_card_cache_v4');
    localStorage.removeItem('pokevault_tcg_card_cache_v5');
    localStorage.removeItem('pokevault_tcg_card_cache_v6');
    localStorage.removeItem('pokevault_tcg_card_cache_v7');
    localStorage.removeItem('pokevault_tcg_card_cache_v8');
    localStorage.removeItem('pokevault_tcg_card_cache_v9');
    localStorage.removeItem('pokevault_tcg_card_cache_v10');
    const raw = localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, CachedCardEntry>;
    const now = Date.now();
    for (const [key, entry] of Object.entries(parsed)) {
      if (
        entry &&
        entry.status === 'success' &&
        entry.card &&
        typeof entry.cachedAt === 'number' &&
        now - entry.cachedAt < CACHE_TTL_MS
      ) {
        memoryCache.set(key, entry);
      }
    }
  } catch {
    // Ignore corrupted cache
  }
}

function persistCache(): void {
  try {
    const obj: Record<string, CachedCardEntry> = {};
    for (const [key, val] of memoryCache.entries()) {
      if (val.status === 'success' && val.card) {
        obj[key] = val;
      }
    }
    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(obj));
  } catch {
    // Quota exceeded or private mode
  }
}

export function clearCardCache(): void {
  memoryCache.clear();
  clearTcgdexCache();
  try {
    localStorage.removeItem('pokevault_tcg_card_cache_v1');
    localStorage.removeItem('pokevault_tcg_card_cache_v2');
    localStorage.removeItem('pokevault_tcg_card_cache_v3');
    localStorage.removeItem('pokevault_tcg_card_cache_v4');
    localStorage.removeItem('pokevault_tcg_card_cache_v5');
    localStorage.removeItem('pokevault_tcg_card_cache_v6');
    localStorage.removeItem('pokevault_tcg_card_cache_v7');
    localStorage.removeItem('pokevault_tcg_card_cache_v8');
    localStorage.removeItem('pokevault_tcg_card_cache_v9');
    localStorage.removeItem('pokevault_tcg_card_cache_v10');
    localStorage.removeItem(CACHE_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function getSlotCacheKey(baseCacheKey: string, lang: CardLanguage = 'en'): string {
  return `${lang}:${baseCacheKey}`;
}

export function getCachedCard(
  baseCacheKey: string,
  lang: CardLanguage = 'en',
): CachedCardEntry | undefined {
  ensureCacheLoaded();
  return memoryCache.get(getSlotCacheKey(baseCacheKey, lang));
}

export function primeCardCache(
  baseCacheKey: string,
  card: PokemonCardData,
  lang: CardLanguage = 'en',
): void {
  if (!baseCacheKey || !card) return;
  ensureCacheLoaded();
  const entry: CachedCardEntry = {
    status: 'success',
    card: enrichCardHdImages(card, lang),
    cachedAt: Date.now(),
  };
  memoryCache.set(getSlotCacheKey(baseCacheKey, lang), entry);
  if (card.language && card.language !== lang) {
    memoryCache.set(getSlotCacheKey(baseCacheKey, card.language), entry);
  }
  persistCache();
}

export function getCacheStats(): { count: number } {
  ensureCacheLoaded();
  return { count: memoryCache.size };
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 10000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

function buildHdFallbackChain(
  largeUrl: string,
  smallUrl: string,
  dexNumbers?: number[],
  extraUrls: string[] = [],
  setCode?: string,
  cardNumber?: string,
  lang: CardLanguage = 'en',
  allowPokedexFallback = false,
): string[] {
  const candidates: string[] = [];

  if (largeUrl) {
    candidates.push(largeUrl);
    if (!largeUrl.startsWith('/api/')) {
      candidates.push(`/api/tcg/image?url=${encodeURIComponent(largeUrl)}`);
    }
  }

  for (const extra of extraUrls) {
    if (extra) {
      candidates.push(extra);
      if (!extra.startsWith('/api/')) {
        candidates.push(`/api/tcg/image?url=${encodeURIComponent(extra)}`);
      }
    }
  }

  if (setCode && cardNumber) {
    const mappedLang: 'pt' | 'en' = lang === 'pt' ? 'pt' : 'en';
    candidates.push(...buildImageHierarchy(setCode, cardNumber, mappedLang));
  }

  if (smallUrl && smallUrl !== largeUrl) {
    candidates.push(smallUrl);
    if (!smallUrl.startsWith('/api/')) {
      candidates.push(`/api/tcg/image?url=${encodeURIComponent(smallUrl)}`);
    }
  }

  if (allowPokedexFallback && dexNumbers && dexNumbers.length > 0 && dexNumbers[0] > 0) {
    const dexArt = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${dexNumbers[0]}.png`;
    candidates.push(dexArt);
    candidates.push(`/api/tcg/image?url=${encodeURIComponent(dexArt)}`);
  }

  return Array.from(new Set(candidates.filter(Boolean)));
}

function enrichCardHdImages(
  card: PokemonCardData,
  lang: CardLanguage = 'en',
): PokemonCardData {
  // Always proxy images.pokemontcg.io URLs so HTTP 404 card-back PNGs trigger <img onError>
  const large = wrapPtcgIoProxy(card.images.large || card.images.small);
  const small = wrapPtcgIoProxy(card.images.small || card.images.large);
  const wrappedExtras = (card.fallbackImages ?? []).map((u) => wrapPtcgIoProxy(u));
  const resolvedRarity = formatRarityLabel(
    pickBestRarity(card.rarity, undefined, card.supertype, card.name),
    lang,
  );
  return {
    ...card,
    rarity: resolvedRarity,
    language: card.language ?? lang,
    images: { small, large },
    fallbackImages: buildHdFallbackChain(
      large,
      small,
      card.nationalPokedexNumbers,
      wrappedExtras,
      card.set?.id,
      card.number,
      lang,
      card.source === 'pokedex',
    ),
  };
}

async function lookupViaServer(
  slot: BinderSlot,
  lang: CardLanguage,
): Promise<PokemonCardData | null> {
  const params = new URLSearchParams();
  if (slot.setId && slot.cardNumber) {
    const mapped = findSet(slot.setId);
    params.set('setId', mapped?.ptcgIo || slot.setId);
    params.set('number', slot.cardNumber);
  } else if (slot.cardName) {
    const norm = normalizeCardLookup(slot.cardName);
    const aliased = PT_BR_CARD_ALIASES[norm] ?? slot.cardName;
    params.set('name', aliased);
  } else {
    return null;
  }

  const res = await fetchJsonWithTimeout<{ card?: PokemonCardData | null }>(
    `/api/tcg/lookup?${params.toString()}`,
    12000,
  );
  return res.card ? enrichCardHdImages(res.card, lang) : null;
}

const clientGithubSetCache = new Map<string, PokemonCardData[]>();

async function lookupFromGithubSet(
  setId: string,
  cardNumber: string,
  lang: CardLanguage,
): Promise<PokemonCardData | null> {
  const mapped = findSet(setId);
  const canonicalSetId = mapped?.ptcgIo || setId.toLowerCase();
  const numLower = cardNumber.toLowerCase();
  const stripped = stripLeadingZeros(cardNumber).toLowerCase();

  try {
    let setCards = clientGithubSetCache.get(canonicalSetId);
    if (!setCards) {
      const rawList = await fetchJsonWithTimeout<
        Array<{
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
        }>
      >(
        `https://raw.githubusercontent.com/PokemonTCG/pokemon-tcg-data/master/cards/en/${encodeURIComponent(canonicalSetId)}.json`,
        10000,
      );

      setCards = rawList.map((c) => {
        const large =
          c.images?.large ||
          ptcgIoUrl(canonicalSetId, c.number, true) ||
          limitlessUrl(canonicalSetId, c.number) ||
          '';
        const small =
          c.images?.small ||
          ptcgIoUrl(canonicalSetId, c.number, false) ||
          large;

        return enrichCardHdImages(
          {
            id: c.id,
            name: c.name,
            number: c.number,
            rarity: c.rarity,
            supertype: c.supertype,
            artist: c.artist,
            hp: c.hp,
            types: c.types,
            nationalPokedexNumbers: c.nationalPokedexNumbers,
            set: {
              id: canonicalSetId,
              name: mapped?.name || canonicalSetId.toUpperCase(),
              series: 'Pokémon TCG',
              printedTotal: rawList.length,
            },
            images: { small, large },
            source: 'pokemon-tcg-data',
          },
          lang,
        );
      });
      clientGithubSetCache.set(canonicalSetId, setCards);
    }

    return (
      setCards.find((c) => c.number.toLowerCase() === numLower) ??
      setCards.find((c) => c.number.toLowerCase() === stripped) ??
      null
    );
  } catch {
    return null;
  }
}

function resolveGallerySubsetId(setId: string, cardNumber?: string): string | null {
  if (!cardNumber) return null;
  const num = cardNumber.trim().toUpperCase();
  const base = findSet(setId)?.tcgdexSet || setId.toLowerCase();
  if (/^TG\d+$/i.test(num)) {
    if (base === 'swsh9') return 'swsh9tg';
    if (base === 'swsh10') return 'swsh10tg';
    if (base === 'swsh11') return 'swsh11tg';
    if (base === 'swsh12') return 'swsh12tg';
  }
  if (/^GG\d+$/i.test(num) && (base === 'swsh12.5' || base === 'swsh12pt5')) {
    return 'swsh12.5gg';
  }
  if (/^SV\d+$/i.test(num)) {
    if (base === 'swsh4.5' || base === 'swsh45') return 'swsh4.5sv';
    if (base === 'sm115') return 'sma';
  }
  return null;
}

function buildTcgdexSetCandidates(setId: string, cardNumber?: string): string[] {
  const mapped = findSet(setId);
  const candidates: string[] = [];
  const gallerySubset = resolveGallerySubsetId(setId, cardNumber);
  if (gallerySubset) candidates.push(gallerySubset);
  if (mapped?.tcgdexSet) candidates.push(mapped.tcgdexSet);
  const lower = setId.toLowerCase();
  candidates.push(lower);
  if (lower.includes('pt')) {
    const withDot = lower.replace('pt', '.');
    candidates.push(withDot);
    const padded = withDot.replace(/^(sv)(\d)(?=\.)/, '$10$2');
    if (padded !== withDot) candidates.push(padded);
  }
  const svPadded = lower.replace(/^(sv)(\d)$/, '$10$2');
  if (svPadded !== lower) candidates.push(svPadded);
  return Array.from(new Set(candidates));
}

function extractSetIdFromBrief(brief: TcgdexCardBrief): string {
  const suffix = `-${brief.localId}`;
  if (brief.localId && brief.id.endsWith(suffix) && brief.id.length > suffix.length) {
    return brief.id.slice(0, -suffix.length);
  }
  const lastDash = brief.id.lastIndexOf('-');
  if (lastDash > 0) {
    return brief.id.slice(0, lastDash);
  }
  return brief.id || 'tcgdex';
}

async function mapTcgdexCardToPokemonData(
  brief: TcgdexCardBrief,
  lang: CardLanguage,
  setMeta?: { id: string; name: string; printedTotal?: number },
  enrichDetail = true,
  ghMetaMap?: Map<string, GithubCardMeta> | null,
): Promise<PokemonCardData | null> {
  const hasNativeImage = Boolean(brief.image);
  const hasDirectImage = Boolean(brief.directLargeImage || brief.directSmallImage);
  // Always fetch TCGdex detail when native image is missing so we can extract thirdParty.tcgplayer CDN artwork
  const needsDetail = enrichDetail && (!hasNativeImage || !hasDirectImage || !brief.rarity);
  const detail = needsDetail ? await fetchTcgdexCardDetail(brief.id, lang) : null;
  const resolvedSetId = detail?.set?.id || setMeta?.id || extractSetIdFromBrief(brief);
  const mapped = findSet(resolvedSetId);
  const baseImage = detail?.image || brief.image;
  const tcgpId = extractTcgplayerProductId(detail);
  const tcgpCdn = tcgpId ? tcgplayerCdnUrls(tcgpId) : null;

  const ghMap =
    ghMetaMap !== undefined
      ? ghMetaMap
      : await fetchGithubSetMetadataMap(mapped?.ptcgIo || resolvedSetId).catch(() => null);
  const localId = detail?.localId || brief.localId;
  const ghMatch =
    ghMap?.get(localId.toLowerCase()) ??
    ghMap?.get(stripLeadingZeros(localId).toLowerCase());

  const ghLarge = ghMatch?.images?.large ? wrapPtcgIoProxy(ghMatch.images.large) : null;
  const ghSmall = ghMatch?.images?.small ? wrapPtcgIoProxy(ghMatch.images.small) : null;
  const hasVerifiedTcgScan = Boolean(baseImage || mapped?.tcgdexAssetSet || ghLarge);

  let large = brief.directLargeImage || (baseImage ? `${baseImage}/high.webp` : '');
  let small = brief.directSmallImage || (baseImage ? `${baseImage}/low.webp` : '');
  const extraFallbacks: string[] = [];

  if (baseImage) {
    extraFallbacks.push(`${baseImage}/high.png`);
  }
  // Never mix TCGdex thirdParty.tcgplayer IDs into cards that already have verified TCGdex/pokemon-tcg-data scans
  // (TCGdex occasionally maps Trainer Gallery cards like swsh9tg TG06/TG07/TG08 to the regular set's TCGplayer productId)
  if (!hasVerifiedTcgScan && tcgpCdn) {
    extraFallbacks.push(tcgpCdn.large);
    extraFallbacks.push(tcgpCdn.small);
  }
  if (ghLarge) extraFallbacks.push(ghLarge);
  if (ghSmall) extraFallbacks.push(ghSmall);

  // Fallback for ALL promo, classic, sub-set & energy cards without TCGdex image property
  if (!large) {
    const preferLang: 'pt' | 'en' = lang === 'pt' ? 'pt' : 'en';
    const pocketUrl = pocketLimitlessUrl(resolvedSetId, localId);
    const limPref = mapped?.tpci ? limitlessUrl(mapped.tpci, localId, preferLang) : null;
    const limEn = mapped?.tpci ? limitlessUrl(mapped.tpci, localId, 'en') : null;
    const tcgdexPref = mapped?.tcgdexAssetSet
      ? tcgdexUrl(mapped.tcgdexSet || resolvedSetId, localId, preferLang)
      : null;
    const tcgdexEn = tcgdexUrl(mapped?.tcgdexSet || resolvedSetId, localId, 'en');
    const ptcgHi = ghLarge || proxiedPtcgIoUrl(mapped?.ptcgIo || resolvedSetId, localId, true);
    const ptcgLo = ghSmall || proxiedPtcgIoUrl(mapped?.ptcgIo || resolvedSetId, localId, false);

    // Order: verified TCGdex asset scan -> Limitless (PT/EN) -> Pocket -> GitHub/pokemontcg.io proxied -> TCGplayer (last resort only)
    large = tcgdexPref || pocketUrl || limPref || limEn || ghLarge || tcgdexEn || ptcgHi || tcgpCdn?.large || '';
    small = tcgdexPref || pocketUrl || limPref || limEn || ghSmall || tcgdexEn || ptcgLo || tcgpCdn?.small || large;
    if (limEn) extraFallbacks.push(limEn);
    if (tcgdexEn) extraFallbacks.push(tcgdexEn);
    if (ptcgHi) extraFallbacks.push(ptcgHi);
    if (ptcgLo) extraFallbacks.push(ptcgLo);
  }

  if (!large) return null;

  const cardName = detail?.name || brief.name;
  const supertype = detail?.category || brief.supertype || ghMatch?.supertype;
  const bestRawRarity = pickBestRarity(
    detail?.rarity || brief.rarity,
    ghMatch?.rarity,
    supertype,
    cardName,
  );

  return enrichCardHdImages(
    {
      id: detail?.id || brief.id,
      name: cardName,
      number: localId,
      rarity: bestRawRarity,
      artist: detail?.illustrator || brief.artist || ghMatch?.artist,
      supertype,
      hp: detail?.hp ? String(detail.hp) : brief.hp || ghMatch?.hp,
      types: detail?.types || brief.types || ghMatch?.types,
      nationalPokedexNumbers:
        detail?.dexId || brief.nationalPokedexNumbers || ghMatch?.nationalPokedexNumbers,
      language: lang,
      set: {
        id: mapped?.ptcgIo || resolvedSetId,
        name: detail?.set?.name || setMeta?.name || mapped?.name || resolvedSetId.toUpperCase(),
        series: 'Pokémon TCG',
        printedTotal:
          detail?.set?.cardCount?.official ||
          detail?.set?.cardCount?.total ||
          setMeta?.printedTotal ||
          0,
      },
      images: { small: small || large, large },
      fallbackImages: extraFallbacks,
      source: hasDirectImage ? 'pokemon-tcg-data' : 'tcgdex',
    },
    lang,
  );
}

async function lookupFromTcgdexClient(
  slot: BinderSlot,
  preferredLang: CardLanguage = 'en',
): Promise<PokemonCardData | null> {
  const langOrder: CardLanguage[] =
    preferredLang === 'en' ? ['en', 'pt'] : [preferredLang, 'en'];

  if (slot.setId && slot.cardNumber) {
    const tcgdexSetIds = buildTcgdexSetCandidates(slot.setId, slot.cardNumber);
    for (const lang of langOrder) {
      for (const tcgdexSetId of tcgdexSetIds) {
        const hit = await findCardByNumberInSet(tcgdexSetId, slot.cardNumber, lang);
        if (hit) {
          const card = await mapTcgdexCardToPokemonData(
            hit.card,
            lang,
            {
              id: hit.set.id,
              name: hit.set.name,
              printedTotal: hit.set.cardCount?.official || hit.set.cards.length,
            },
            true,
          );
          if (card) return card;
        }
      }
    }
  } else if (slot.cardName) {
    const norm = normalizeCardLookup(slot.cardName);
    const englishAlias = PT_BR_CARD_ALIASES[norm] ?? slot.cardName;

    for (const lang of langOrder) {
      const searchName = lang === 'en' ? englishAlias : slot.cardName;
      const setHit = await findCardInSets(PRIORITY_TCGDEX_SETS, searchName, lang);
      if (setHit && setHit.card.image) {
        const card = await mapTcgdexCardToPokemonData(
          setHit.card,
          lang,
          {
            id: setHit.set.id,
            name: setHit.set.name,
            printedTotal: setHit.set.cardCount?.official || setHit.set.cards.length,
          },
          true,
        );
        if (card) return card;
      }

      const globalRes = await searchTcgdexCatalog({
        query: searchName,
        lang,
      });
      const withImg = globalRes.cards.filter((c) => Boolean(c.image));
      if (withImg.length > 0) {
        const lowerTarget = normalizeCardLookup(searchName);
        const exact =
          withImg.find((c) => normalizeCardLookup(c.name) === lowerTarget) ??
          withImg[withImg.length - 1];
        const card = await mapTcgdexCardToPokemonData(exact, lang, undefined, true);
        if (card) return card;
      }
    }
  }

  return null;
}

async function lookupFromPokedexClient(
  identifier: string,
  lang: CardLanguage = 'en',
): Promise<PokemonCardData | null> {
  const slug = identifier
    .trim()
    .toLowerCase()
    .replace(/\s+(ex|vmax|vstar|v|gx)$/i, '')
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  if (!slug) return null;

  try {
    const poke = await fetchJsonWithTimeout<{
      id: number;
      name: string;
      types?: Array<{ type: { name: string } }>;
      stats?: Array<{ base_stat: number; stat: { name: string } }>;
      sprites?: {
        other?: {
          'official-artwork'?: { front_default?: string };
          home?: { front_default?: string };
        };
      };
    }>(`https://pokeapi.co/api/v2/pokemon/${encodeURIComponent(slug)}`, 8000);

    const artHd =
      poke.sprites?.other?.['official-artwork']?.front_default ||
      poke.sprites?.other?.home?.front_default ||
      `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${poke.id}.png`;

    const hpStat = poke.stats?.find((s) => s.stat.name === 'hp')?.base_stat;

    return enrichCardHdImages(
      {
        id: `pokedex-${poke.id}`,
        name: poke.name.charAt(0).toUpperCase() + poke.name.slice(1),
        number: String(poke.id).padStart(3, '0'),
        rarity: 'Pokédex Oficial',
        supertype: 'Pokémon',
        hp: hpStat ? String(hpStat) : undefined,
        types: poke.types?.map((t) => t.type.name),
        nationalPokedexNumbers: [poke.id],
        language: lang,
        set: {
          id: 'pokedex',
          name: 'Pokédex Oficial',
          series: 'PokéAPI HD',
          printedTotal: 1025,
        },
        images: { small: artHd, large: artHd },
        source: 'pokedex',
      },
      lang,
    );
  } catch {
    return null;
  }
}

async function fallbackDirectLookup(
  slot: BinderSlot,
  lang: CardLanguage,
): Promise<PokemonCardData | null> {
  if (slot.setId && slot.cardNumber) {
    const mapped = findSet(slot.setId);
    const ptcgSetId = mapped?.ptcgIo || slot.setId.toLowerCase();
    const stripped = stripLeadingZeros(slot.cardNumber);

    // 1. Official GitHub pokemon-tcg-data CDN (HD _hires.png)
    const githubCard = await lookupFromGithubSet(slot.setId, slot.cardNumber, lang);
    if (githubCard) return githubCard;

    // 2. Official api.pokemontcg.io
    try {
      const q = `set.id:${ptcgSetId} number:${stripped}`;
      const json = await fetchJsonWithTimeout<{ data?: PokemonCardData[] }>(
        `https://api.pokemontcg.io/v2/cards?q=${encodeURIComponent(q)}&pageSize=1`,
        10000,
      );
      if (json.data?.[0]) {
        return enrichCardHdImages({ ...json.data[0], source: 'pokemontcg-api' }, lang);
      }
    } catch {
      // ignore 404 / 500
    }

    // 3. Direct LimitlessTCG / TCGdex URL fallback if set is mapped
    if (mapped) {
      const mappedLang: 'pt' | 'en' = lang === 'pt' ? 'pt' : 'en';
      const directHd =
        limitlessUrl(slot.setId, slot.cardNumber, mappedLang) ||
        limitlessUrl(slot.setId, slot.cardNumber, 'en') ||
        tcgdexUrl(slot.setId, slot.cardNumber, mappedLang) ||
        tcgdexUrl(slot.setId, slot.cardNumber, 'en') ||
        proxiedPtcgIoUrl(slot.setId, slot.cardNumber, true);
      if (directHd) {
        return enrichCardHdImages(
          {
            id: `${mapped.tpci}-${stripped}`,
            name: `${mapped.name} #${stripped}`,
            number: stripped,
            set: {
              id: mapped.ptcgIo || mapped.tpci.toLowerCase(),
              name: mapped.name,
              series: 'Pokémon TCG',
              printedTotal: 0,
            },
            images: { small: directHd, large: directHd },
            source: 'pokemon-tcg-data',
          },
          lang,
        );
      }
    }

    // 4. Pokédex Oficial fallback for 151 set numbers (1..151 match National Dex)
    if ((ptcgSetId === 'sv3pt5' || slot.setId.toLowerCase() === 'mew') && /^\d+$/.test(stripped)) {
      const numVal = Number.parseInt(stripped, 10);
      if (numVal >= 1 && numVal <= 151) {
        const dexCard = await lookupFromPokedexClient(String(numVal), lang);
        if (dexCard) return dexCard;
      }
    }
  } else if (slot.cardName) {
    // 1. Official api.pokemontcg.io by name
    const norm = normalizeCardLookup(slot.cardName);
    const searchName = PT_BR_CARD_ALIASES[norm] ?? slot.cardName;
    try {
      const safe = searchName.replace(/"/g, '').trim();
      const json = await fetchJsonWithTimeout<{ data?: PokemonCardData[] }>(
        `https://api.pokemontcg.io/v2/cards?q=${encodeURIComponent(`name:"${safe}"`)}&orderBy=-set.releaseDate&pageSize=1`,
        10000,
      );
      if (json.data?.[0]) {
        return enrichCardHdImages({ ...json.data[0], source: 'pokemontcg-api' }, lang);
      }
    } catch {
      // ignore 404 / 500
    }

    // 2. Pokédex Oficial fallback
    const dexCard = await lookupFromPokedexClient(searchName, lang);
    if (dexCard) return dexCard;
  }

  return null;
}

const MAX_CONCURRENT = 6;
let activeCount = 0;
const waitQueue: Array<() => void> = [];

async function withConcurrencyLimit<T>(fn: () => Promise<T>): Promise<T> {
  if (activeCount >= MAX_CONCURRENT) {
    await new Promise<void>((resolve) => waitQueue.push(resolve));
  }
  activeCount++;
  try {
    return await fn();
  } finally {
    activeCount--;
    const next = waitQueue.shift();
    if (next) next();
  }
}

export async function fetchCardForSlot(
  slot: BinderSlot,
  forceRefresh = false,
  lang: CardLanguage = 'en',
): Promise<CachedCardEntry> {
  ensureCacheLoaded();

  if (slot.kind === 'empty' || !slot.cacheKey) {
    return { status: 'not_found', card: null, cachedAt: Date.now() };
  }

  const scopedKey = getSlotCacheKey(slot.cacheKey, lang);

  if (!forceRefresh) {
    const cached = memoryCache.get(scopedKey);
    if (cached && cached.status === 'success' && cached.card) {
      return cached;
    }
  }

  const existingInflight = inflightRequests.get(scopedKey);
  if (existingInflight) {
    return existingInflight;
  }

  const promise = withConcurrencyLimit(async (): Promise<CachedCardEntry> => {
    let foundCard: PokemonCardData | null = null;

    // 1. Prioritize tcgdexRuntime directly (instant 2-level cache, supports PT/EN/ES/JA HD scans)
    foundCard = await lookupFromTcgdexClient(slot, lang);

    // 2. Server-side multi-source lookup (GitHub pokemon-tcg-data HD + TCGdex HD + pokemontcg.io + Pokédex)
    if (!foundCard) {
      try {
        foundCard = await lookupViaServer(slot, lang);
      } catch {
        foundCard = null;
      }
    }

    // 3. Resilient client-side fallback chain (GitHub HD -> pokemontcg.io -> LimitlessTCG -> Pokédex Oficial)
    if (!foundCard) {
      foundCard = await fallbackDirectLookup(slot, lang);
    }

    const entry: CachedCardEntry = {
      status: foundCard ? 'success' : 'not_found',
      card: foundCard,
      cachedAt: Date.now(),
    };

    if (entry.status === 'success') {
      memoryCache.set(scopedKey, entry);
      persistCache();
    }
    return entry;
  }).finally(() => {
    inflightRequests.delete(scopedKey);
  });

  inflightRequests.set(scopedKey, promise);
  return promise;
}

export interface CatalogSearchResult {
  cards: PokemonCardData[];
  totalMatched: number;
  hasMore: boolean;
  nextOffset: number;
}

export async function searchCardsCatalog(
  params: CatalogSearchParams,
  limit = 40,
  offset = 0,
): Promise<CatalogSearchResult> {
  const { query, setId, rarity, category, lang } = params;
  const trimmedQuery = query.trim();

  if (!trimmedQuery && !setId && !rarity && !category) {
    return { cards: [], totalMatched: 0, hasMore: false, nextOffset: 0 };
  }

  const parsedQuery = parseCatalogSearchQuery(trimmedQuery);
  const normQuery = normalizeCardLookup(trimmedQuery);
  const aliasedQuery =
    parsedQuery.kind === 'name' && lang === 'en' && PT_BR_CARD_ALIASES[normQuery]
      ? PT_BR_CARD_ALIASES[normQuery]
      : trimmedQuery;

  const { cards: rawBriefs, setInfo } = await searchTcgdexCatalog({
    query: aliasedQuery,
    setId,
    rarity,
    category,
    lang,
  });

  const safeOffset = Math.max(0, offset);
  const safeLimit = Math.max(1, limit);
  const sliced = rawBriefs.slice(safeOffset, safeOffset + safeLimit);
  const nextOffset = Math.min(rawBriefs.length, safeOffset + sliced.length);
  const hasMore = nextOffset < rawBriefs.length;

  // Warm authoritative pokemon-tcg-data metadata for every distinct set in results (1 JSON per set)
  const distinctSets = new Set<string>();
  for (const brief of sliced) {
    const sid = setInfo?.id || extractSetIdFromBrief(brief) || setId;
    if (sid) distinctSets.add(sid);
  }
  const ghMaps = new Map<string, Map<string, GithubCardMeta> | null>();
  await Promise.all(
    Array.from(distinctSets)
      .slice(0, 12)
      .map(async (sid) => {
        const mapped = findSet(sid);
        const m = await fetchGithubSetMetadataMap(mapped?.ptcgIo || sid).catch(() => null);
        ghMaps.set(sid.toLowerCase(), m);
      }),
  );

  // Map brief results and ensure rarity/illustrator metadata is resolved for displayed cards
  const mappedCards = await Promise.all(
    sliced.map(async (brief, index) => {
      const derivedSet = setInfo?.id || extractSetIdFromBrief(brief) || setId;
      const ghMap = derivedSet ? ghMaps.get(derivedSet.toLowerCase()) ?? null : null;
      // Fetch detail for cards missing both native TCGdex image and direct verified scan (or missing rarity)
      const needsDetail = !brief.rarity || (!brief.image && !brief.directLargeImage) || index < 16;

      const card = await mapTcgdexCardToPokemonData(
        brief,
        lang,
        setInfo
          ? {
              id: setInfo.id,
              name: setInfo.name,
              printedTotal: setInfo.cardCount?.official || setInfo.cards.length,
            }
          : undefined,
        needsDetail,
        ghMap,
      );
      if (card) return card;

      const fallbackSet = derivedSet || 'sv3pt5';
      const mapped = findSet(fallbackSet);
      const ghMatch =
        ghMap?.get(brief.localId.toLowerCase()) ??
        ghMap?.get(stripLeadingZeros(brief.localId).toLowerCase());
      const preferLang: 'pt' | 'en' = lang === 'pt' ? 'pt' : 'en';
      const fallbackUrl =
        (mapped?.tcgdexAssetSet ? tcgdexUrl(fallbackSet, brief.localId, preferLang) : null) ||
        (ghMatch?.images?.large ? wrapPtcgIoProxy(ghMatch.images.large) : null) ||
        pocketLimitlessUrl(fallbackSet, brief.localId) ||
        (mapped?.tpci ? limitlessUrl(mapped.tpci, brief.localId, preferLang) : null) ||
        (mapped?.tpci ? limitlessUrl(mapped.tpci, brief.localId, 'en') : null) ||
        tcgdexUrl(fallbackSet, brief.localId, 'en') ||
        proxiedPtcgIoUrl(fallbackSet, brief.localId, true) ||
        '';
      if (!fallbackUrl) return null;

      return enrichCardHdImages(
        {
          id: brief.id,
          name: brief.name,
          number: brief.localId,
          rarity: pickBestRarity(brief.rarity || rarity, ghMatch?.rarity, ghMatch?.supertype, brief.name),
          supertype: ghMatch?.supertype,
          language: lang,
          set: {
            id: mapped?.ptcgIo || fallbackSet,
            name: setInfo?.name || mapped?.name || fallbackSet.toUpperCase(),
            series: 'Pokémon TCG',
            printedTotal: setInfo?.cardCount?.official || 0,
          },
          images: { small: fallbackUrl, large: fallbackUrl },
          source: 'tcgdex',
        },
        lang,
      );
    }),
  );

  let results = mappedCards.filter((c): c is PokemonCardData => c !== null);

  // Pokédex fallback when searching by name (only if not purely a collector number) with no TCGdex results
  if (
    safeOffset === 0 &&
    results.length === 0 &&
    trimmedQuery &&
    parsedQuery.kind === 'name' &&
    !setId &&
    !rarity
  ) {
    const dexCard = await lookupFromPokedexClient(aliasedQuery || trimmedQuery, lang);
    if (dexCard) {
      results = [dexCard];
    }
  }

  return {
    cards: results,
    totalMatched: rawBriefs.length > 0 ? rawBriefs.length : results.length,
    hasMore,
    nextOffset,
  };
}

export function getBinderLineForCard(card: PokemonCardData): string {
  if (card.set.id && card.set.id !== 'tcgdex' && card.set.id !== 'pokedex') {
    const mapped = findSet(card.set.id);
    const preferredSet = mapped?.ptcgIo || card.set.id.toLowerCase();
    const cleanNum = stripLeadingZeros(card.number);
    return `${preferredSet} ${cleanNum}`;
  }
  return card.name;
}

export {
  fetchTcgdexSet,
  fetchTcgdexSetsList,
  fetchTcgdexRarities,
  type TcgdexSetSummary,
};
