// The list of seasons in the details of a series and of an anime. Both look the same, but the data is different: a series
// is one item, whose progress counts the episodes of every season, and each season of an anime is an item of its group.
// The rules are pure functions, tested in seasons.test.ts.

import type { SQLiteDatabase } from 'expo-sqlite';

import { requireTmdbKey } from '@/lib/catalog';
import { getSeasonsText, saveSeasonsText } from '@/lib/db/items';
import { watchedOf } from '@/lib/episodes';
import { sortMembers } from '@/lib/groups';
import { fetchTmdbSeasons, type TmdbSeasons } from '@/lib/lookup/tmdb';
import {
  canScore,
  cleanSeasonFinishes,
  cleanSeasonRatings,
  FORMAT_LABEL,
  formatProgress,
  progressTotalOf,
  scoreOf,
  scoreOfItem,
} from '@/lib/tracking';
import type { Item, ItemPatch } from '@/lib/types';

// What is stored in the database, only in this phone.
export type SavedSeasons = { savedAt: string } & TmdbSeasons;

export type SeasonRow = {
  // Number of the season of a series, or id of the season of an anime.
  key: string;
  title: string;
  // Year, and the format of what is not a season, such as a film.
  detail: string | null;
  watched: number;
  total: number | null;
  // mark: it can be marked as watched. score: it is finished, so it can have one. Null: it is not out yet.
  action: 'mark' | 'score' | null;
  score: number | null;
  // When the user finished it, and what limits that date. Null: it is not finished, so it has none.
  finish: { finishedAt: string | null; startedAt: string | null; releaseYear: number | null } | null;
  // The season whose details are open.
  isCurrent: boolean;
};

// Only TMDB gives the seasons of a series.
export function hasSeasons(item: Item): boolean {
  return item.type === 'series' && item.source === 'tmdb' && item.sourceId !== null;
}

export function seriesRows(item: Item, { seasons, released }: TmdbSeasons): SeasonRow[] {
  const watchedAll = watchedOf(item, countEpisodes({ seasons }));
  let end = 0;
  return seasons.map((season) => {
    const start = end;
    end += season.episodes;
    const watched = Math.min(Math.max(watchedAll - start, 0), season.episodes);
    const isScorable = watched === season.episodes || (item.status === 'dropped' && watched > 0);
    const rating = item.seasonRatings.find((entry) => entry.season === season.number)?.rating ?? null;
    const finishedAt = item.seasonFinishes.find((entry) => entry.season === season.number)?.finishedAt ?? null;
    return {
      key: String(season.number),
      title: season.title ?? `Season ${season.number}`,
      detail: season.year?.toString() ?? null,
      watched,
      total: season.episodes,
      // While a season is on air, only what is out can be marked.
      action: isScorable ? 'score' : Math.min(end, released ?? end) > start + watched ? 'mark' : null,
      score: isScorable ? scoreOf(rating) : null,
      // A date that is already there can always be corrected.
      finish:
        watched === season.episodes || finishedAt
          ? { finishedAt, startedAt: item.startedAt, releaseYear: season.year }
          : null,
      isCurrent: false,
    };
  });
}

function countEpisodes({ seasons }: Pick<TmdbSeasons, 'seasons'>): number {
  return seasons.reduce((sum, season) => sum + season.episodes, 0);
}

// Watches a season until its last episode that is out, and the ones before it, like in the list of episodes.
// The total grows if the catalog has more episodes than it did.
export function markSeason(item: Item, list: TmdbSeasons, number: number): ItemPatch {
  const end = countEpisodes({ seasons: list.seasons.filter((season) => season.number <= number) });
  const progress = Math.min(end, list.released ?? end);
  const total = progressTotalOf(item);
  return { progress, ...(total !== null && total < progress ? { progressTotal: countEpisodes(list) } : {}) };
}

// Null takes the score away. Choosing the same one changes nothing: the stored rating may be more precise.
export function rateSeason(item: Item, number: number, score: number | null): ItemPatch {
  const current = item.seasonRatings.find((entry) => entry.season === number)?.rating ?? null;
  if (score === scoreOf(current)) return {};
  const others = item.seasonRatings.filter((entry) => entry.season !== number);
  const added = score === null ? [] : [{ season: number, rating: score * 10 }];
  return { seasonRatings: cleanSeasonRatings(item.type, [...others, ...added]) };
}

