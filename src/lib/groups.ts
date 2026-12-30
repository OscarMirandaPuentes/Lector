// Groups of related items, such as the seasons of an anime. Each item keeps its own tracking;
// a group only exists because several active items share a groupId.
// Pure functions, tested in groups.test.ts.

import type { ImportUpdate } from '@/lib/import/plan';
import { titleNumbers } from '@/lib/text';
import { canScore, progressTotalOf, scoreOf, TYPE_PLURAL_LABEL, type Tracking } from '@/lib/tracking';
import type { Item, ItemPatch } from '@/lib/types';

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

// Takes an item out of its group. Only the anime from AniList is grouped by itself, so the rest needs no mark.
export function leavePatch(item: Item): ItemPatch {
  return item.type === 'anime' && item.source === 'anilist' ? separatePatch(item) : NO_GROUP;
}

export function isSeparated(item: Item): boolean {
  return item.groupId?.startsWith(SEPARATED) ?? false;
}

// coverUrl: only the one that the user chose. summarizeGroup has the one to show.
export type ItemGroup = { id: string; title: string; coverUrl: string | null; items: Item[] };
export type CollectionEntry =
  | { kind: 'item'; key: string; item: Item }
  | { kind: 'group'; key: string; group: ItemGroup };

// By the number in the title if it orders all of them ("Rocky", "Rocky II"). Otherwise, oldest first, and the ones of
// the same year by title. Infinity minus Infinity is not a number, so two items without a year go on to the title.
function sortAutomatically(items: Item[]): Item[] {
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

// The status they share. Some finished and some not means in progress. Otherwise there is no single answer.
function groupStatus(items: Item[]): Tracking['status'] {
  const statuses = new Set(items.map((item) => item.status));
  if (statuses.size === 1) return items[0].status;
  if (statuses.has('in_progress')) return 'in_progress';
  return statuses.size === 2 && statuses.has('completed') && statuses.has('planned') ? 'in_progress' : 'mixed';
}

// Seasons only if all of them are; anime and series can also have films and specials.
function countLabel(items: Item[]): string {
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

export function summarizeGroup({ coverUrl, items }: ItemGroup): GroupSummary {
  const years = items.flatMap((item) => item.releaseYear ?? []);
  const [from, to] = [Math.min(...years), Math.max(...years)];
  const tracked = items.some((item) => item.progress !== null);
  const totals = items.map(progressTotalOf);
  const ratings = items.flatMap((item) => (canScore(item.status) ? (item.rating ?? []) : []));
  return {
    coverUrl: coverUrl ?? items.find((item) => item.coverUrl)?.coverUrl ?? null,
    count: countLabel(items),
    years: years.length === 0 ? null : from === to ? String(from) : `${from}-${to}`,
    status: groupStatus(items),
    progress: tracked ? items.reduce((sum, item) => sum + (item.progress ?? 0), 0) : null,
    // An unknown total would make the sum wrong.
    progressTotal: totals.reduce<number | null>((sum, total) => (sum === null || total === null ? null : sum + total), 0),
    score: ratings.length === 0 ? null : scoreOf(ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length),
  };
}
