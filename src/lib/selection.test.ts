import { makeItem } from '@/lib/__fixtures__/item';

import { areGames, canGroup, canMark, describeDeletion, describeLimits } from './selection';

const item = (title: string, overrides = {}) => makeItem({ id: title, title, ...overrides });
const all = (items: { id: string }[]) => new Set(items.map(({ id }) => id));

describe('canGroup', () => {
  it('needs items of the same category, or a manga and its volumes', () => {
    expect(canGroup([])).toBe(false);
    expect(canGroup([item('Dune')])).toBe(true);
    expect(canGroup([item('Dune'), item('Vagabond', { type: 'manga' })])).toBe(true);
    expect(canGroup([item('Dune'), item('Alien', { type: 'movie' })])).toBe(false);
  });
});

describe('describeLimits', () => {
  it('says why something is not available', () => {
    const [book, movie, series, manga] = (['book', 'movie', 'series', 'manga'] as const).map((type) => item(type, { type }));
    expect(describeLimits([])).toContain('Tap the items');
    expect(describeLimits([book])).toBeNull();
    expect(describeLimits([manga, book])).toBeNull();
    expect(describeLimits([movie, series])).toContain('can be grouped');
    expect(describeLimits([movie, book])).toContain('no physical format in common');
    expect(describeLimits([manga])).toContain('its volumes');
  });
});

describe('describeDeletion', () => {
  it('names what will be deleted, up to three titles', () => {
    const items = ['Hades', 'Celeste', 'Balatro', 'Portal', 'Portal 2'].map((title) => item(title));
    const describe = (count: number) => describeDeletion(items.slice(0, count), all(items));
    expect(describe(1)).toEqual({ title: 'Delete item', message: '"Hades" will be removed from your collection.' });
    expect(describe(2)).toEqual({
      title: 'Delete 2 items',
      message: '"Hades" and "Celeste" will be removed from your collection.',
    });
    expect(describe(3).message).toBe('"Hades", "Celeste" and "Balatro" will be removed from your collection.');
    expect(describe(5).message).toBe('"Hades", "Celeste", "Balatro" and 2 more will be removed from your collection.');
  });

  it('marks games only with other games', () => {
    const game = item('Hades', { type: 'game' });
    expect(canMark([game, game])).toBe(true);
    expect(canMark([game, item('Berserk', { type: 'manga' })])).toBe(false);
    expect(canMark([item('Dune'), item('Berserk', { type: 'manga' })])).toBe(true);
    expect(areGames([])).toBe(false);
  });

  it('warns about the groups and about what is not on the screen', () => {
    const seasons = [item('One', { groupId: 'g' }), item('Two', { groupId: 'g' })];
    expect(describeDeletion(seasons, all(seasons)).message).toContain('the items inside the chosen groups');
    expect(describeDeletion([seasons[0]], all(seasons)).message).not.toContain('groups');
    // Without groups on the screen, each one was chosen on its own.
    expect(describeDeletion(seasons, all(seasons), { isSplit: true }).message).not.toContain('groups');
    expect(describeDeletion([item('Lost')], all([item('Lost')]), { hasSeasons: true }).message).toContain('with its whole series');
    expect(describeDeletion(seasons, all([seasons[0]])).message).toContain('1 of them is hidden');
  });
});
