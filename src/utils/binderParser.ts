import type { BinderSlot } from '../types/binder';
import { findSet } from '../services/setSync';

export const DEFAULT_BINDER_TEXT = [
  'sv3pt5 1',
  'sv3pt5 2',
  'sv3pt5 3',
  'sv3pt5 4',
  'sv3pt5 5',
  'sv3pt5 6 [FALTA]',
  'sv3pt5 7',
  'sv3pt5 8',
  'sv3pt5 9',
  'sv3pt5 25',
  'VAZIO',
  'sv3pt5 150',
  'sv3pt5 151 [FALTA]',
].join('\n');

const MISSING_FLAG_REGEX = /\s*(?:\[(?:FALTA|X)\]|(?:FALTA))\s*$/i;
const EMPTY_LINE_REGEX = /^(?:VAZIO|EMPTY|BLANK|-)$/i;
// Matches "sv3pt5 1", "base1 4", "MEW 1", "sv10.5w 1", "30th-c 001", "P-A 1", "swsh9 TG01", "sv3pt5 #25", "sv3pt5-1"
const SET_NUMBER_REGEX = /^(?:([a-z0-9]+(?:[.\-][a-z0-9]+)*)\s+#?([a-z0-9]*\d+[a-z0-9]*)|([a-z0-9]+(?:pt\d+|\.\d+)?)\s*[#-]\s*#?([a-z0-9]*\d+[a-z0-9]*))$/i;
// Matches PTCGL export lines like "Charizard ex OBF 125" or "4 Charizard ex OBF 125"
const PTCGL_LINE_REGEX = /^(?:\d+\s+)?(.+?)\s+([a-z0-9]{2,7})\s+#?([a-z0-9]*\d+[a-z0-9]*)(?:\s+[A-Z]{1,3})?$/i;

export function parseBinderText(text: string): BinderSlot[] {
  const lines = text.split(/\r?\n/);
  const slots: BinderSlot[] = [];

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      continue;
    }

    if (EMPTY_LINE_REGEX.test(trimmed)) {
      slots.push({
        uid: `slot-${i}-empty`,
        kind: 'empty',
        rawLine: 'VAZIO',
        cacheKey: '',
        isMissing: false,
      });
      continue;
    }

    const isMissing = MISSING_FLAG_REGEX.test(trimmed);
    const basePart = trimmed.replace(MISSING_FLAG_REGEX, '').trim();

    if (!basePart || EMPTY_LINE_REGEX.test(basePart)) {
      slots.push({
        uid: `slot-${i}-empty`,
        kind: 'empty',
        rawLine: 'VAZIO',
        cacheKey: '',
        isMissing: false,
      });
      continue;
    }

    const setMatch = basePart.match(SET_NUMBER_REGEX);
    if (setMatch) {
      const setId = (setMatch[1] ?? setMatch[3]).toLowerCase();
      const cardNumber = (setMatch[2] ?? setMatch[4]).toUpperCase();
      const canonicalBase = `${setId} ${cardNumber}`;
      slots.push({
        uid: `slot-${i}-${canonicalBase}`,
        kind: 'card',
        rawLine: isMissing ? `${canonicalBase} [FALTA]` : canonicalBase,
        cacheKey: `set:${setId}:${cardNumber.toLowerCase()}`,
        setId,
        cardNumber,
        isMissing,
      });
      continue;
    }

    const ptcglMatch = basePart.match(PTCGL_LINE_REGEX);
    if (ptcglMatch && findSet(ptcglMatch[2])) {
      const setId = ptcglMatch[2].toLowerCase();
      const cardNumber = ptcglMatch[3].toUpperCase();
      const canonicalBase = `${setId} ${cardNumber}`;
      slots.push({
        uid: `slot-${i}-${canonicalBase}`,
        kind: 'card',
        rawLine: isMissing ? `${canonicalBase} [FALTA]` : canonicalBase,
        cacheKey: `set:${setId}:${cardNumber.toLowerCase()}`,
        setId,
        cardNumber,
        isMissing,
      });
      continue;
    }

    const cleanName = basePart.replace(/\s+/g, ' ').trim();
    slots.push({
      uid: `slot-${i}-name-${cleanName.toLowerCase()}`,
      kind: 'card',
      rawLine: isMissing ? `${cleanName} [FALTA]` : cleanName,
      cacheKey: `name:${cleanName.toLowerCase()}`,
      cardName: cleanName,
      isMissing,
    });
  }

  return slots;
}

export function serializeBinderSlots(slots: BinderSlot[]): string {
  return slots
    .map((slot) => {
      if (slot.kind === 'empty') {
        return 'VAZIO';
      }
      const base =
        slot.setId && slot.cardNumber
          ? `${slot.setId} ${slot.cardNumber}`
          : slot.cardName ?? slot.rawLine.replace(MISSING_FLAG_REGEX, '').trim();
      return slot.isMissing ? `${base} [FALTA]` : base;
    })
    .join('\n');
}

export function swapOrMoveBinderSlot(
  slots: BinderSlot[],
  fromIndex: number,
  toIndex: number,
): BinderSlot[] {
  if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0) {
    return slots;
  }

  const next = [...slots];
  const maxRequiredLength = Math.max(next.length, toIndex + 1, fromIndex + 1);

  while (next.length < maxRequiredLength) {
    next.push({
      uid: `slot-pad-${next.length}-${Date.now()}`,
      kind: 'empty',
      rawLine: 'VAZIO',
      cacheKey: '',
      isMissing: false,
    });
  }

  const temp = next[fromIndex];
  next[fromIndex] = next[toIndex];
  next[toIndex] = temp;

  return next;
}

export function toggleSlotMissingState(slots: BinderSlot[], index: number): BinderSlot[] {
  if (index < 0 || index >= slots.length) return slots;
  const target = slots[index];
  if (target.kind === 'empty') return slots;

  const next = [...slots];
  const nextMissing = !target.isMissing;
  const base =
    target.setId && target.cardNumber
      ? `${target.setId} ${target.cardNumber}`
      : target.cardName ?? target.rawLine.replace(MISSING_FLAG_REGEX, '').trim();

  next[index] = {
    ...target,
    isMissing: nextMissing,
    rawLine: nextMissing ? `${base} [FALTA]` : base,
  };
  return next;
}

export function clearSlotToEmpty(slots: BinderSlot[], index: number): BinderSlot[] {
  if (index < 0 || index >= slots.length) return slots;
  const next = [...slots];
  next[index] = {
    uid: `slot-cleared-${index}-${Date.now()}`,
    kind: 'empty',
    rawLine: 'VAZIO',
    cacheKey: '',
    isMissing: false,
  };
  return next;
}
