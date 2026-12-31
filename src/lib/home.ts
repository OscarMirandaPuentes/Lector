// What Home shows and the quick change that each item offers. Pure functions, tested in home.test.ts.

import {
  dateToText,
  formatDate,
  formatProgress,
  PROGRESS_UNIT,
  progressTotalOf,
  steamAppIdOf,
  summarizeTracking,
  TYPE_LABEL,
} from '@/lib/tracking';
import type { Item } from '@/lib/types';

// step: adds one episode, chapter or hour. type: asks for the number. complete: marks it as completed.
export type QuickAction = 'step' | 'type' | 'complete';

// Null for the games linked to Steam: their hours come from there.
export function quickActionOf(item: Item): QuickAction | null {
  if (steamAppIdOf(item) !== null) return null;
  const total = progressTotalOf(item);
  // Movies, films and single specials are watched at once. The rest is completed when it reaches its total.
  if (PROGRESS_UNIT[item.type] === null || total === 1) return 'complete';
  if (total !== null && (item.progress ?? 0) >= total) return 'complete';
  // Nobody reads one page at a time.
  return item.type === 'book' ? 'type' : 'step';
}

// The quick change in words, for a button with room for them.
export function actionLabel(item: Item, action: QuickAction): string {
  if (action === 'complete') return 'Complete';
  return action === 'type' ? 'Update page' : `+1 ${PROGRESS_UNIT[item.type]?.replace(/s$/, '')}`;
}

// The last episode of a series does not say if it ended or if there will be another season, so the user is asked.
export function asksHowItEnds(item: Item): boolean {
  return item.type === 'series';
}

export type CurrentSummary = {
  action: QuickAction | null;
  // Part of the total, from 0 to 1, for the progress bar.
  ratio: number | null;
  amount: string;
  inWords: string;
  canType: boolean;
};

// What the card of something in progress shows.
export function describeCurrent(item: Item): CurrentSummary {
  const action = quickActionOf(item);
  const progressTotal = progressTotalOf(item);
  const summary = summarizeTracking({ type: item.type, status: item.status, progress: item.progress, progressTotal });
  const inWords =
    item.type === 'movie' ? TYPE_LABEL.movie : formatProgress(item.type, item.progress ?? 0, progressTotal);
  return {
    action,
    ratio: summary?.ratio ?? null,
    // With a bar, the numbers are enough: "6/12".
    amount: (summary?.ratio == null ? null : summary.amount) ?? inWords,
    inWords,
    // The hours of a Steam game come from Steam, and a movie has nothing to count.
    canType: action !== null && item.type !== 'movie',
  };
}

// The last thing the user changed goes first.
export function sortCurrent(items: Item[]): Item[] {
  return [...items].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

// Result of the last update from Steam: when it was, and the games played in the previous two weeks, latest first.
export type SteamRefresh = { at: string; recentAppIds: string[] };

const RECENT_MS = 14 * 24 * 60 * 60 * 1000;

// Games played recently that could be in progress. A completed or dropped game is not suggested, because the user just
// closed it, and neither is a skipped one, such as a gacha that is only opened now and then.
export function suggestStarts(games: Item[], refresh: SteamRefresh | null, now: Date = new Date()): Item[] {
  if (!refresh || now.getTime() - Date.parse(refresh.at) > RECENT_MS) return [];
  return refresh.recentAppIds.flatMap(
    (appId) =>
      games.find(
        (game) =>
          steamAppIdOf(game) === appId &&
          (game.status === null || game.status === 'planned' || game.status === 'paused'),
      ) ?? [],
  );
}

export const UP_NEXT_LIMIT = 15;

// What the user planned, newest first. A game that is already suggested is not repeated.
export function pickUpNext(planned: Item[], suggested: Item[]): Item[] {
  const shown = new Set(suggested.map((item) => item.id));
  return planned.filter((item) => !shown.has(item.id)).slice(0, UP_NEXT_LIMIT);
}

export function describeRefresh(refresh: SteamRefresh | null, now: Date = new Date()): string {
  if (!refresh) return 'Not updated yet';
  const date = new Date(refresh.at);
  const day = dateToText(date);
  if (day !== dateToText(now)) return `Updated on ${formatDate(day)}`;
  const pad = (value: number) => String(value).padStart(2, '0');
  return `Updated today at ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
