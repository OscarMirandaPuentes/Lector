// Helpers for multi-volume collections (manga, comics, sagas).
// Pure functions, tested in series.test.ts.

import { titleKey } from '@/lib/text';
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

export type VolumeTitle = { name: string; volume: number | null };

const END = /[\s,.:;#(\-\u2013\u2014]+$/;
// "Vol. 2", "Volume 28", "Tomo 3", "T04", "#9". A range such as "Vol. 1-3" is several volumes in one book.
const MARKED = /^(.*?)(?:\b(?:vol(?:ume|umen)?|tomo|tome|band)\b\.?|\bt(?=\d)|\bn[º°]|#)\s*(\d{1,3})\b(?!\s*[-\u2013]\s*\d)/i;
const LAST_NUMBER = /^(.+?)([\s,.:;\-\u2013\u2014]+)(\d{1,3})$/;
const LAST_PARENTHESIS = /\s*[([]([^()[\]]*)[)\]]$/;

function readMarked(text: string): VolumeTitle | null {
  const marked = text.match(MARKED);
  return marked && { name: marked[1].replace(END, ''), volume: Number(marked[2]) };
}

function readVolume(title: string): VolumeTitle | null {
  const marked = readMarked(title);
  if (marked) return marked;
  const last = title.match(LAST_NUMBER);
  // The "3" of "1-3" is not the number of a volume.
  if (!last || (/\d$/.test(last[1]) && /[-\u2013\u2014]/.test(last[2]))) return null;
  return { name: last[1].replace(END, ''), volume: Number(last[3]) };
}

// Name and number of a volume, as the catalogs write them: "Dimension W, Vol. 2", "DIMENSION W 01", "Dimension W (13)".
// "Fahrenheit 451" also looks like a volume, so the number only counts when the name is the one of its series.
export function parseVolume(title: string, subtitle: string | null = null): VolumeTitle {
  const whole = title.trim();
  // What is between parentheses at the end is the edition, unless it is the number.
  const inside = whole.match(LAST_PARENTHESIS)?.[1] ?? '';
  const base = whole.replace(LAST_PARENTHESIS, '') || whole;
  const found = readVolume(base);
  if (found?.name) return found;
  const notes = [inside, subtitle ?? ''].map((text) => (/^\d{1,3}$/.test(text.trim()) ? Number(text) : readMarked(text)?.volume));
  return { name: base.replace(END, ''), volume: notes.find((number) => number != null) ?? null };
}

type Titled = Pick<Item, 'type' | 'title' | 'subtitle'>;

// The names that a manga answers to, or the one of the series of a book.
export function seriesKeys(item: Titled): string[] {
  const names = item.type === 'book' ? [parseVolume(item.title, item.subtitle).name] : [item.title, item.subtitle ?? ''];
  return names.map(titleKey).filter(Boolean);
}

// Numbers for the books of a group that have none yet, when another item of the group has the same name.
export function numberVolumes(members: (Titled & Pick<Item, 'id' | 'volume'>)[]): Map<string, number> {
  const numbers = new Map<string, number>();
  for (const item of members) {
    if (item.type !== 'book' || item.volume !== null) continue;
    const { name, volume } = parseVolume(item.title, item.subtitle);
    const others = members.filter((other) => other.id !== item.id).flatMap(seriesKeys);
    // The whole title is the name of the series: "Mob Psycho 100" is not its volume 100.
    if (volume !== null && others.includes(titleKey(name)) && !others.includes(titleKey(item.title))) numbers.set(item.id, volume);
  }
  return numbers;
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
