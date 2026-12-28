import { makeItem } from '@/lib/__fixtures__/item';

import { buildCollectionRows, layoutRows } from './collection-rows';

const items = [
  makeItem({ id: 'game', type: 'game' }),
  makeItem({ id: 'anime-1', type: 'anime' }),
  makeItem({ id: 'book', type: 'book' }),
  makeItem({ id: 'anime-2', type: 'anime' }),
];

describe('collection rows', () => {
  it('keeps the items as they are without grouping', () => {
    expect(buildCollectionRows(items, false).map((row) => row.key)).toEqual(['game', 'anime-1', 'book', 'anime-2']);
  });

  it('groups by category in alphabetical order with the number of items', () => {
    const rows = buildCollectionRows(items, true);
    expect(rows.map((row) => row.key)).toEqual([
      'header-anime',
      'anime-1',
      'anime-2',
      'header-book',
      'book',
      'header-game',
      'game',
    ]);
    expect(rows[0]).toMatchObject({ kind: 'header', type: 'anime', count: 2 });
  });

  it('has no headers without items', () => {
    expect(buildCollectionRows([], true)).toEqual([]);
  });

  it('computes the position of rows with different heights', () => {
    const layouts = layoutRows(buildCollectionRows(items, true), { header: 40, item: 100 });
    expect(layouts.map((layout) => layout.offset)).toEqual([0, 40, 140, 240, 280, 380, 420]);
    expect(layouts[3]).toEqual({ length: 40, offset: 240, index: 3 });
  });
});
