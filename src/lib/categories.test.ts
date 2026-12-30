import { makeItem } from '@/lib/__fixtures__/item';

import { buildCategories } from './categories';

describe('buildCategories', () => {
  it('lists the categories that have items in alphabetical order, with a few covers', () => {
    const items = [
      makeItem({ type: 'game' }),
      ...['a', 'b', 'c', 'd'].map((coverUrl) => makeItem({ type: 'anime', coverUrl })),
      makeItem({ type: 'book', coverUrl: 'x' }),
    ];
    expect(buildCategories(items)).toEqual([
      { type: 'anime', count: 4, covers: ['a', 'b', 'c'] },
      { type: 'book', count: 1, covers: ['x'] },
      { type: 'game', count: 1, covers: [] },
    ]);
  });

  it('counts a manga once, whatever its volumes', () => {
    const items = [
      makeItem({ type: 'manga', groupId: 'g' }),
      makeItem({ groupId: 'g', coverUrl: 'volume' }),
      makeItem({ groupId: 'saga' }),
    ];
    expect(buildCategories(items).map(({ type, count }) => [type, count])).toEqual([['book', 1], ['manga', 1]]);
  });

  it('is empty without items', () => {
    expect(buildCategories([])).toEqual([]);
  });
});
