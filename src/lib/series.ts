// Helpers for multi-volume collections (manga, comics, sagas).
// Pure functions, tested in series.test.ts.

import type { Item } from '@/lib/types';

// Numbers longer than 3 digits are not treated as volumes, to avoid confusing them with years ("1984").
const MAX_VOLUME_DIGITS = 3;

// Raises the last number in the title by one: "Chainsaw Man 3" becomes "Chainsaw Man 4".
// Keeps leading zeros ("Vol. 09" becomes "Vol. 10").
// Returns null if the title has no recognizable volume number.
export function nextVolumeTitle(title: string): string | null {
  const match = title.match(/^(.*?)(\d+)(\D*)$/);
  if (!match) return null;
  const [, before, digits, after] = match;
  if (digits.length > MAX_VOLUME_DIGITS) return null;
  const next = String(Number(digits) + 1).padStart(digits.length, '0');
  return `${before}${next}${after}`;
}

export type BookDraft = {
  title: string;
  author: string;
  publisher: string;
};

// Draft for the next book, based on the last one added manually.
// The title is only suggested if it has a volume number; author and publisher are always copied.
export function draftFromPrevious(previous: Item): BookDraft {
  return {
    title: nextVolumeTitle(previous.title) ?? '',
    author: previous.creators.join(', '),
    publisher: previous.publisher ?? '',
  };
}
