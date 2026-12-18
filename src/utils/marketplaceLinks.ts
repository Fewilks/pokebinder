import type { BinderSlot, PokemonCardData } from '../types/binder';

export interface MarketplaceLinks {
  ligaPokemonUrl: string;
}

const PROMO_SET_REGEX = /^(?:svp|swshp|smp|xyp|bwp|hsp|dpp|np|basep)$/i;
const MODERN_PADDED_SET_REGEX = /^(?:swsh|sv|cel|pgo|fut|me)/i;

function isModernThreeDigitSet(card: PokemonCardData): boolean {
  const setId = (card.set?.id ?? '').trim();
  if (MODERN_PADDED_SET_REGEX.test(setId)) {
    return true;
  }
  const releaseYear = Number.parseInt((card.set?.releaseDate ?? '').slice(0, 4), 10);
  return Number.isFinite(releaseYear) && releaseYear >= 2020;
}

function formatLigaCardNumber(card: PokemonCardData): string | null {
  const rawNumber = (card.number ?? '').trim();
  if (!rawNumber) return null;

  // Already contains slash (e.g. "004/165")
  if (rawNumber.includes('/')) {
    return rawNumber;
  }

  const setId = (card.set?.id ?? '').trim();
  const printedTotal = Number(card.set?.printedTotal ?? 0);

  // Black Star Promos do not use num/total format
  if (PROMO_SET_REGEX.test(setId) || printedTotal <= 0) {
    return null;
  }

  // Trainer Gallery (TG01/TG30) & Galarian Gallery (GG01/GG70)
  const galleryMatch = /^(TG|GG)(\d+)$/i.exec(rawNumber);
  if (galleryMatch) {
    const prefix = galleryMatch[1].toUpperCase();
    const num = galleryMatch[2].padStart(2, '0');
    const total = String(printedTotal).padStart(2, '0');
    return `${prefix}${num}/${prefix}${total}`;
  }

  // Shiny Vault (SV001/SV122 or SV1/SV94)
  const svMatch = /^SV(\d+)$/i.exec(rawNumber);
  if (svMatch) {
    const isSwshEra = isModernThreeDigitSet(card);
    const num = isSwshEra
      ? svMatch[1].padStart(3, '0')
      : String(Number.parseInt(svMatch[1], 10));
    const total = isSwshEra
      ? String(printedTotal).padStart(3, '0')
      : String(printedTotal);
    return `SV${num}/SV${total}`;
  }

  // Purely numeric collector number
  if (/^\d+$/.test(rawNumber)) {
    const numeric = Number.parseInt(rawNumber, 10);
    if (isModernThreeDigitSet(card)) {
      const numStr = String(numeric).padStart(3, '0');
      const totalStr = String(printedTotal).padStart(3, '0');
      return `${numStr}/${totalStr}`;
    }
    return `${numeric}/${printedTotal}`;
  }

  // Fallback for alphanumeric subset numbers (e.g. RC1/RC25, SH1, etc.)
  return `${rawNumber}/${printedTotal}`;
}

export function getLigaPokemonCardUrl(
  card: PokemonCardData | null,
  slot?: BinderSlot | null,
): string {
  const cardName = (card?.name ?? slot?.cardName ?? '').trim();

  if (card && cardName) {
    const formattedNumber = formatLigaCardNumber(card);
    if (formattedNumber) {
      const specificCardTerm = `${cardName} (${formattedNumber})`;
      return `https://www.ligapokemon.com.br/?view=cards/card&card=${encodeURIComponent(specificCardTerm)}`;
    }

    const rawNum = (card.number ?? slot?.cardNumber ?? '').trim();
    if (rawNum) {
      return `https://www.ligapokemon.com.br/?view=cards/search&tipo=1&card=${encodeURIComponent(`${cardName} ${rawNum}`)}`;
    }

    return `https://www.ligapokemon.com.br/?view=cards/card&card=${encodeURIComponent(cardName)}`;
  }

  if (slot?.cardName && slot?.cardNumber) {
    return `https://www.ligapokemon.com.br/?view=cards/search&tipo=1&card=${encodeURIComponent(`${slot.cardName.trim()} ${slot.cardNumber.trim()}`)}`;
  }

  if (slot?.setId && slot?.cardNumber) {
    return `https://www.ligapokemon.com.br/?view=cards/search&tipo=1&card=${encodeURIComponent(`${slot.setId.trim()} ${slot.cardNumber.trim()}`)}`;
  }

  if (cardName) {
    return `https://www.ligapokemon.com.br/?view=cards/card&card=${encodeURIComponent(cardName)}`;
  }

  return 'https://www.ligapokemon.com.br/?view=cards/home';
}

export function getMissingCardMarketplaceLinks(
  card: PokemonCardData | null,
  slot?: BinderSlot | null,
): MarketplaceLinks {
  return {
    ligaPokemonUrl: getLigaPokemonCardUrl(card, slot),
  };
}
