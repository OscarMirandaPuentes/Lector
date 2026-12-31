// Numbers of the Stats screen. Pure functions, tested in stats.test.ts.

import { splitVolumes } from '@/lib/groups';
import { canScore, ITEM_TYPES, PROGRESS_UNIT, progressTotalOf, ratingOf, scoreOf, SCORES } from '@/lib/tracking';
import type { Item, ItemType } from '@/lib/types';

// Columns that fit in the width of a phone.
export const YEARS_SHOWN = 8;

export type TypeStats = {
  type: ItemType;
  total: number;
  completed: number;
  // "812 hours", or "116 chapters, 16 volumes" for manga. Null if there is nothing to count.
  amount: string | null;
};

export type Stats = {
  total: number;
  completed: number;
  // Only the types with items.
  byType: TypeStats[];
  // Items completed in each of the last years, without gaps. Empty if none has a date.
  years: { year: number; count: number }[];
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
  const firstYear = Math.max(Math.min(...finishYears), lastYear - YEARS_SHOWN + 1);
  const ratings = items.flatMap((item) => (canScore(item.status) ? (ratingOf(item) ?? []) : []));

  return {
    total: items.length,
    completed: completed.length,
    byType: ITEM_TYPES.map((type) => ({ type, own: items.filter((item) => item.type === type) }))
      .filter(({ own }) => own.length > 0)
      .map(({ type, own }) => ({
        type,
        total: own.length,
        completed: own.filter((item) => item.status === 'completed').length,
        amount: [describeAmount(type, own), type === 'manga' ? owned : null].filter(Boolean).join(', ') || null,
      })),
    years:
      finishYears.length === 0
        ? []
        : Array.from({ length: lastYear - firstYear + 1 }, (_, index) => firstYear + index).map((year) => ({
            year,
            count: finishYears.filter((other) => other === year).length,
          })),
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