// A date, only a year, or null to take it away. The dates of the series stay: it can go on.
export function dateSeason(item: Item, number: number, finishedAt: string | null): ItemPatch {
  const others = item.seasonFinishes.filter((entry) => entry.season !== number);
  const added = finishedAt === null ? [] : [{ season: number, finishedAt }];
  return { seasonFinishes: cleanSeasonFinishes(item.type, [...others, ...added]) };
}

// The items of the group of an anime, in its order. "today" hides the button of what comes out in another year.
export function animeRows(members: Item[], currentId: string, today: string): SeasonRow[] {
  return sortMembers(members).map((item) => {
    const total = progressTotalOf(item);
    const isAnnounced = item.releaseYear !== null && item.releaseYear > Number(today.slice(0, 4));
    const format = item.format && item.format !== 'tv' ? FORMAT_LABEL[item.format] : null;
    return {
      key: item.id,
      title: item.title,
      detail: [format, item.releaseYear].filter(Boolean).join(' · ') || null,
      watched: total === null ? (item.progress ?? 0) : watchedOf(item, total),
      total,
      action: canScore(item.status) ? 'score' : isAnnounced ? null : 'mark',
      score: scoreOfItem(item),
      finish:
        item.status === 'completed' || item.finishedAt
          ? { finishedAt: item.finishedAt, startedAt: item.startedAt, releaseYear: item.releaseYear }
          : null,
      isCurrent: item.id === currentId,
    };
  });
}

// "2024 · 3/8 episodes", or "2024 · 8 episodes · finished 2026". What is watched at once, such as a film, has nothing to
// count.
export function describeRow({ detail, watched, total, finish }: SeasonRow): string {
  const hasAmount = total !== 1 && (total !== null || watched > 0);
  const amount = hasAmount ? formatProgress('series', watched, watched === total ? null : total) : null;
  const finished = finish?.finishedAt ? `finished ${finish.finishedAt.slice(0, 4)}` : null;
  return [detail, amount, finished].filter(Boolean).join(' · ');
}

const MAX_ROWS = 6;
const SHOWN_ROWS = 5;

// A long list starts closed: only the rows around the open one or, in a series, around the first one that is not finished.
export function nearbyRows(rows: SeasonRow[]): SeasonRow[] {
  if (rows.length <= MAX_ROWS) return rows;
  const current = rows.findIndex((row) => row.isCurrent);
  const pending = rows.findIndex((row) => row.action !== 'score');
  const center = current >= 0 ? current : pending >= 0 ? pending : rows.length - 1;
  const start = Math.min(Math.max(center - Math.floor(SHOWN_ROWS / 2), 0), rows.length - SHOWN_ROWS);
  return rows.slice(start, start + SHOWN_ROWS);
}

export function readSeasons(text: string | null): SavedSeasons | null {
  if (!text) return null;
  try {
    const saved = JSON.parse(text) as SavedSeasons;
    return Array.isArray(saved.seasons) && typeof saved.savedAt === 'string' ? saved : null;
  } catch {
    return null;
  }
}

export async function getSavedSeasons(db: SQLiteDatabase, id: string): Promise<SavedSeasons | null> {
  return readSeasons(await getSeasonsText(db, id));
}

const STALE_MS = 7 * 24 * 60 * 60 * 1000;

// The saved list, asked again to TMDB when it is missing or old. If that fails, the saved one is enough, and without any
// the details have no list.
export async function loadSeasons(
  db: SQLiteDatabase,
  { id, sourceId }: { id: string; sourceId: string },
  now: Date = new Date(),
): Promise<SavedSeasons | null> {
  const saved = await getSavedSeasons(db, id);
  if (saved && now.getTime() - Date.parse(saved.savedAt) <= STALE_MS) return saved;
  try {
    const next: SavedSeasons = { savedAt: now.toISOString(), ...(await fetchTmdbSeasons(sourceId, await requireTmdbKey())) };
    await saveSeasonsText(db, id, JSON.stringify(next));
    return next;
  } catch {
    return saved;
  }
}
