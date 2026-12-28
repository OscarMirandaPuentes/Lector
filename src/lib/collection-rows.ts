// Rows of the Collection list: the items alone, or grouped under a header per category.
// Pure functions, tested in collection-rows.test.ts.

import { ITEM_TYPES, TYPE_PLURAL_LABEL } from '@/lib/tracking';
import type { Item, ItemType } from '@/lib/types';

export type CollectionRow =
  | { kind: 'header'; key: string; type: ItemType; count: number }
  | { kind: 'item'; key: string; item: Item };

const TYPES_BY_NAME = [...ITEM_TYPES].sort((a, b) => TYPE_PLURAL_LABEL[a].localeCompare(TYPE_PLURAL_LABEL[b]));

// Categories go in alphabetical order and those without items are left out. Items keep their order.
export function buildCollectionRows(items: Item[], grouped: boolean): CollectionRow[] {
  const toRow = (item: Item): CollectionRow => ({ kind: 'item', key: item.id, item });
  if (!grouped) return items.map(toRow);
  return TYPES_BY_NAME.flatMap((type) => {
    const own = items.filter((item) => item.type === type);
    if (own.length === 0) return [];
    return [{ kind: 'header' as const, key: `header-${type}`, type, count: own.length }, ...own.map(toRow)];
  });
}

export type RowLayout = { length: number; offset: number; index: number };

// Position of every row, so the list never has to measure them.
export function layoutRows(rows: CollectionRow[], heights: Record<CollectionRow['kind'], number>): RowLayout[] {
  let offset = 0;
  return rows.map((row, index) => {
    const layout = { length: heights[row.kind], offset, index };
    offset += layout.length;
    return layout;
  });
}
