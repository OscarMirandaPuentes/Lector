// The episodes of an anime or a series: only their number and their title. What was watched is the progress of the item,
// so an episode is watched when the progress reaches it. The rules are pure functions, tested in episodes.test.ts.

import type { SQLiteDatabase } from 'expo-sqlite';

import { catalogFailureOf, requireTmdbKey, type CatalogFailure } from '@/lib/catalog';
import { getEpisodesText, saveEpisodesText } from '@/lib/db/items';
import { fetchAniListCounts } from '@/lib/lookup/anilist';
import { fetchEpisodeTitles } from '@/lib/lookup/kitsu';
import { fetchTmdbEpisodes } from '@/lib/lookup/tmdb';
import { progressTotalOf } from '@/lib/tracking';
import type { Item, ItemPatch } from '@/lib/types';

// season: only for the series of TMDB, which numbers the episodes of each one from 1.
export type Episode = { season: number | null; number: number; title: string | null };
// What is stored in the database, only in this phone.
export type SavedEpisodes = { savedAt: string; list: Episode[] };

const DAY_MS = 24 * 60 * 60 * 1000;
// An anime on air has a new episode every week. TMDB already has the ones that are announced.
const STALE_DAYS = { anilist: 1, tmdb: 7 };
// A total typed by mistake must not fill the memory.
const MAX_EPISODES = 5000;

// Films and single specials are watched at once.
export function hasEpisodes(item: Item): boolean {
  return (item.type === 'anime' || item.type === 'series') && item.format !== 'movie' && item.progressTotal !== 1;
}

export function readEpisodes(text: string | null): SavedEpisodes | null {
  if (!text) return null;
  try {
    const saved = JSON.parse(text) as SavedEpisodes;
    return Array.isArray(saved.list) && typeof saved.savedAt === 'string' ? saved : null;
  } catch {
    return null;
  }
}

function plainEpisodes(from: number, to: number, titles?: ReadonlyMap<number, string>): Episode[] {
  const length = Math.max(0, Math.min(to, MAX_EPISODES) - from + 1);
  return Array.from({ length }, (_, index) => from + index).map((number) => ({
    season: null,
    number,
    title: titles?.get(number) ?? null,
  }));
}

// Everything to show: the list of the catalog and, if the user says that there are more, their numbers.
export function listEpisodes(item: Item, saved: SavedEpisodes | null): Episode[] {
  const list = saved?.list ?? [];
  const last = Math.max(progressTotalOf(item) ?? 0, item.progress ?? 0);
  return [...list, ...plainEpisodes(list.length + 1, last)];
}

// How many are watched, from the first one. Something completed without progress was watched until the end.
export function watchedOf(item: Item, count: number): number {
  return Math.min(item.progress ?? (item.status === 'completed' ? count : 0), count);
}

// Tapping an episode watches it and the ones before it. Tapping a watched one leaves it, and the ones after it, unwatched.
// "place" starts at 1. The total grows if the catalog has more episodes than it did.
export function toggleEpisode(item: Item, place: number, count: number): ItemPatch {
  const total = progressTotalOf(item);
  return {
    progress: place <= watchedOf(item, count) ? place - 1 : place,
    ...(total !== null && total < place ? { progressTotal: count } : {}),
  };
}

// A complete list of an anime does not change. TMDB can add seasons, and correct its data.
export function needsEpisodes(item: Item, saved: SavedEpisodes | null, now: Date = new Date()): boolean {
  const { source } = item;
  if (!item.sourceId || (source !== 'anilist' && source !== 'tmdb')) return false;
  if (!saved) return true;
  const isComplete =
    source === 'anilist' && saved.list.length === progressTotalOf(item) && saved.list.every((episode) => episode.title !== null);
  return !isComplete && now.getTime() - Date.parse(saved.savedAt) > STALE_DAYS[source] * DAY_MS;
}

async function fetchList(item: Item, sourceId: string, saved: SavedEpisodes | null): Promise<Episode[]> {
  if (item.source === 'tmdb') return fetchTmdbEpisodes(sourceId, await requireTmdbKey());
  const total = progressTotalOf(item);
  const known = new Map((saved?.list ?? []).flatMap(({ number, title }) => (title === null ? [] : [[number, title] as const])));
  const [titles, count] = await Promise.all([
    fetchEpisodeTitles(sourceId, known),
    // Still on air: only AniList knows how many were already shown.
    total ?? fetchAniListCounts(sourceId).then(({ episodes }) => episodes),
  ]);
  return plainEpisodes(1, count ?? Math.max(0, ...titles.keys()), titles);
}

export type EpisodesResult = { saved: SavedEpisodes | null; failure: CatalogFailure | null };

// The saved list, asked again to the catalog when it is missing or old. If that fails, the saved one is enough.
export async function loadEpisodes(db: SQLiteDatabase, item: Item, now: Date = new Date()): Promise<EpisodesResult> {
  const saved = readEpisodes(await getEpisodesText(db, item.id));
  if (!item.sourceId || !needsEpisodes(item, saved, now)) return { saved, failure: null };
  try {
    const next: SavedEpisodes = { savedAt: now.toISOString(), list: await fetchList(item, item.sourceId, saved) };
    await saveEpisodesText(db, item.id, JSON.stringify(next));
    return { saved: next, failure: null };
  } catch (error) {
    return { saved, failure: catalogFailureOf(error) };
  }
}
