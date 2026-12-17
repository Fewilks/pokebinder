import type { BinderSlot, PokemonCardData } from '../types/binder';

export interface MarketplaceLinks {
  ligaPokemonUrl: string;
  mypCardsUrl: string;
}

function buildSearchTerm(
  card: PokemonCardData | null,
  slot?: BinderSlot | null,
): string {
  if (card?.name) {
    return card.name.trim();
  }
  if (slot?.cardName) {
    return slot.cardName.trim();
  }
  if (slot?.setId && slot?.cardNumber) {
    return `${slot.setId} ${slot.cardNumber}`.trim();
  }
  return 'Pokemon TCG';
}

export function getMissingCardMarketplaceLinks(
  card: PokemonCardData | null,
  slot?: BinderSlot | null,
): MarketplaceLinks {
  const term = buildSearchTerm(card, slot);
  const encoded = encodeURIComponent(term);

  return {
    ligaPokemonUrl: `https://www.ligapokemon.com.br/?view=cards/card&card=${encoded}`,
    mypCardsUrl: `https://mypcards.com/pokemon/busca?q=${encoded}`,
  };
}
