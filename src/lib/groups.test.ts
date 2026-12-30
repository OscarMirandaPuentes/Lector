import { makeItem } from '@/lib/__fixtures__/item';

import {
  buildEntries,
  clearOrder,
  coverUpdates,
  isSeparated,
  moveMember,
  separatePatch,
  sortMembers,
  summarizeGroup,
  toGroup,
  unusedGroupCovers,
} from './groups';

const season = (id: string, overrides = {}) =>
  makeItem({ id, type: 'anime', format: 'tv', title: id, groupId: 'anilist:1', groupTitle: 'Ranma', ...overrides });
const first = season('Ranma', { releaseYear: 2024, progress: 12, progressTotal: 12, status: 'completed', rating: 90 });
const second = season('Ranma 2', { releaseYear: 2025, progressTotal: 12, status: 'planned' });

describe('buildEntries', () => {
  it('shows a group once, in the place of its first item, from oldest to newest', () => {
    const game = makeItem({ id: 'game', type: 'game' });
    const entries = buildEntries([second, game, first]);
    expect(entries.map((entry) => entry.key)).toEqual(['anilist:1', 'game']);
    expect(entries[0]).toMatchObject({ kind: 'group', group: { title: 'Ranma', items: [first, second] } });
  });

  it('shows a single visible member, and a separated one, as normal items', () => {
    expect(buildEntries([second])).toEqual([{ kind: 'item', key: 'Ranma 2', item: second }]);
    const separated = { ...second, ...separatePatch(second) };
    expect(isSeparated(separated)).toBe(true);
    expect(isSeparated(first)).toBe(false);
    expect(buildEntries([first, separated]).map((entry) => entry.kind)).toEqual(['item', 'item']);
  });
});

const titled = (title: string, overrides = {}) => makeItem({ id: title, title, groupId: 'g', ...overrides });
const titlesOf = (items: ReturnType<typeof titled>[]) => items.map((item) => item.title);
const apply = (items: ReturnType<typeof titled>[], updates: ReturnType<typeof moveMember>) =>
  items.map((item) => ({ ...item, ...updates.find((update) => update.item.id === item.id)?.patch }));

describe('sortMembers', () => {
  it('follows the number in the title, even if the years say something else', () => {
    // A reprint has a later year, and some volumes have none.
    const volumes = [titled('Dimension W, Vol. 10'), titled('DIMENSION W 01', { releaseYear: 2020 }), titled('Dimension W 2', { releaseYear: 2016 })];
    expect(titlesOf(sortMembers(volumes))).toEqual(['DIMENSION W 01', 'Dimension W 2', 'Dimension W, Vol. 10']);
  });

  it('goes from the oldest to the newest when the numbers do not order the titles', () => {
    const films = [titled('Alien: Covenant', { releaseYear: 2017 }), titled('Alien 3', { releaseYear: 1992 }), titled('Alien', { releaseYear: 1979 }), titled('Aliens')];
    expect(titlesOf(sortMembers(films))).toEqual(['Alien', 'Alien 3', 'Alien: Covenant', 'Aliens']);
  });

  it('keeps the order of the user, and what joined later goes last', () => {
    const items = [titled('Rocky', { groupOrder: 2 }), titled('Rocky II', { groupOrder: 1 }), titled('Rocky V'), titled('Rocky IV')];
    expect(titlesOf(sortMembers(items))).toEqual(['Rocky II', 'Rocky', 'Rocky IV', 'Rocky V']);
  });
});

describe('moveMember', () => {
  const four = ['a', 'b', 'c', 'd'].map((title) => titled(title));

  it('moves an item in both directions, and only changes the places that are different', () => {
    const first = apply(four, moveMember(four, 3, 1));
    expect(titlesOf(sortMembers(first))).toEqual(['a', 'd', 'b', 'c']);
    const updates = moveMember(sortMembers(first), 0, 1);
    expect(updates.map(({ item }) => item.title)).toEqual(['d', 'a']);
    expect(titlesOf(sortMembers(apply(first, updates)))).toEqual(['d', 'a', 'b', 'c']);
  });

  it('goes back to the automatic order', () => {
    const moved = apply(four, moveMember(four, 3, 0));
    expect(titlesOf(sortMembers(apply(moved, clearOrder(moved))))).toEqual(['a', 'b', 'c', 'd']);
    expect(clearOrder(four)).toEqual([]);
  });
});

describe('cover of a group', () => {
  const pair = [titled('a', { coverUrl: 'a.jpg' }), titled('b', { coverUrl: 'b.jpg' })];

  it('is the one that the user chose, or the first one', () => {
    expect(summarizeGroup(toGroup('g', pair)).coverUrl).toBe('a.jpg');
    const chosen = apply(pair, coverUpdates(pair, 'b.jpg'));
    expect(summarizeGroup(toGroup('g', chosen)).coverUrl).toBe('b.jpg');
    // An item that joins later does not have it yet.
    expect(summarizeGroup(toGroup('g', [titled('0'), ...chosen])).coverUrl).toBe('b.jpg');
  });

  it('is only unused when no item keeps it', () => {
    const chosen = apply(pair, coverUpdates(pair, 'file:///group.jpg'));
    expect(unusedGroupCovers(chosen, [{ item: chosen[0], patch: separatePatch(chosen[0]) }])).toEqual([]);
    expect(unusedGroupCovers(chosen, coverUpdates(chosen, null))).toEqual(['file:///group.jpg']);
  });
});

describe('summarizeGroup', () => {
  const summary = (...items: Parameters<typeof toGroup>[1]) => summarizeGroup(toGroup('anilist:1', items));

  it('adds up the seasons', () => {
    expect(summary(first, second)).toEqual({
      coverUrl: null,
      count: '2 seasons',
      years: '2024-2025',
      status: 'in_progress',
      progress: 12,
      progressTotal: 24,
      score: 9,
    });
  });

  it('does not invent a total, a status or a score', () => {
    const film = season('Film', { format: 'movie', progressTotal: null, status: null, rating: 50 });
    expect(summary(first, film)).toMatchObject({ count: '2 entries', status: 'mixed', progress: 12, progressTotal: null, score: 9 });
    // All of them in the backlog is an answer.
    expect(summary(film, film).status).toBeNull();
    expect(summary(second, season('x', { status: 'planned' }))).toMatchObject({ status: 'planned', progress: null, score: null });
  });
});
