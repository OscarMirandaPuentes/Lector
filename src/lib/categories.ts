// Categories of the Collection. Pure functions, tested in categories.test.ts.

import { splitVolumes } from '@/lib/groups';
import { ITEM_TYPES, TYPE_PLURAL_LABEL } from '@/lib/tracking';
import type { Item, ItemType } from '@/lib/types';

export type Category = { type: ItemType; count: number; covers: string[] };

const COVERS_PER_CATEGORY = 3;
const TYPES_BY_NAME = [...ITEM_TYPES].sort((a, b) => TYPE_PLURAL_LABEL[a].localeCompare(TYPE_PLURAL_LABEL[b]));

// In alphabetical order, with the first covers of each one. Categories without items are left out.
// A manga counts once, whatever its volumes. "volumes" are the ids of all the volumes: the ones that are shown without
// their manga count one by one, also as manga.
export function buildCategories(items: Item[], volumes: ReadonlySet<string> = new Set()): Category[] {
  const { entries } = splitVolumes(items);
  return TYPES_BY_NAME.flatMap((type) => {
    const own = entries.filter((item) => (volumes.has(item.id) ? 'manga' : item.type) === type);
    if (own.length === 0) return [];
    const covers = own.flatMap((item) => item.coverUrl ?? []).slice(0, COVERS_PER_CATEGORY);
    return [{ type, count: own.length, covers }];
  });
}
