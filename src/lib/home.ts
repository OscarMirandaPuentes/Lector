// What Home shows and the quick change that each item offers. Pure functions, tested in home.test.ts.

import { dateToText, formatDate, PROGRESS_UNIT, progressTotalOf, steamAppIdOf } from '@/lib/tracking';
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

// The last thing the user changed goes first.
export function sortCurrent(items: Item[]): Item[] {
  return [...items].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

// Result of the last update from Steam: when it was, and the games played in the previous two weeks, latest first.
export type SteamRefresh = { at: string; recentAppIds: string[] };

const RECENT_MS = 14 * 24 * 60 * 60 * 1000;

// Games played recently that could be in progress. A completed or dropped game is not suggested: the user just closed it.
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

export function describeRefresh(refresh: SteamRefresh | null, now: Date = new Date()): string {
  if (!refresh) return 'Not updated yet';
  const date = new Date(refresh.at);
  const day = dateToText(date);
  if (day !== dateToText(now)) return `Updated on ${formatDate(day)}`;
  const pad = (value: number) => String(value).padStart(2, '0');
  return `Updated today at ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
