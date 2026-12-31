// Numbers of the Stats screen. Pure functions, tested in stats.test.ts.

import { splitVolumes } from '@/lib/groups';
import { canScore, ITEM_TYPES, PROGRESS_UNIT, progressTotalOf, ratingOf, scoreOf, SCORES } from '@/lib/tracking';
import type { Item, ItemType } from '@/lib/types';

// Columns that fit in the width of a phone.
export const YEARS_SHOWN = 8;

export type TypeStats = {
  type: ItemType;
  // Without the skipped ones: the user will never complete them.
  total: number;
  completed: number;
  // "812 hours", or "116 chapters, 16 volumes" for manga. Null if there is nothing to count.
  amount: string | null;
};

export type YearCount = { year: number; count: number };

export type Stats = {
  // Without the skipped ones.
  total: number;
  skipped: number;
  completed: number;
  // Only the types with items.
  byType: TypeStats[];
  // Items completed in each of the last years, without gaps. Empty if none has a date.
  years: YearCount[];
  // The years before those, in rows with the same number of years, latest row first. Rows with nothing are left out.
  earlier: YearCount[][];
  // Completed before those years, and completed without a date.
  older: number;
  undated: number;
  // From 1 to 10.
  scores: { score: number; count: number }[];
  scored: number;
  // From 0 to 10, with one decimal.
  average: number | null;
};

// A completed item without progress was still watched or read until the end.
function doneOf(item: Item): number {
  return item.progress ?? (item.status === 'completed' ? progressTotalOf(item) : null) ?? 0;
}

function describeAmount(type: ItemType, items: Item[]): string | null {
  const unit = PROGRESS_UNIT[type];
  const sum = items.reduce((total, item) => total + doneOf(item), 0);
  // Games are stored in minutes.
  const amount = type === 'game' ? Math.round(sum / 60) : sum;
  if (unit === null || amount === 0) return null;
  return `${amount.toLocaleString('en-US')} ${amount === 1 ? unit.replace(/s$/, '') : unit}`;
}

// The volumes of a manga are part of it, so they are only counted there.
export function buildStats(all: Item[], today: string): Stats {
  const { entries: items, volumes } = splitVolumes(all);
  const owned = volumes.length > 0 ? `${volumes.length} ${volumes.length === 1 ? 'volume' : 'volumes'}` : null;
  const completed = items.filter((item) => item.status === 'completed');
  const finishYears = completed.flatMap((item) => (item.finishedAt ? Number(item.finishedAt.slice(0, 4)) : []));
  const lastYear = Math.max(Number(today.slice(0, 4)), ...finishYears);
  const oldestYear = Math.min(...finishYears);
  const firstYear = Math.max(oldestYear, lastYear - YEARS_SHOWN + 1);
  const countYears = (from: number, length: number): YearCount[] =>
    Array.from({ length }, (_, index) => from + index).map((year) => ({
      year,
      count: finishYears.filter((other) => other === year).length,
    }));
  const earlier: YearCount[][] = [];
  for (let from = firstYear - YEARS_SHOWN; from + YEARS_SHOWN > oldestYear; from -= YEARS_SHOWN) {
    const row = countYears(from, YEARS_SHOWN);
    if (row.some(({ count }) => count > 0)) earlier.push(row);
  }
  const isCounted = (item: Item) => item.status !== 'skipped';
  const ratings = items.flatMap((item) => (canScore(item.status) ? (ratingOf(item) ?? []) : []));

  return {
    total: items.filter(isCounted).length,
    skipped: items.filter((item) => !isCounted(item)).length,
    completed: completed.length,
    byType: ITEM_TYPES.map((type) => ({ type, own: items.filter((item) => item.type === type) }))
      .filter(({ own }) => own.length > 0)
      .map(({ type, own }) => ({
        type,
        total: own.filter(isCounted).length,
        completed: own.filter((item) => item.status === 'completed').length,
        // The hours of a skipped game were still played.
        amount: [describeAmount(type, own), type === 'manga' ? owned : null].filter(Boolean).join(', ') || null,
      })),
    years: finishYears.length === 0 ? [] : countYears(firstYear, lastYear - firstYear + 1),
    earlier,
    older: finishYears.filter((year) => year < firstYear).length,
    undated: completed.length - finishYears.length,
    scores: [...SCORES].reverse().map((score) => ({
      score,
      count: ratings.filter((rating) => scoreOf(rating) === score).length,
    })),
    scored: ratings.length,
    average:
      ratings.length === 0 ? null : Math.round(ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length) / 10,
  };
}
