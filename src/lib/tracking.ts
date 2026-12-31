// Rules and labels for tracking items: types, status, progress, rating and dates.
// Pure functions, tested in tracking.test.ts.

import type {
  Item,
  ItemFormat,
  ItemPatch,
  ItemStatus,
  ItemType,
  NewItemInput,
  SeasonFinish,
  SeasonRating,
} from '@/lib/types';

export const ITEM_TYPES: ItemType[] = ['book', 'game', 'anime', 'manga', 'series', 'movie'];
export const ITEM_STATUSES: ItemStatus[] = [
  'planned', 'in_progress', 'up_to_date', 'completed', 'paused', 'dropped', 'skipped',
];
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
  up_to_date: 'Up to date',
  completed: 'Completed',
  paused: 'Paused',
  dropped: 'Dropped',
  skipped: 'Skipped',
};

// What is added without a status goes to the backlog.
export function statusLabel(status: ItemStatus | null): string {
  return status === null ? 'Backlog' : STATUS_LABEL[status];
}

// Every status to choose from, in the order of the menus.
export const STATUS_CHOICES = [null, ...ITEM_STATUSES].map((status) => ({ value: status, label: statusLabel(status) }));

// What can get more episodes or chapters after everything that is out. The rest is finished once it is released.
const CONTINUING_TYPES: ItemType[] = ['series', 'anime', 'manga'];

// The statuses that make sense for a type. The filters of the Collection offer all of them.
export function statusChoices(type: ItemType) {
  return CONTINUING_TYPES.includes(type) ? STATUS_CHOICES : STATUS_CHOICES.filter(({ value }) => value !== 'up_to_date');
}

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
const MAX_COUNT = 100000;

// Books and games are usually bought; the rest is usually watched or read without owning it.
export function ownedByDefault(type: ItemType): boolean {
  return type === 'book' || type === 'game';
}

// Games have no total: playtime has no end.
export function hasProgressTotal(type: ItemType): boolean {
  return PROGRESS_UNIT[type] !== null && type !== 'game';
}

export function progressTotalOf(
  item: Pick<Item, 'type'> & Partial<Pick<Item, 'progressTotal' | 'pageCount'>>,
): number | null {
  if (!hasProgressTotal(item.type)) return null;
  return item.progressTotal ?? (item.type === 'book' ? item.pageCount : null) ?? null;
}

// "28 episodes". Null if the total is not known.
export function formatTotal(item: Parameters<typeof progressTotalOf>[0]): string | null {
  const total = progressTotalOf(item);
  const unit = PROGRESS_UNIT[item.type];
  return total && unit ? `${total} ${total === 1 ? unit.replace(/s$/, '') : unit}` : null;
}

// Progress as the user reads and types it: hours with one decimal for games, a whole number for the rest.
export function progressToText(type: ItemType, progress: number | null): string {
  if (progress === null) return '';
  return String(type === 'game' ? Math.round((progress / MINUTES_PER_HOUR) * 10) / 10 : progress);
}

export function formatProgress(type: ItemType, progress: number, total: number | null): string {
  const done = progressToText(type, progress);
  if (type === 'game') return `${done} h`;
  if (total !== null) return `${done}/${total} ${PROGRESS_UNIT[type]}`;
  return `${done} ${progress === 1 ? PROGRESS_UNIT[type]?.replace(/s$/, '') : PROGRESS_UNIT[type]}`;
}

export type Tracking = {
  type: ItemType;
  // mixed: a group whose items have different statuses, so there is none to show.
  status: ItemStatus | 'mixed' | null;
  progress: number | null;
  progressTotal: number | null;
};

export type TrackingSummary = {
  completed: boolean;
  // Null when the check or the bar already says it.
  label: string | null;
  // Part of the total, from 0 to 1, for the progress bar.
  ratio: number | null;
  amount: string | null;
  // The whole line in words, for the screen reader.
  spoken: string;
};

// How the status and the progress are shown in one line. Null if there is nothing to show.
export function summarizeTracking({ type, status, progress, progressTotal }: Tracking): TrackingSummary | null {
  const completed = status === 'completed';
  const total = progressTotal || null;
  // Something in progress has a bar from the start.
  const done = progress ?? (completed ? total : status === 'in_progress' && total !== null ? 0 : null);
  const hasAmount = PROGRESS_UNIT[type] !== null && done !== null;
  // Nothing left until the next season. With a larger total there is something new, and the bar shows it.
  const upToDate = status === 'up_to_date' && hasAmount && total !== null && done >= total;
  if (status === 'mixed' && !hasAmount) return null;

  // "12/12 episodes" repeats what the check already says.
  const hidesTotal = upToDate || (completed && done === total);
  const inWords = hasAmount ? formatProgress(type, done, hidesTotal ? null : total) : null;
  const ratio = hasAmount && !completed && !upToDate && total !== null ? Math.min(1, done / total) : null;
  const name = status === 'mixed' ? null : statusLabel(status);
  return {
    completed,
    label: (completed && hasAmount) || (status === 'in_progress' && ratio !== null) ? null : name,
    ratio,
    amount: ratio === null ? inWords : `${done}/${total}`,
    spoken: [name, inWords].filter(Boolean).join(', '),
  };
}

// Paused, dropped or skipped: its cover is shown in gray.
export function isSetAside(status: Tracking['status']): boolean {
  return status === 'paused' || status === 'dropped' || status === 'skipped';
}

