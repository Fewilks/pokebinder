import type { BinderSlot, PokemonCardData } from '../types/binder';
import { findSet, stripLeadingZeros } from './setSync';

export interface CardMetadataEnrichment {
  cacheKey: string;
  enrichedTypes?: string[];
  enrichedSupertype?: string;
  enrichedRarity?: string;
  fetchedAt: number;
}

interface TcgdexCardMetaResponse {
  id?: string;
  rarity?: string;
  category?: string;
  types?: string[];
}

const META_LS_KEY = 'pokebinder_card_meta_v1';
const META_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

const memMetaCache = new Map<string, CardMetadataEnrichment>();
const inflightMeta = new Map<string, Promise<CardMetadataEnrichment | null>>();
let metaCacheLoaded = false;

function ensureMetaCacheLoaded(): void {
  if (metaCacheLoaded) return;
  metaCacheLoaded = true;
  try {
    const raw = localStorage.getItem(META_LS_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, CardMetadataEnrichment>;
    const now = Date.now();
    for (const [k, v] of Object.entries(parsed)) {
      if (v && typeof v.fetchedAt === 'number' && now - v.fetchedAt < META_TTL_MS) {
        memMetaCache.set(k, v);
      }
    }
  } catch {
    // ignore corrupted cache
  }
}

function persistMetaCache(): void {
  try {
    const obj: Record<string, CardMetadataEnrichment> = {};
    for (const [k, v] of memMetaCache.entries()) {
      obj[k] = v;
    }
    localStorage.setItem(META_LS_KEY, JSON.stringify(obj));
  } catch {
    // ignore quota
  }
}

export function getMetadataKey(
  card: PokemonCardData | null,
  slot?: BinderSlot | null,
): string {
  if (card?.set?.id && card?.number) {
    return `card:${card.set.id.toLowerCase()}:${card.number.toLowerCase()}`;
  }
  if (card?.id) return `id:${card.id.toLowerCase()}`;
  if (slot?.cacheKey) return `slot:${slot.cacheKey}`;
  return '';
}

export function getCachedCardMetadata(
  card: PokemonCardData | null,
  slot?: BinderSlot | null,
): CardMetadataEnrichment | null {
  ensureMetaCacheLoaded();
  const key = getMetadataKey(card, slot);
  if (!key) return null;
  return memMetaCache.get(key) ?? null;
}

function buildTcgdexSetCandidates(setId: string): string[] {
  const mapped = findSet(setId);
  const candidates: string[] = [];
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

async function fetchTcgdexMetaDetail(
  card: PokemonCardData | null,
  slot?: BinderSlot | null,
): Promise<TcgdexCardMetaResponse | null> {
  const rawSetId = card?.set?.id || slot?.setId;
  const rawNum = card?.number || slot?.cardNumber;

  if (rawSetId && rawNum && rawSetId !== 'pokedex' && rawSetId !== 'tcgdex') {
    const setCandidates = buildTcgdexSetCandidates(rawSetId);
    const stripped = stripLeadingZeros(rawNum);
    const numCandidates = Array.from(
      new Set(
        /^\d+$/.test(stripped)
          ? [rawNum, stripped.padStart(3, '0'), stripped]
          : [rawNum, stripped],
      ),
    );

    for (const sId of setCandidates) {
      for (const n of numCandidates) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 7500);
        try {
          const res = await fetch(
            `https://api.tcgdex.net/v2/en/sets/${encodeURIComponent(sId)}/${encodeURIComponent(n)}`,
            { signal: controller.signal },
          );
          if (res.ok) {
            return (await res.json()) as TcgdexCardMetaResponse;
          }
        } catch {
          // try next candidate
        } finally {
          clearTimeout(timer);
        }
      }
    }
  }

  if (card?.id && !card.id.startsWith('pokedex-')) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7500);
    try {
      const res = await fetch(
        `https://api.tcgdex.net/v2/en/cards/${encodeURIComponent(card.id)}`,
        { signal: controller.signal },
      );
      if (res.ok) {
        return (await res.json()) as TcgdexCardMetaResponse;
      }
    } catch {
      // ignore
    } finally {
      clearTimeout(timer);
    }
  }

  return null;
}

export async function fetchMetadataForCard(
  card: PokemonCardData | null,
  slot?: BinderSlot | null,
): Promise<CardMetadataEnrichment | null> {
  ensureMetaCacheLoaded();
  const key = getMetadataKey(card, slot);
  if (!key) return null;

  const cached = memMetaCache.get(key);
  if (cached) return cached;

  const inflight = inflightMeta.get(key);
  if (inflight) return inflight;

  const promise = (async (): Promise<CardMetadataEnrichment | null> => {
    const detail = await fetchTcgdexMetaDetail(card, slot);
    const enrichment: CardMetadataEnrichment = {
      cacheKey: key,
      enrichedTypes: detail?.types,
      enrichedSupertype: detail?.category,
      enrichedRarity: detail?.rarity,
      fetchedAt: Date.now(),
    };
    memMetaCache.set(key, enrichment);
    persistMetaCache();
    return enrichment;
  })().finally(() => {
    inflightMeta.delete(key);
  });

  inflightMeta.set(key, promise);
  return promise;
}

export async function fetchBinderMetadataBatch(
  entries: Array<{ card: PokemonCardData | null; slot: BinderSlot }>,
  options: {
    onItemResolved?: (done: number, total: number) => void;
    signal?: AbortSignal;
  } = {},
): Promise<void> {
  const { onItemResolved, signal } = options;
  const uniqueMap = new Map<string, { card: PokemonCardData | null; slot: BinderSlot }>();

  for (const item of entries) {
    const key = getMetadataKey(item.card, item.slot);
    if (!key) continue;
    const cached = getCachedCardMetadata(item.card, item.slot);
    const hasTypes = Boolean(item.card?.types?.length || cached?.enrichedTypes?.length);
    const hasRarity = Boolean(item.card?.rarity || cached?.enrichedRarity);
    if ((hasTypes && hasRarity) || item.card?.source === 'pokedex' || cached) {
      continue;
    }
    uniqueMap.set(key, item);
  }

  const queue = Array.from(uniqueMap.values());
  const total = queue.length;
  if (total === 0) {
    onItemResolved?.(0, 0);
    return;
  }

  let done = 0;
  const CONCURRENCY = 5;

  const workers = Array.from({ length: Math.min(CONCURRENCY, total) }, async () => {
    while (queue.length > 0) {
      if (signal?.aborted) return;
      const item = queue.shift();
      if (!item) break;
      await fetchMetadataForCard(item.card, item.slot);
      done++;
      onItemResolved?.(done, total);
    }
  });

  await Promise.all(workers);
}

export function formatBrlCurrency(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
