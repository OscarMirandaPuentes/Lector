// Decides what an import from a store changes in the library. Pure functions, tested in plan.test.ts.
// Rules:
// - An entry matches the item with the same source and source id, or with the same Steam app id.
// - Otherwise it matches an item from another source with the same title, even if it was bought on another platform:
//   a game is one item with several platforms.
// - A match only gains playtime, achievements, its Steam app id, the platform of the store and, if it has none, a cover.
//   Status, rating and notes are never touched.
// - A game shared by the Steam family has no mark. Its "Steam Family" text is only written when the item is linked
//   and has no platform, and it is removed if the user buys the game later.
// - Entries that the user deleted from the library are not added again.

import { cleanPlatforms, STEAM_FAMILY } from '@/lib/platforms';
import { titleKey } from '@/lib/text';
import { steamAppIdOf } from '@/lib/tracking';
import type { Item, ItemPatch, NewItemInput } from '@/lib/types';

export type ImportUpdate = { item: Item; patch: ItemPatch };
export type ImportPlan = {
  add: NewItemInput[];
  update: ImportUpdate[];
  unchanged: number;
  deleted: number;
};

function sameEntry(item: Item, entry: NewItemInput): boolean {
  if (item.type !== entry.type) return false;
  if (item.source === entry.source && item.sourceId === entry.sourceId) return true;
  return entry.source === 'steam' && item.steamAppId !== null && item.steamAppId === entry.sourceId;
}

function sameTitle(item: Item, entry: NewItemInput): boolean {
  return (
    item.type === entry.type &&
    // Two entries of the same store with different ids are different games, even with the same title.
    item.source !== entry.source &&
    titleKey(item.title) === titleKey(entry.title)
  );
}

// "items" includes the deleted ones.
export function planImport(items: Item[], entries: NewItemInput[]): ImportPlan {
  const active = items.filter((item) => !item.deletedAt);
  const deleted = items.filter((item) => item.deletedAt);
  const matched = new Set<string>();
  const plan: ImportPlan = { add: [], update: [], unchanged: 0, deleted: 0 };

  for (const entry of entries) {
    const match =
      active.find((item) => sameEntry(item, entry)) ??
      active.find((item) => !matched.has(item.id) && sameTitle(item, entry));
    if (!match) {
      if (deleted.some((item) => sameEntry(item, entry))) plan.deleted++;
      else plan.add.push(entry);
      continue;
    }

    matched.add(match.id);
    const patch: ItemPatch = {};
    if ((entry.progress ?? 0) > (match.progress ?? 0)) patch.progress = entry.progress;
    if (!match.coverUrl && entry.coverUrl) patch.coverUrl = entry.coverUrl;
    if (entry.source === 'steam' && entry.sourceId && !steamAppIdOf(match)) {
      patch.steamAppId = entry.sourceId;
      if (entry.platform && !match.platform && match.platforms.length === 0) patch.platform = entry.platform;
    }
    if (entry.platforms?.some((platform) => !match.platforms.includes(platform))) {
      patch.platforms = cleanPlatforms([...match.platforms, ...entry.platforms]);
      // The store says so, whatever the item had.
      if (!match.owned) patch.owned = true;
      if (match.platform === STEAM_FAMILY) patch.platform = null;
    }
    // Without data from the store, what is saved stays.
    if (typeof entry.achievementsTotal === 'number') {
      const { achievements = null, achievementsTotal } = entry;
      if (achievements !== match.achievements || achievementsTotal !== match.achievementsTotal) {
        Object.assign(patch, { achievements, achievementsTotal });
      }
    }
    if (Object.keys(patch).length > 0) plan.update.push({ item: match, patch });
    else plan.unchanged++;
  }
  return plan;
}
