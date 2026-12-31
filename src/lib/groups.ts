// Groups of related items, such as the seasons of an anime. Each item keeps its own tracking;
// a group only exists because several active items share a groupId.
// Pure functions, tested in groups.test.ts.

import type { ImportUpdate } from '@/lib/import/plan';
import { titleNumbers } from '@/lib/text';
import { canScore, progressTotalOf, ratingOf, scoreOf, TYPE_PLURAL_LABEL, type Tracking } from '@/lib/tracking';
import type { Item, ItemPatch, ItemType } from '@/lib/types';

const SEPARATED = 'own:';
const NO_GROUP = { groupId: null, groupTitle: null, groupOrder: null, groupCoverUrl: null } satisfies ItemPatch;

// The group of an AniList chain is identified by its first entry, so every phone finds the same id.
export function anilistGroupId(rootId: string): string {
  return `anilist:${rootId}`;
}

// An item that the user took out of its group has an id that nobody shares, so it is never grouped again by itself.
export function separatePatch(item: Item): ItemPatch {
  return { ...NO_GROUP, groupId: `${SEPARATED}${item.id}` };
}

// Takes an item out of its group. The rest is never grouped by itself, so it needs no mark.
export function leavePatch(item: Item): ItemPatch {
  const joinsByItself = item.type === 'anime' ? item.source === 'anilist' : isSeriesType(item.type);
  return joinsByItself ? separatePatch(item) : NO_GROUP;
}

function isSeriesType(type: ItemType): boolean {
  return type === 'book' || type === 'manga';
}

// The items of a group have the same type, except the volumes of a manga: they are books.
export function canShareGroup(a: ItemType, b: ItemType): boolean {
  return a === b || (isSeriesType(a) && isSeriesType(b));
}

// A group with a manga is that manga, whatever its volumes are.
export function groupType(items: Item[]): ItemType {
  return items.some((item) => item.type === 'manga') ? 'manga' : items[0].type;
}

// Tells the volumes of the manga in the list apart, because they are not entries of their own.
export function splitVolumes(items: Item[]): { entries: Item[]; volumes: Item[] } {
  const series = new Set(items.flatMap((item) => (item.type === 'manga' && item.groupId ? item.groupId : [])));
  const isVolume = (item: Item) => item.type === 'book' && item.groupId !== null && series.has(item.groupId);
  return { entries: items.filter((item) => !isVolume(item)), volumes: items.filter(isVolume) };
}

export function isSeparated(item: Item): boolean {
  return item.groupId?.startsWith(SEPARATED) ?? false;
}

// coverUrl: only the one that the user chose. summarizeGroup has the one to show.
export type ItemGroup = { id: string; title: string; coverUrl: string | null; items: Item[] };
// "season": while filtering by the year something was finished, each season of a series is listed on its own, with the
// status, score and date of the season and the id of its series (see lib/filters.ts).
export type ListedItem = Item & { season?: number };
export type CollectionEntry =
  | { kind: 'item'; key: string; item: ListedItem }
  | { kind: 'group'; key: string; group: ItemGroup };

export function membersOf(entry: CollectionEntry): Item[] {
  return entry.kind === 'group' ? entry.group.items : [entry.item];
}

// The ids to go through when the user swipes from one item to the next: each item of a group in its order, and a manga
// without its volumes.
export function sequenceOf(entries: CollectionEntry[]): string[] {
  // Two seasons of a series have the same details.
  return [...new Set(splitVolumes(entries.flatMap(membersOf)).entries.map((item) => item.id))];
}

// By the number in the title if it orders all of them ("Rocky", "Rocky II"). Otherwise, oldest first, and the ones of
// the same year by title. Infinity minus Infinity is not a number, so two items without a year go on to the title.
function sortByTitle(items: Item[]): Item[] {
  const numbers = titleNumbers(items.map((item) => item.title));
  if (numbers) {
    const byId = new Map(items.map((item, index) => [item.id, numbers[index]]));
    return [...items].sort((a, b) => (byId.get(a.id) ?? 0) - (byId.get(b.id) ?? 0));
  }
  return [...items].sort(
    (a, b) =>
      (a.releaseYear ?? Infinity) - (b.releaseYear ?? Infinity) ||
      a.title.localeCompare(b.title, undefined, { numeric: true }),
  );
}

// First the manga, then its volumes by their number, and then the rest.
function sortAutomatically(items: Item[]): Item[] {
  const volumes = items.filter((item) => item.type === 'book' && item.volume !== null);
  const others = items.filter((item) => !volumes.includes(item));
  return [
    ...sortByTitle(others.filter((item) => item.type === 'manga')),
    ...volumes.sort((a, b) => (a.volume ?? 0) - (b.volume ?? 0) || a.title.localeCompare(b.title)),
    ...sortByTitle(others.filter((item) => item.type !== 'manga')),
  ];
}

// The order that the user arranged goes first. What joined the group later goes after it, in the automatic order.
export function sortMembers(items: Item[]): Item[] {
  const arranged = items.filter((item) => item.groupOrder !== null);
  const rest = items.filter((item) => item.groupOrder === null);
  return [...arranged.sort((a, b) => (a.groupOrder ?? 0) - (b.groupOrder ?? 0)), ...sortAutomatically(rest)];
}

// Changes to move an item to another place. "items" are in the order that the user sees, and places start at 0.
export function moveMember(items: Item[], from: number, to: number): ImportUpdate[] {
  const next = [...items];
  next.splice(to, 0, ...next.splice(from, 1));
  return next.flatMap((item, index) =>
    item.groupOrder === index + 1 ? [] : [{ item, patch: { groupOrder: index + 1 } }],
  );
}

