import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const SCAN_PROMPT =
  'Analise esta foto de uma página 3x3 de pasta de Pokémon TCG. Identifique as cartas da esquerda para a direita, de cima para baixo (9 slots). Retorne APENAS uma lista com 9 linhas no formato `SET_ID NUMERO` (ex: sv3pt5 1) ou `VAZIO` se o bolso estiver vazio, sem explicações extras.';

interface RawTcgDataCard {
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
  images?: {
    small?: string;
    large?: string;
  };
}

interface RawTcgSetInfo {
  id: string;
  name: string;
  series: string;
  printedTotal: number;
  releaseDate?: string;
  ptcgoCode?: string;
}

interface NormalizedCard {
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
  fallbackImages: string[];
  source: 'pokemon-tcg-data' | 'tcgdex' | 'pokemontcg-api' | 'pokedex';
}

// In-memory caches on the server
let setsIndexCache: Map<string, RawTcgSetInfo> | null = null;
let setsIndexFetchedAt = 0;
const setCardsCache = new Map<string, { cards: NormalizedCard[]; fetchedAt: number }>();
const cardLookupCache = new Map<string, { card: NormalizedCard | null; fetchedAt: number }>();
const imageBufferCache = new Map<string, { buffer: Buffer; contentType: string; cachedAt: number }>();

const SET_CACHE_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const IMAGE_CACHE_MAX_ENTRIES = 120;

const ALLOWED_IMAGE_HOSTS = new Set([
  'images.pokemontcg.io',
  'assets.tcgdex.net',
  'raw.githubusercontent.com',
  'limitlesstcg.nyc3.cdn.digitaloceanspaces.com',
  'tcgplayer-cdn.tcgplayer.com',
]);

