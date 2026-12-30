// Years in which the user finished things long ago. Pure functions, tested in years.test.ts.

import { splitVolumes } from '@/lib/groups';
import type { Item, ItemType } from '@/lib/types';

// Enough for a whole life of hobbies.
const YEARS_BACK = 80;

// Years to choose from, latest first. Nothing is finished before it exists, unless its release year is wrong.
export function yearChoices(today: string, releaseYear?: number | null): string[] {
  const last = Number(today.slice(0, 4));
  const first = Math.max(last - YEARS_BACK, Math.min(releaseYear ?? 0, last));
  return Array.from({ length: last - first + 1 }, (_, index) => String(last - index));
}

export const yearOf = (date: string | null) => (date === null ? null : Number(date.slice(0, 4)));

export type YearItems = {
  // Completed in that year.
  inYear: Item[];
  // Completed without a date, which could be from that year.
  candidates: Item[];
  // Every completed item without a date, also the ones that could not be from that year.
  undated: number;
};

// The volumes of a manga are left out: the manga has the year.
export function itemsForYear(items: Item[], year: number, type: ItemType | null = null): YearItems {
  const completed = splitVolumes(items).entries.filter(
    (item) => item.status === 'completed' && (type === null || item.type === type),
  );
  const byTitle = (a: Item, b: Item) => a.title.localeCompare(b.title, undefined, { numeric: true });
  const undated = completed.filter((item) => item.finishedAt === null);
  return {
    inYear: completed
      .filter((item) => yearOf(item.finishedAt) === year)
      .sort((a, b) => (a.finishedAt ?? '').localeCompare(b.finishedAt ?? '') || byTitle(a, b)),
    candidates: undated
      .filter((item) => (item.releaseYear ?? 0) <= year && (yearOf(item.startedAt) ?? 0) <= year)
      // What was released closest to that year goes first, and what has no year goes last.
      .sort((a, b) => (b.releaseYear ?? 0) - (a.releaseYear ?? 0) || byTitle(a, b)),
    undated: undated.length,
  };
}