// Changes to go back to the automatic order.
export function clearOrder(items: Item[]): ImportUpdate[] {
  return items.flatMap((item) => (item.groupOrder === null ? [] : [{ item, patch: { groupOrder: null } }]));
}

// Changes to give the group another cover. Null: the automatic one.
export function coverUpdates(items: Item[], groupCoverUrl: string | null): ImportUpdate[] {
  return items.flatMap((item) => (item.groupCoverUrl === groupCoverUrl ? [] : [{ item, patch: { groupCoverUrl } }]));
}

// Covers chosen for a group that nobody uses after these changes. "items" are all the members of their groups.
export function unusedGroupCovers(items: Item[], updates: ImportUpdate[]): string[] {
  const patches = new Map(updates.map(({ item, patch }) => [item.id, patch]));
  const used = new Set(items.map((item) => ({ ...item, ...patches.get(item.id) }).groupCoverUrl));
  return [...new Set(items.flatMap((item) => item.groupCoverUrl ?? []))].filter((url) => !used.has(url));
}

export function toGroup(id: string, items: Item[]): ItemGroup {
  const members = sortMembers(items);
  return {
    id,
    title: members.find((item) => item.groupTitle)?.groupTitle ?? members[0].title,
    coverUrl: members.find((item) => item.groupCoverUrl)?.groupCoverUrl ?? null,
    items: members,
  };
}

// One entry per group, in the place of its first item. A group with a single visible item is shown as that item.
export function buildEntries(items: Item[]): CollectionEntry[] {
  const members = new Map<string, Item[]>();
  for (const item of items) {
    if (item.groupId) members.set(item.groupId, [...(members.get(item.groupId) ?? []), item]);
  }
  const done = new Set<string>();
  const entries: CollectionEntry[] = [];
  for (const item of items) {
    const own = item.groupId ? (members.get(item.groupId) ?? []) : [];
    if (!item.groupId || own.length < 2) {
      entries.push({ kind: 'item', key: item.id, item });
    } else if (!done.has(item.groupId)) {
      done.add(item.groupId);
      entries.push({ kind: 'group', key: item.groupId, group: toGroup(item.groupId, own) });
    }
  }
  return entries;
}

// What the user skipped is not part of the progress of its group, unless they skipped all of it.
function withoutSkipped(items: Item[]): Item[] {
  const kept = items.filter((item) => item.status !== 'skipped');
  return kept.length > 0 ? kept : items;
}

// The status they share. Some finished and some not means in progress, and nothing left except what is not out yet means
// up to date. Otherwise there is no single answer.
function groupStatus(items: Item[]): Tracking['status'] {
  const statuses = new Set(items.map((item) => item.status));
  if (statuses.size === 1) return items[0].status;
  if (statuses.has('in_progress')) return 'in_progress';
  const others = [...statuses].filter((status) => status !== 'completed' && status !== 'up_to_date');
  if (others.length === 0) return 'up_to_date';
  return statuses.size > others.length && others.every((status) => status === 'planned') ? 'in_progress' : 'mixed';
}

// Different volumes: two editions of the same number are one. A book without a number is another one.
export function countVolumes(books: Item[]): number {
  const numbers = books.flatMap((book) => book.volume ?? []);
  return new Set(numbers).size + books.length - numbers.length;
}

// "12 of 16 volumes". Without the total, or with more volumes than it says, only "12 volumes".
export function volumesLabel(owned: number, total: number | null): string {
  const unit = (total !== null && total >= owned ? total : owned) === 1 ? 'volume' : 'volumes';
  return total !== null && total >= owned ? `${owned} of ${total} ${unit}` : `${owned} ${unit}`;
}

// Seasons only if all of them are; anime and series can also have films and specials.
function countLabel(items: Item[]): string {
  const { entries, volumes } = splitVolumes(items);
  if (volumes.length > 0) return volumesLabel(countVolumes(volumes), entries.length === 1 ? entries[0].volumesTotal : null);
  const [{ type }] = items;
  const isEpisodic = type === 'anime' || type === 'series';
  const unit = isEpisodic
    ? items.every((item) => item.format === 'tv')
      ? 'seasons'
      : 'entries'
    : TYPE_PLURAL_LABEL[type].toLowerCase();
  return `${items.length} ${unit}`;
}

export type GroupSummary = {
  coverUrl: string | null;
  // "3 seasons", "3 entries", "3 movies"...
  count: string;
  years: string | null;
  status: Tracking['status'];
  progress: number | null;
  progressTotal: number | null;
  score: number | null;
};

// The status, the progress and the score of a manga are its own, not the ones of its volumes.
export function summarizeGroup({ coverUrl, items: members }: ItemGroup): GroupSummary {
  const type = groupType(members);
  const items = type === 'manga' ? members.filter((item) => item.type === type) : members;
  const years = items.flatMap((item) => item.releaseYear ?? []);
  const [from, to] = [Math.min(...years), Math.max(...years)];
  const tracked = withoutSkipped(items);
  const totals = tracked.map(progressTotalOf);
  const ratings = items.flatMap((item) => (canScore(item.status) ? (ratingOf(item) ?? []) : []));
  return {
    coverUrl: coverUrl ?? [...items, ...members].find((item) => item.coverUrl)?.coverUrl ?? null,
    count: countLabel(members),
    years: years.length === 0 ? null : from === to ? String(from) : `${from}-${to}`,
    status: groupStatus(tracked),
    progress: tracked.some((item) => item.progress !== null)
      ? tracked.reduce((sum, item) => sum + (item.progress ?? 0), 0)
      : null,
    // An unknown total would make the sum wrong.
    progressTotal: totals.reduce<number | null>((sum, total) => (sum === null || total === null ? null : sum + total), 0),
    score: ratings.length === 0 ? null : scoreOf(ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length),
  };
}