// Null if the game was never found on Steam.
export function steamAppIdOf(item: Item): string | null {
  if (item.type !== 'game') return null;
  return item.source === 'steam' ? item.sourceId : item.steamAppId;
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

// Only what the user finished, for now or for good, or gave up can be scored.
export function canScore(status: ItemStatus | null): boolean {
  return status === 'completed' || status === 'up_to_date' || status === 'dropped';
}

function isWhole(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

// Reads a list from outside: only for series, one rating per season, in order.
export function cleanSeasonRatings(type: ItemType, values: unknown[]): SeasonRating[] {
  if (type !== 'series') return [];
  const ratings = new Map<number, number>();
  for (const value of values) {
    const { season, rating } = (value ?? {}) as Partial<SeasonRating>;
    if (isWhole(season, 1, MAX_COUNT) && isWhole(rating, 0, 100)) ratings.set(season, rating);
  }
  return [...ratings].map(([season, rating]) => ({ season, rating })).sort((a, b) => a.season - b.season);
}

// The same for the dates when the seasons were finished.
export function cleanSeasonFinishes(type: ItemType, values: unknown[]): SeasonFinish[] {
  if (type !== 'series') return [];
  const dates = new Map<number, string>();
  for (const value of values) {
    const { season, finishedAt } = (value ?? {}) as Partial<SeasonFinish>;
    if (isWhole(season, 1, MAX_COUNT) && isFinishDate(finishedAt)) dates.set(season, finishedAt);
  }
  return [...dates].map(([season, finishedAt]) => ({ season, finishedAt })).sort((a, b) => a.season - b.season);
}

// Null if no season has a rating.
export function seasonsAverage({ seasonRatings }: Pick<Item, 'seasonRatings'>): number | null {
  if (seasonRatings.length === 0) return null;
  return Math.round(seasonRatings.reduce((sum, { rating }) => sum + rating, 0) / seasonRatings.length);
}

// The rating that the user gave or, for a series without one, the average of its seasons.
export function ratingOf(item: Pick<Item, 'rating' | 'seasonRatings'>): number | null {
  return item.rating ?? seasonsAverage(item);
}

// The score to show. A rating stays stored if the status changes later, and comes back with it.
export function scoreOfItem(item: Item): number | null {
  return canScore(item.status) ? scoreOf(ratingOf(item)) : null;
}

// Choosing the same score changes nothing: the stored rating may be more precise.
export function changeScore(item: Item, score: number | null): ItemPatch {
  if (!canScore(item.status) || score === scoreOf(item.rating)) return {};
  return { rating: score === null ? null : score * 10 };
}

export type ScoreLevel = 'high' | 'mid' | 'low';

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

// What is remembered about something old may be only the year it was finished.
export function isFinishDate(value: unknown): value is string {
  return isCalendarDate(value) || (typeof value === 'string' && /^(19|20)\d{2}$/.test(value));
}

// The last day that a finish date can mean: "2014" is until 31 December.
export function lastDayOf(value: string): string {
  return value.length === 4 ? `${value}-12-31` : value;
}

// Dates are stored as text and the calendar uses Date objects in the phone's time zone.
// Noon keeps the same day even where the clock changes at midnight.
export function dateFromText(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}

export function dateToText(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// Today in the phone's time zone.
export function todayDate(now: Date = new Date()): string {
  return dateToText(now);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// "2026-12-28" becomes "28 Dec 2026". Only a year stays as it is.
export function formatDate(value: string): string {
  const [year, month, day] = value.split('-').map(Number);
  if (month === undefined) return value;
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

type StatusFields = Pick<Item, 'type' | 'status' | 'startedAt' | 'finishedAt' | 'progressTotal' | 'pageCount'>;

// Changes that come with a new status; null is the backlog. Choosing the current status changes nothing.
// Starting something fills in its start date, and completing what was in progress its finish date: marking
// something old from the backlog as completed says nothing about when it happened.
// "released" is how many episodes of a series are out, if it is known.
export function changeStatus(
  item: StatusFields,
  status: ItemStatus | null,
  today: string,
  released?: number | null,
): ItemPatch {
  if (item.status === status) return {};
  const patch: ItemPatch = { status };
  const isWaiting = item.status === null || item.status === 'planned';
  if (status === 'in_progress' && isWaiting && !item.startedAt) patch.startedAt = today;
  if (status === 'completed') {
    if (item.status === 'in_progress' && !item.finishedAt) patch.finishedAt = today;
    const total = progressTotalOf(item);
    if (total !== null) patch.progress = total;
  }
  // The total of an anime or a manga can include what is not out yet, so their progress stays.
  if (status === 'up_to_date' && item.type === 'series') {
    const total = progressTotalOf(item);
    const seen = released ?? total;
    if (seen !== null) patch.progress = seen;
    if (seen !== null && total !== null && seen > total) patch.progressTotal = seen;
  }
  return patch;
}

// Something new with the status that the user chose, as if it moved there from the backlog.
export function withStatus(entry: NewItemInput, status: ItemStatus | null, today: string): NewItemInput {
  const { type, progressTotal = null, pageCount = null } = entry;
  const added = { type, progressTotal, pageCount, status: null, startedAt: null, finishedAt: null };
  return { ...entry, ...changeStatus(added, status, today) };
}
