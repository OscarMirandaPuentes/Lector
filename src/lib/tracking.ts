// Rules and labels for tracking items: types, status, progress, rating and dates.
// Pure functions, tested in tracking.test.ts.

import type { Item, ItemFormat, ItemPatch, ItemStatus, ItemType } from '@/lib/types';

export const ITEM_TYPES: ItemType[] = ['book', 'game', 'anime', 'manga', 'series', 'movie'];
export const ITEM_STATUSES: ItemStatus[] = ['planned', 'in_progress', 'completed', 'paused', 'dropped'];
export const ITEM_FORMATS: ItemFormat[] = ['tv', 'movie', 'ova', 'ona', 'special'];

export const TYPE_LABEL: Record<ItemType, string> = {
  book: 'Book',
  game: 'Game',
  anime: 'Anime',
  manga: 'Manga',
  series: 'Series',
  movie: 'Movie',
};

export const TYPE_PLURAL_LABEL: Record<ItemType, string> = {
  book: 'Books',
  game: 'Games',
  anime: 'Anime',
  manga: 'Manga',
  series: 'Series',
  movie: 'Movies',
};

export const STATUS_LABEL: Record<ItemStatus, string> = {
  planned: 'Planned',
  in_progress: 'In progress',
  completed: 'Completed',
  paused: 'Paused',
  dropped: 'Dropped',
};

export const FORMAT_LABEL: Record<ItemFormat, string> = {
  tv: 'TV',
  movie: 'Movie',
  ova: 'OVA',
  ona: 'ONA',
  special: 'Special',
};

// Unit shown next to the progress. Movies have no progress: the status is enough.
export const PROGRESS_UNIT: Record<ItemType, string | null> = {
  book: 'pages',
  game: 'hours',
  anime: 'episodes',
  manga: 'chapters',
  series: 'episodes',
  movie: null,
};

const MINUTES_PER_HOUR = 60;

// Books and games are usually bought; the rest is usually watched or read without owning it.
export function ownedByDefault(type: ItemType): boolean {
  return type === 'book' || type === 'game';
}

// Games have no total: playtime has no end.
export function hasProgressTotal(type: ItemType): boolean {
  return PROGRESS_UNIT[type] !== null && type !== 'game';
}

export function progressTotalOf(item: Item): number | null {
  if (!hasProgressTotal(item.type)) return null;
  return item.progressTotal ?? (item.type === 'book' ? item.pageCount : null);
}

// Progress as the user reads and types it: hours with one decimal for games, a whole number for the rest.
export function progressToText(type: ItemType, progress: number | null): string {
  if (progress === null) return '';
  return String(type === 'game' ? Math.round((progress / MINUTES_PER_HOUR) * 10) / 10 : progress);
}

export function describeProgress(item: Item): string | null {
  const unit = PROGRESS_UNIT[item.type];
  if (unit === null || item.progress === null) return null;
  return formatProgress(item.type, item.progress, progressTotalOf(item));
}

export function formatProgress(type: ItemType, progress: number, total: number | null): string {
  const done = progressToText(type, progress);
  if (type === 'game') return `${done} h`;
  return `${total === null ? done : `${done}/${total}`} ${PROGRESS_UNIT[type]}`;
}

// Moves the progress by one unit (one hour for games) without leaving the range from 0 to the total.
export function stepProgress(item: Item, direction: 1 | -1): number {
  const step = item.type === 'game' ? MINUTES_PER_HOUR : 1;
  const next = Math.max(0, (item.progress ?? 0) + step * direction);
  const total = progressTotalOf(item);
  // A total lower than the current progress must not pull it down when adding.
  return total === null ? next : Math.min(next, Math.max(total, item.progress ?? 0));
}

// Ratings are stored from 0 to 100 and shown as a whole score from 1 to 10.
export const SCORES = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1];

export function scoreOf(rating: number | null): number | null {
  return rating === null ? null : Math.max(1, Math.round(rating / 10));
}

// Only what the user finished or gave up can be scored.
export function canScore(status: ItemStatus | null): boolean {
  return status === 'completed' || status === 'dropped';
}

// The score to show. A rating stays stored if the status changes later, and comes back with it.
export function scoreOfItem(item: Item): number | null {
  return canScore(item.status) ? scoreOf(item.rating) : null;
}

// Choosing the same score changes nothing: the stored rating may be more precise.
export function changeScore(item: Item, score: number | null): ItemPatch {
  if (!canScore(item.status) || score === scoreOf(item.rating)) return {};
  return { rating: score === null ? null : score * 10 };
}

export type ScoreLevel = 'high' | 'mid' | 'low';

export const SCORE_LEVEL_LABEL: Record<ScoreLevel, string> = {
  high: 'Favorable',
  mid: 'Mixed',
  low: 'Unfavorable',
};

export function scoreLevel(score: number): ScoreLevel {
  if (score >= 7) return 'high';
  return score >= 4 ? 'mid' : 'low';
}

// Result of reading a text field. An empty field is valid and clears the value.
export type FieldResult<T> = { ok: true; value: T | null } | { ok: false; error: string };

function parseWholeNumber(text: string, max: number, error: string): FieldResult<number> {
  const value = text.trim();
  if (!value) return { ok: true, value: null };
  if (!/^\d+$/.test(value) || Number(value) > max) return { ok: false, error };
  return { ok: true, value: Number(value) };
}

const MAX_COUNT = 100000;

export function parseProgress(type: ItemType, text: string): FieldResult<number> {
  if (type !== 'game') return parseWholeNumber(text, MAX_COUNT, 'Use a whole number.');
  const value = text.trim().replace(',', '.');
  if (!value) return { ok: true, value: null };
  if (!/^\d+(\.\d+)?$/.test(value) || Number(value) > MAX_COUNT) return { ok: false, error: 'Use a number of hours.' };
  return { ok: true, value: Math.round(Number(value) * MINUTES_PER_HOUR) };
}

export function parseTotal(text: string): FieldResult<number> {
  return parseWholeNumber(text, MAX_COUNT, 'Use a whole number.');
}

// True only for real calendar dates: 2026-02-30 is rejected.
export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function parseDate(text: string): FieldResult<string> {
  const value = text.trim();
  if (!value) return { ok: true, value: null };
  return isCalendarDate(value) ? { ok: true, value } : { ok: false, error: 'Use YYYY-MM-DD.' };
}

// Today in the phone's time zone.
export function todayDate(now: Date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// Changes that come with a new status; null clears it. Choosing the current status changes nothing.
// Dates are only filled in when the user moves forward from a tracked status: marking an old,
// unclassified item as completed says nothing about when it happened.
export function changeStatus(item: Item, status: ItemStatus | null, today: string): ItemPatch {
  if (item.status === status) return {};
  const patch: ItemPatch = { status };
  if (status === 'in_progress' && item.status === 'planned' && !item.startedAt) patch.startedAt = today;
  if (status === 'completed') {
    if (item.status === 'in_progress' && !item.finishedAt) patch.finishedAt = today;
    const total = progressTotalOf(item);
    if (total !== null) patch.progress = total;
  }
  return patch;
}
