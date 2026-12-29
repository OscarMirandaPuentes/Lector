// Finds which anime belong together by following their prequels in AniList up to the first entry.

import type { SQLiteDatabase } from 'expo-sqlite';

import { catalogFailureOf, type CatalogFailure } from '@/lib/catalog';
import { applyImport, listItems } from '@/lib/db/items';
import { anilistGroupId, isSeparated, separatePatch, sortMembers, toGroup, type ItemGroup } from '@/lib/groups';
import { fetchAnimeLinks, type AnimeLinks } from '@/lib/lookup/anilist';
import type { Item } from '@/lib/types';

import type { ImportPlan, ImportUpdate } from './plan';

// path: from the entry to the root, both included.
export type AnimeRoot = { id: string; title: string; path: string[] };
export type RootsResult = { roots: Map<string, AnimeRoot>; failure: CatalogFailure | null };

const IDS_PER_REQUEST = 50;
// The longest chains have about 20 entries. The limit only avoids an endless search.
const MAX_ROUNDS = 40;
// AniList allows 30 requests per minute: a long search slows down after the first ones.
const FAST_REQUESTS = 10;
const PAUSE_MS = 2200;

type RootOptions = {
  isCancelled?: () => boolean;
  fetchLinks?: (ids: string[]) => Promise<AnimeLinks[]>;
  wait?: (ms: number) => Promise<void>;
};

// First entry of the chain of each id. The ids that could not be followed to the end are left out.
export async function findAnimeRoots(ids: string[], options: RootOptions = {}): Promise<RootsResult> {
  const { isCancelled = () => false, fetchLinks = fetchAnimeLinks } = options;
  const wait = options.wait ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  // Null: AniList does not have that entry any more.
  const known = new Map<string, AnimeLinks | null>();
  let failure: CatalogFailure | null = null;
  let requests = 0;

  let pending = [...new Set(ids)];
  for (let round = 0; round < MAX_ROUNDS && pending.length > 0 && !failure; round++) {
    const found: AnimeLinks[] = [];
    for (let i = 0; i < pending.length && !isCancelled(); i += IDS_PER_REQUEST) {
      const batch = pending.slice(i, i + IDS_PER_REQUEST);
      if (++requests > FAST_REQUESTS) await wait(PAUSE_MS);
      try {
        const links = await fetchLinks(batch);
        for (const id of batch) known.set(id, links.find((link) => link.id === id) ?? null);
        found.push(...links);
      } catch (error) {
        failure = catalogFailureOf(error);
        break;
      }
    }
    if (isCancelled()) break;
    pending = [...new Set(found.flatMap((link) => link.prequelId ?? []))].filter((id) => !known.has(id));
  }

  const roots = new Map<string, AnimeRoot>();
  for (const id of ids) {
    const visited = new Set<string>();
    let current = known.get(id);
    while (current && !visited.has(current.id)) {
      visited.add(current.id);
      const { prequelId } = current;
      const previous: AnimeLinks | null | undefined = prequelId ? known.get(prequelId) : null;
      if (previous === null) {
        roots.set(id, { id: current.id, title: current.title, path: [...visited] });
        break;
      }
      current = previous;
    }
  }
  return { roots, failure };
}

function canBeGrouped(item: Item): boolean {
  return item.type === 'anime' && item.source === 'anilist' && item.sourceId !== null && item.groupId === null;
}

export async function listUngroupedAnime(db: SQLiteDatabase): Promise<Item[]> {
  return (await listItems(db, { type: 'anime' })).filter(canBeGrouped);
}

export type GroupProposal = {
  // Groups that would change, with the items they already have.
  groups: ItemGroup[];
  // One per ungrouped item, also for the ones without relatives: a later season will find them.
  updates: ImportUpdate[];
};

// The group of its closest prequel in the collection, which the user may have changed by hand. Otherwise, the one of its root.
// A group that already exists keeps its name.
function groupFor(items: Item[], root: AnimeRoot): { groupId: string; groupTitle: string } {
  const grouped = items.filter((item) => item.source === 'anilist' && item.groupId !== null && !isSeparated(item));
  const prequel = root.path.map((id) => grouped.find((item) => item.sourceId === id)).find(Boolean);
  const groupId = prequel?.groupId ?? anilistGroupId(root.id);
  const named = items.find((item) => item.groupId === groupId && item.groupTitle);
  return { groupId, groupTitle: named?.groupTitle ?? root.title };
}

// "items" are the active anime of the collection.
export function proposeGroups(items: Item[], roots: Map<string, AnimeRoot>): GroupProposal {
  const updates = items.filter(canBeGrouped).flatMap((item) => {
    const root = roots.get(item.sourceId ?? '');
    return root ? [{ item, patch: groupFor(items, root) }] : [];
  });
  const groups = [...new Set(updates.map(({ patch }) => patch.groupId))].flatMap((groupId) => {
    const members = [
      ...items.filter((item) => item.groupId === groupId),
      ...updates.filter(({ patch }) => patch.groupId === groupId).map(({ item, patch }) => ({ ...item, ...patch })),
    ];
    return members.length > 1 ? [toGroup(groupId, sortMembers(members))] : [];
  });
  return { groups: groups.sort((a, b) => a.title.localeCompare(b.title)), updates };
}

// The items of a group that the user rejected are marked as separated, so they are not proposed again.
export function planGroups({ updates }: GroupProposal, rejected: ReadonlySet<string>): ImportPlan {
  return {
    add: [],
    update: updates.map(({ item, patch }) =>
      patch.groupId && rejected.has(patch.groupId) ? { item, patch: separatePatch(item) } : { item, patch },
    ),
    unchanged: 0,
    deleted: 0,
  };
}

// Puts one anime in its group, together with its relatives that have none yet.
// Returns the title of the group, or null if it has no relatives in the collection.
export async function groupAnime(db: SQLiteDatabase, item: Item, options: RootOptions = {}): Promise<string | null> {
  if (!canBeGrouped(item)) return null;
  const ungrouped = await listUngroupedAnime(db);
  const { roots, failure } = await findAnimeRoots(ungrouped.flatMap((other) => other.sourceId ?? []), options);
  const root = roots.get(item.sourceId ?? '');
  if (!root) throw new Error(`No group found: ${failure ?? 'unknown entry'}`);

  // Read again: the user may have changed something during the search.
  const proposal = proposeGroups(await listItems(db, { type: 'anime' }), roots);
  const groupId = proposal.updates.find((update) => update.item.id === item.id)?.patch.groupId;
  if (!groupId) return null;
  const updates = proposal.updates.filter(({ patch }) => patch.groupId === groupId);
  await applyImport(db, { add: [], update: updates, unchanged: 0, deleted: 0 });
  return proposal.groups.find((group) => group.id === groupId)?.title ?? null;
}
