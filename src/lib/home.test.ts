import { makeItem } from '@/lib/__fixtures__/item';

import { describeRefresh, quickActionOf, sortCurrent, suggestStarts } from './home';

describe('quickActionOf', () => {
  it('adds one unit, except for the pages of a book', () => {
    expect(quickActionOf(makeItem({ type: 'anime', progress: 3, progressTotal: 12 }))).toBe('step');
    expect(quickActionOf(makeItem({ type: 'manga', progress: 40 }))).toBe('step');
    expect(quickActionOf(makeItem({ type: 'game', platforms: ['playstation'], progress: 90 }))).toBe('step');
    expect(quickActionOf(makeItem({ type: 'book', progress: 10, pageCount: 320 }))).toBe('type');
  });

  it('completes what has nothing left', () => {
    expect(quickActionOf(makeItem({ type: 'series', progress: 8, progressTotal: 8 }))).toBe('complete');
    expect(quickActionOf(makeItem({ type: 'book', progress: 320, pageCount: 320 }))).toBe('complete');
    expect(quickActionOf(makeItem({ type: 'movie' }))).toBe('complete');
    expect(quickActionOf(makeItem({ type: 'anime', format: 'movie', progressTotal: 1 }))).toBe('complete');
  });

  it('leaves the hours of a Steam game to Steam, whatever its source is', () => {
    expect(quickActionOf(makeItem({ type: 'game', source: 'steam', sourceId: '620' }))).toBeNull();
    expect(quickActionOf(makeItem({ type: 'game', source: 'igdb', sourceId: '72', steamAppId: '620' }))).toBeNull();
  });
});

describe('sortCurrent', () => {
  it('puts the last change first without touching the list it receives', () => {
    const items = [
      makeItem({ id: 'old', updatedAt: '2026-12-01T10:00:00.000Z' }),
      makeItem({ id: 'new', updatedAt: '2026-12-29T10:00:00.000Z' }),
    ];
    expect(sortCurrent(items).map((item) => item.id)).toEqual(['new', 'old']);
    expect(items[0].id).toBe('old');
  });
});

describe('suggestStarts', () => {
  const now = new Date('2026-12-29T12:00:00.000Z');
  const refresh = { at: '2026-12-29T08:00:00.000Z', recentAppIds: ['3', '1', '2', '4', '5', '9'] };
  const game = (sourceId: string, status: 'planned' | 'in_progress' | 'completed' | 'paused' | null) =>
    makeItem({ id: sourceId, type: 'game', source: 'steam', sourceId, status });
  const games = [game('1', null), game('2', 'in_progress'), game('3', 'paused'), game('4', 'completed'), game('5', 'planned')];

  it('offers what could be in progress, in the order it was played', () => {
    expect(suggestStarts(games, refresh, now).map((item) => item.id)).toEqual(['3', '1', '5']);
  });

  it('forgets an old update', () => {
    expect(suggestStarts(games, { ...refresh, at: '2026-12-01T08:00:00.000Z' }, now)).toEqual([]);
    expect(suggestStarts(games, null, now)).toEqual([]);
  });
});

describe('describeRefresh', () => {
  it('gives the time of today and the date of another day, in local time', () => {
    const at = (date: Date) => ({ at: date.toISOString(), recentAppIds: [] });
    const now = new Date(2026, 11, 29, 21, 0);
    expect(describeRefresh(at(new Date(2026, 11, 29, 9, 5)), now)).toBe('Updated today at 09:05');
    expect(describeRefresh(at(new Date(2026, 11, 28, 23, 50)), now)).toBe('Updated on 28 Dec 2026');
    expect(describeRefresh(null, now)).toBe('Not updated yet');
  });
});
