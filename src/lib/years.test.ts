import { makeItem } from '@/lib/__fixtures__/item';

import { itemsForYear, yearChoices } from './years';

const movie = (title: string, overrides = {}) =>
  makeItem({ id: title, type: 'movie', title, status: 'completed', ...overrides });
const titles = (items: { title: string }[]) => items.map((item) => item.title);

it('gives the years since the release, latest first', () => {
  expect(yearChoices('2026-12-30', 2023)).toEqual(['2026', '2025', '2024', '2023']);
  expect(yearChoices('2026-12-30')).toHaveLength(81);
  // Not released yet, according to the catalog.
  expect(yearChoices('2026-12-30', 2030)).toEqual(['2026']);
});

describe('itemsForYear', () => {
  const items = [
    movie('No year'),
    movie('Alien', { releaseYear: 1979 }),
    movie('Interstellar', { releaseYear: 2014 }),
    movie('Dune', { releaseYear: 2021 }),
    movie('Restarted', { releaseYear: 2000, startedAt: '2015-01-01' }),
    movie('Exact', { finishedAt: '2014-05-01' }),
    movie('Only the year', { finishedAt: '2014' }),
    movie('Other year', { finishedAt: '2013-12-31' }),
    movie('Planned', { status: 'planned' }),
    movie('Game', { type: 'game', releaseYear: 2010 }),
    movie('Manga', { type: 'manga', groupId: 'g', releaseYear: 2011 }),
    movie('Volume', { type: 'book', groupId: 'g', volume: 1 }),
  ];

  it('offers what could be from that year, the closest release first', () => {
    const { inYear, candidates, undated } = itemsForYear(items, 2014);
    expect(titles(inYear)).toEqual(['Only the year', 'Exact']);
    expect(titles(candidates)).toEqual(['Interstellar', 'Manga', 'Game', 'Alien', 'No year']);
    expect(undated).toBe(7);
  });

  it('can be limited to one category', () => {
    const { inYear, candidates, undated } = itemsForYear(items, 2014, 'game');
    expect([titles(inYear), titles(candidates), undated]).toEqual([[], ['Game'], 1]);
  });
});