async function fetchWithTimeout(url: string, timeoutMs = 10000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json, image/*, */*',
        'User-Agent': 'PokeVaultBinder/1.0',
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function getSetsIndex(): Promise<Map<string, RawTcgSetInfo>> {
  const now = Date.now();
  if (setsIndexCache && now - setsIndexFetchedAt < SET_CACHE_TTL_MS) {
    return setsIndexCache;
  }

  try {
    const res = await fetchWithTimeout(
      'https://raw.githubusercontent.com/PokemonTCG/pokemon-tcg-data/master/sets/en.json',
      10000,
    );
    if (res.ok) {
      const list = (await res.json()) as RawTcgSetInfo[];
      const map = new Map<string, RawTcgSetInfo>();
      for (const item of list) {
        if (item?.id) {
          map.set(item.id.toLowerCase(), item);
          if (item.ptcgoCode) {
            const codeKey = item.ptcgoCode.toLowerCase();
            // Do not let sub-sets (e.g. swsh9tg, swsh12pt5gg, swsh45sv, sma, cel25c, me55c) overwrite the main set code
            if (!map.has(codeKey)) {
              map.set(codeKey, item);
            }
          }
        }
      }
      setsIndexCache = map;
      setsIndexFetchedAt = now;
      return map;
    }
  } catch (err) {
    console.warn('Falha ao carregar sets/en.json do GitHub:', err);
  }

  return setsIndexCache ?? new Map();
}

function buildFallbackImages(
  smallUrl: string,
  largeUrl: string,
  _dexNumbers?: number[],
  extraUrls: string[] = [],
): string[] {
  const candidates: string[] = [];

  if (largeUrl) {
    candidates.push(`/api/tcg/image?url=${encodeURIComponent(largeUrl)}`);
  }
  if (smallUrl) {
    candidates.push(smallUrl);
    candidates.push(`/api/tcg/image?url=${encodeURIComponent(smallUrl)}`);
  }
  for (const extra of extraUrls) {
    if (extra && extra !== smallUrl && extra !== largeUrl) {
      candidates.push(extra);
      candidates.push(`/api/tcg/image?url=${encodeURIComponent(extra)}`);
    }
  }

  return Array.from(new Set(candidates));
}

async function getSetCardsFromGithub(setIdInput: string): Promise<NormalizedCard[]> {
  const setsIndex = await getSetsIndex();
  const rawLower = setIdInput.toLowerCase();
  const matchedSet =
    setsIndex.get(rawLower) ??
    setsIndex.get(rawLower.replace(/\.(\d+)/g, 'pt$1')) ??
    setsIndex.get(rawLower.replace(/\.(\d+)/g, '$1'));
  const canonicalSetId = matchedSet ? matchedSet.id : rawLower;

  const cached = setCardsCache.get(canonicalSetId);
  if (cached && Date.now() - cached.fetchedAt < SET_CACHE_TTL_MS) {
    return cached.cards;
  }

  const url = `https://raw.githubusercontent.com/PokemonTCG/pokemon-tcg-data/master/cards/en/${encodeURIComponent(canonicalSetId)}.json`;
  const res = await fetchWithTimeout(url, 12000);
  if (!res.ok) {
    return [];
  }

  const rawCards = (await res.json()) as RawTcgDataCard[];
  const setMeta: RawTcgSetInfo = matchedSet ?? {
    id: canonicalSetId,
    name: canonicalSetId.toUpperCase(),
    series: 'Pokémon TCG',
    printedTotal: rawCards.length,
  };

  const normalized: NormalizedCard[] = rawCards.map((c) => {
    const small =
      c.images?.small || `https://images.pokemontcg.io/${canonicalSetId}/${c.number}.png`;
    const large =
      c.images?.large || `https://images.pokemontcg.io/${canonicalSetId}/${c.number}_hires.png`;

    return {
      id: c.id,
      name: c.name,
      number: c.number,
      rarity: c.rarity,
      artist: c.artist,
      supertype: c.supertype,
      subtypes: c.subtypes,
      hp: c.hp,
      types: c.types,
      nationalPokedexNumbers: c.nationalPokedexNumbers,
      set: {
        id: setMeta.id,
        name: setMeta.name,
        series: setMeta.series,
        printedTotal: setMeta.printedTotal,
        releaseDate: setMeta.releaseDate,
      },
      images: {
        small,
        large,
      },
      fallbackImages: buildFallbackImages(small, large, c.nationalPokedexNumbers),
      source: 'pokemon-tcg-data',
    };
  });

  setCardsCache.set(canonicalSetId, { cards: normalized, fetchedAt: Date.now() });
  return normalized;
}

function mapSetIdToTcgdex(setId: string): string[] {
  const lower = setId.toLowerCase();
  const candidates = [lower];
  // sv3pt5 -> sv03.5, swsh12pt5 -> swsh12.5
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

interface TcgdexCardDetail {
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

async function lookupFromTcgdexBySetNumber(
  setId: string,
  number: string,
): Promise<NormalizedCard | null> {
  const tcgdexSetIds = mapSetIdToTcgdex(setId);
  const stripped = number.replace(/^0+(?=\d)/, '');
  const padded3 = /^\d+$/.test(stripped) ? stripped.padStart(3, '0') : number;
  const numCandidates = Array.from(new Set([number, stripped, padded3]));

  for (const sId of tcgdexSetIds) {
    for (const num of numCandidates) {
      try {
        const res = await fetchWithTimeout(
          `https://api.tcgdex.net/v2/en/sets/${encodeURIComponent(sId)}/${encodeURIComponent(num)}`,
          8000,
        );
        if (!res.ok) continue;
        const data = (await res.json()) as TcgdexCardDetail;
        if (!data?.id || !data?.image) continue;

        const small = `${data.image}/low.png`;
        const large = `${data.image}/high.png`;
        const fallbackSmall = `https://images.pokemontcg.io/${setId.toLowerCase()}/${stripped}.png`;

        return {
          id: data.id,
          name: data.name,
          number: data.localId || stripped,
          rarity: data.rarity,
          artist: data.illustrator,
          supertype: data.category,
          hp: data.hp ? String(data.hp) : undefined,
          types: data.types,
          nationalPokedexNumbers: data.dexId,
          set: {
            id: data.set?.id || setId,
            name: data.set?.name || setId.toUpperCase(),
            series: 'Pokémon TCG',
            printedTotal: data.set?.cardCount?.official || data.set?.cardCount?.total || 0,
          },
          images: { small, large },
          fallbackImages: buildFallbackImages(small, large, data.dexId, [fallbackSmall]),
          source: 'tcgdex',
        };
      } catch {
        // try next candidate
      }
    }
  }
  return null;
}

async function lookupFromTcgdexByName(name: string): Promise<NormalizedCard | null> {
  try {
    const res = await fetchWithTimeout(
      `https://api.tcgdex.net/v2/en/cards?name=${encodeURIComponent(name)}`,
      8000,
    );
    if (!res.ok) return null;
    const list = (await res.json()) as Array<{
      id: string;
      localId: string;
      name: string;
      image?: string;
    }>;

    const withImage = list.filter((item) => Boolean(item.image));
    if (withImage.length === 0) return null;

    // Prefer exact name match, otherwise newest-looking match
    const lowerName = name.trim().toLowerCase();
    const exact =
      withImage.find((c) => c.name.toLowerCase() === lowerName) ??
      withImage[withImage.length - 1];

    const detailRes = await fetchWithTimeout(
      `https://api.tcgdex.net/v2/en/cards/${encodeURIComponent(exact.id)}`,
      8000,
    );
    if (!detailRes.ok) {
      const small = `${exact.image}/low.png`;
      const large = `${exact.image}/high.png`;
      return {
        id: exact.id,
        name: exact.name,
        number: exact.localId,
        set: { id: 'tcgdex', name: 'Pokémon TCG', series: 'Pokémon TCG', printedTotal: 0 },
        images: { small, large },
        fallbackImages: buildFallbackImages(small, large),
        source: 'tcgdex',
      };
    }

    const data = (await detailRes.json()) as TcgdexCardDetail;
    const baseImg = data.image || exact.image!;
    const small = `${baseImg}/low.png`;
    const large = `${baseImg}/high.png`;

    return {
      id: data.id,
      name: data.name,
      number: data.localId,
      rarity: data.rarity,
      artist: data.illustrator,
      supertype: data.category,
      hp: data.hp ? String(data.hp) : undefined,
      types: data.types,
      nationalPokedexNumbers: data.dexId,
      set: {
        id: data.set?.id || 'tcgdex',
        name: data.set?.name || 'Pokémon TCG',
        series: 'Pokémon TCG',
        printedTotal: data.set?.cardCount?.official || 0,
      },
      images: { small, large },
      fallbackImages: buildFallbackImages(small, large, data.dexId),
      source: 'tcgdex',
    };
  } catch {
    return null;
  }
}

async function lookupFromPokemonTcgApi(query: string, orderBy?: string): Promise<NormalizedCard | null> {
  const params = new URLSearchParams({ q: query, pageSize: '5' });
  if (orderBy) params.set('orderBy', orderBy);

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetchWithTimeout(
        `https://api.pokemontcg.io/v2/cards?${params.toString()}`,
        9000,
      );
      if (!res.ok) continue;
      const json = (await res.json()) as { data?: Array<NormalizedCard & { images: { small: string; large: string } }> };
      const first = json.data?.[0];
      if (!first) return null;

      return {
        ...first,
        fallbackImages: buildFallbackImages(
          first.images.small,
          first.images.large,
          first.nationalPokedexNumbers,
        ),
        source: 'pokemontcg-api',
      };
    } catch {
      // retry once
    }
  }
  return null;
}

async function lookupFromPokedex(name: string): Promise<NormalizedCard | null> {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/\s+(ex|vmax|vstar|v|gx)$/i, '')
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  if (!slug) return null;

  try {
    const res = await fetchWithTimeout(
      `https://pokeapi.co/api/v2/pokemon/${encodeURIComponent(slug)}`,
      8000,
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      id: number;
      name: string;
      types?: Array<{ type: { name: string } }>;
      stats?: Array<{ base_stat: number; stat: { name: string } }>;
      sprites?: {
        other?: {
          'official-artwork'?: { front_default?: string };
        };
      };
    };

    const artwork =
      data.sprites?.other?.['official-artwork']?.front_default ||
      `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${data.id}.png`;

    const hpStat = data.stats?.find((s) => s.stat.name === 'hp')?.base_stat;
    const formattedName = data.name.charAt(0).toUpperCase() + data.name.slice(1);

    return {
      id: `pokedex-${data.id}`,
      name: formattedName,
      number: String(data.id).padStart(3, '0'),
      rarity: 'Pokédex',
      supertype: 'Pokémon',
      hp: hpStat ? String(hpStat) : undefined,
      types: data.types?.map((t) => t.type.name),
      nationalPokedexNumbers: [data.id],
      set: {
        id: 'pokedex',
        name: 'Pokédex Oficial',
        series: 'PokéAPI Cache',
        printedTotal: 1025,
      },
      images: {
        small: artwork,
        large: artwork,
      },
      fallbackImages: [`/api/tcg/image?url=${encodeURIComponent(artwork)}`],
      source: 'pokedex',
    };
  } catch {
    return null;
  }
}

