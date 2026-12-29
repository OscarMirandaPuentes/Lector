import { makeItem } from '@/lib/__fixtures__/item';

import { buildEntries, isSeparated, separatePatch, summarizeGroup, toGroup } from './groups';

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
