// Collection merge. Used by backup import, and later by Google Drive sync.
// Rules:
// - Items are identified by id.
// - The version with the latest updatedAt wins; on a tie, the local one stays.
// - Soft deletes (deletedAt) are treated like any other change, so they propagate.
// - Two active items never share a barcode or a source entry (such as the same Steam game):
//   the incoming one is skipped.

import type { Item } from '@/lib/types';

export type MergeOperation = { kind: 'insert' | 'update'; item: Item };

export type MergePlan = {
  // In the order in which they must be applied.
  operations: MergeOperation[];
  skipped: Item[];
};

function isNewer(candidate: string, current: string): boolean {
  return Date.parse(candidate) > Date.parse(current);
}

// Keys that only one active item can hold. They match the unique indexes in lib/db/migrations.ts.
function uniqueKeys(item: Item): string[] {
  if (item.deletedAt) return [];
  const keys: string[] = [];
  if (item.barcode) keys.push(`barcode:${item.barcode}`);
  if (item.sourceId && item.type !== 'book') keys.push(`source:${item.type}:${item.source}:${item.sourceId}`);
  return keys;
}

export function planMerge(local: Item[], incoming: Item[]): MergePlan {
  const byId = new Map(local.map((item) => [item.id, item]));
  const owners = new Map<string, string>();
  for (const item of local) {
    for (const key of uniqueKeys(item)) owners.set(key, item.id);
  }

  const plan: MergePlan = { operations: [], skipped: [] };
  for (const item of incoming) {
    const current = byId.get(item.id);
    if (current && !isNewer(item.updatedAt, current.updatedAt)) continue;

    const keys = uniqueKeys(item);
    if (keys.some((key) => (owners.get(key) ?? item.id) !== item.id)) {
      plan.skipped.push(item);
      continue;
    }

    // Updates the key map with the new version.
    if (current) {
      for (const key of uniqueKeys(current)) owners.delete(key);
    }
    for (const key of keys) owners.set(key, item.id);

    plan.operations.push({ kind: current ? 'update' : 'insert', item });
    byId.set(item.id, item);
  }
  return plan;
}