async function resolveCardLookup(
  setId?: string,
  number?: string,
  name?: string,
): Promise<NormalizedCard | null> {
  const cacheKey = setId && number
    ? `set:${setId.toLowerCase()}:${number.toLowerCase()}`
    : `name:${(name ?? '').toLowerCase()}`;

  const cached = cardLookupCache.get(cacheKey);
  if (cached && cached.card && Date.now() - cached.fetchedAt < SET_CACHE_TTL_MS) {
    return cached.card;
  }

  let resolved: NormalizedCard | null = null;

  if (setId && number) {
    // Route parent set + TG/GG/SV collector number directly to the corresponding sub-set
    const lowerSet = setId.toLowerCase();
    const upperNum = number.toUpperCase();
    const subSetCandidates = [setId];
    if (/^TG\d+$/.test(upperNum)) {
      if (lowerSet === 'brs' || lowerSet === 'swsh9') subSetCandidates.unshift('swsh9tg');
      if (lowerSet === 'asr' || lowerSet === 'swsh10') subSetCandidates.unshift('swsh10tg');
      if (lowerSet === 'lor' || lowerSet === 'swsh11') subSetCandidates.unshift('swsh11tg');
      if (lowerSet === 'sit' || lowerSet === 'swsh12') subSetCandidates.unshift('swsh12tg');
    } else if (/^GG\d+$/.test(upperNum)) {
      if (lowerSet === 'crz' || lowerSet === 'swsh12.5' || lowerSet === 'swsh12pt5') {
        subSetCandidates.unshift('swsh12pt5gg');
      }
    } else if (/^SV\d+$/.test(upperNum)) {
      if (lowerSet === 'shf' || lowerSet === 'swsh4.5' || lowerSet === 'swsh45') {
        subSetCandidates.unshift('swsh45sv');
      }
      if (lowerSet === 'hif' || lowerSet === 'sm115') {
        subSetCandidates.unshift('sma');
      }
    }

    // 1. Fast & reliable GitHub pokemon-tcg-data set cache
    for (const candidateSetId of subSetCandidates) {
      if (resolved) break;
      try {
        const setCards = await getSetCardsFromGithub(candidateSetId);
        if (setCards.length > 0) {
          const targetLower = number.toLowerCase();
          const targetStripped = targetLower.replace(/^0+(?=\d)/, '');
          resolved =
            setCards.find((c) => c.number.toLowerCase() === targetLower) ??
            setCards.find((c) => c.number.toLowerCase() === targetStripped) ??
            null;
        }
      } catch {
        // fall through
      }
    }

    // 2. TCGdex API fallback
    if (!resolved) {
      resolved = await lookupFromTcgdexBySetNumber(setId, number);
    }

    // 3. Official api.pokemontcg.io fallback
    if (!resolved) {
      const stripped = number.replace(/^0+(?=\d)/, '');
      resolved = await lookupFromPokemonTcgApi(`set.id:${subSetCandidates[0].toLowerCase()} number:${stripped}`);
    }
  } else if (name) {
    // 1. TCGdex API by name (fast, zero rate limits)
    resolved = await lookupFromTcgdexByName(name);

    // 2. api.pokemontcg.io by name
    if (!resolved) {
      const safe = name.replace(/"/g, '').trim();
      resolved = await lookupFromPokemonTcgApi(`name:"${safe}"`, '-set.releaseDate');
    }

    // 3. Pokédex (PokéAPI) fallback
    if (!resolved) {
      resolved = await lookupFromPokedex(name);
    }
  }

  if (resolved) {
    cardLookupCache.set(cacheKey, { card: resolved, fetchedAt: Date.now() });
  }

  return resolved;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('MISSING_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function normalizeScannedLines(rawText: string): string[] {
  const cleaned = rawText
    .replace(/```[a-zA-Z]*\n?/g, '')
    .replace(/```/g, '')
    .trim();

  const lines = cleaned
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:\d+[\.\)\-:]\s*|[-•*]\s+)/, '').trim())
    .filter((line) => line.length > 0);

  const normalized: string[] = [];
  for (let i = 0; i < 9; i++) {
    const val = lines[i];
    if (!val) {
      normalized.push('VAZIO');
    } else if (/^(vazio|empty|blank|-)$/i.test(val)) {
      normalized.push('VAZIO');
    } else {
      normalized.push(val.replace(/`/g, '').trim());
    }
  }
  return normalized;
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.post('/api/scan-binder', async (req, res) => {
    try {
      const { imageBase64, mimeType } = req.body ?? {};
      if (typeof imageBase64 !== 'string' || !imageBase64.trim()) {
        res.status(400).json({ error: 'Imagem inválida ou ausente.' });
        return;
      }

      const allowedMimes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
      const normalizedMime =
        typeof mimeType === 'string' && allowedMimes.includes(mimeType.toLowerCase())
          ? mimeType.toLowerCase() === 'image/jpg'
            ? 'image/jpeg'
            : mimeType.toLowerCase()
          : 'image/jpeg';

      const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, '');

      const ai = getGeminiClient();

      let interaction;
      try {
        interaction = await ai.interactions.create({
          model: 'gemini-2.5-flash',
          input: [
            {
              type: 'image',
              mime_type: normalizedMime,
              data: cleanBase64,
            },
            {
              type: 'text',
              text: SCAN_PROMPT,
            },
          ],
          store: false,
        });
      } catch (primaryErr: unknown) {
        const msg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
        if (msg.includes('NOT_FOUND') || msg.includes('404')) {
          interaction = await ai.interactions.create({
            model: 'gemini-4-hydrogen',
            input: [
              {
                type: 'image',
                mime_type: normalizedMime,
                data: cleanBase64,
              },
              {
                type: 'text',
                text: SCAN_PROMPT,
              },
            ],
            store: false,
          });
        } else {
          throw primaryErr;
        }
      }

      const rawText = interaction.output_text ?? '';
      if (!rawText.trim()) {
        res.status(502).json({
          error: 'O modelo não retornou identificação das cartas. Tente uma foto mais nítida e iluminada.',
        });
        return;
      }

      const lines = normalizeScannedLines(rawText);
      res.json({ lines, rawText });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      if (message === 'MISSING_API_KEY') {
        res.status(500).json({
          error: 'Chave GEMINI_API_KEY não configurada. Adicione sua chave em Settings > Secrets no AI Studio.',
        });
        return;
      }
      if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || message.includes('403')) {
        res.status(403).json({
          error: 'Chave da API Gemini inválida ou sem permissão. Verifique em Settings > Secrets.',
        });
        return;
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error: 'Limite de requisições atingido na API Gemini. Aguarde alguns instantes e tente novamente.',
        });
        return;
      }
      console.error('Erro ao escanear binder:', err);
      res.status(500).json({
        error: 'Falha ao analisar a foto da binder. Verifique a imagem e tente novamente.',
      });
    }
  });

  // Reliable multi-source card lookup endpoint (GitHub pokemon-tcg-data + TCGdex + pokemontcg.io + Pokédex)
  app.get('/api/tcg/lookup', async (req, res) => {
    const setId = typeof req.query.setId === 'string' ? req.query.setId.trim() : undefined;
    const number = typeof req.query.number === 'string' ? req.query.number.trim() : undefined;
    const name = typeof req.query.name === 'string' ? req.query.name.trim() : undefined;

    if ((!setId || !number) && !name) {
      res.status(400).json({ error: 'Informe setId + number ou name.' });
      return;
    }

    try {
      const card = await resolveCardLookup(setId, number, name);
      if (!card) {
        res.status(404).json({ card: null });
        return;
      }
      res.json({ card });
    } catch (err) {
      console.error('Erro ao buscar carta:', err);
      res.status(502).json({ error: 'Erro ao consultar fontes de cartas.' });
    }
  });

  // Same-origin image proxy + cache for Pokemon TCG / TCGdex / PokeAPI artwork
  app.get('/api/tcg/image', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    if (!rawUrl) {
      res.status(400).send('Missing url');
      return;
    }

    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).send('Invalid url');
      return;
    }

    if (parsed.protocol !== 'https:' || !ALLOWED_IMAGE_HOSTS.has(parsed.hostname)) {
      res.status(403).send('Host not allowed');
      return;
    }

    const cached = imageBufferCache.get(rawUrl);
    if (cached) {
      res.setHeader('Content-Type', cached.contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(cached.buffer);
      return;
    }

    try {
      const upstream = await fetchWithTimeout(rawUrl, 10000);
      if (!upstream.ok) {
        res.status(upstream.status).send('Image not found');
        return;
      }
      const arrayBuf = await upstream.arrayBuffer();
      const buffer = Buffer.from(arrayBuf);
      const contentType = upstream.headers.get('content-type') || 'image/png';

      if (imageBufferCache.size >= IMAGE_CACHE_MAX_ENTRIES) {
        const oldestKey = imageBufferCache.keys().next().value;
        if (oldestKey) imageBufferCache.delete(oldestKey);
      }
      imageBufferCache.set(rawUrl, { buffer, contentType, cachedAt: Date.now() });

      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(buffer);
    } catch {
      res.status(502).send('Failed to fetch image');
    }
  });

  // Legacy proxy kept for compatibility
  app.get('/api/tcg/cards', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const pageSize = typeof req.query.pageSize === 'string' ? req.query.pageSize : '5';
    const orderBy = typeof req.query.orderBy === 'string' ? req.query.orderBy : '';

    if (!q.trim()) {
      res.status(400).json({ error: 'Parâmetro q obrigatório.' });
      return;
    }

    const params = new URLSearchParams({ q, pageSize });
    if (orderBy) {
      params.set('orderBy', orderBy);
    }

    try {
      const upstream = await fetchWithTimeout(
        `https://api.pokemontcg.io/v2/cards?${params.toString()}`,
        10000,
      );
      const text = await upstream.text();
      res.status(upstream.status).type('application/json').send(text);
    } catch (err) {
      console.error('Erro no proxy Pokemon TCG API:', err);
      res.status(502).json({ error: 'Não foi possível consultar a Pokémon TCG API.' });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found. Run npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PokéVault Binder running on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
