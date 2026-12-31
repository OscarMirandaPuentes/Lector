import { makeItem } from '@/lib/__fixtures__/item';

import {
  actionLabel,
  asksHowItEnds,
  describeCurrent,
  describeRefresh,
  pickUpNext,
  quickActionOf,
  sortCurrent,
  suggestStarts,
  UP_NEXT_LIMIT,
} from './home';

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

  it('asks if a series has ended, because another season can come', () => {
    expect(asksHowItEnds(makeItem({ type: 'series' }))).toBe(true);
    expect(asksHowItEnds(makeItem({ type: 'anime' }))).toBe(false);
  });

  it('leaves the hours of a Steam game to Steam, whatever its source is', () => {
    expect(quickActionOf(makeItem({ type: 'game', source: 'steam', sourceId: '620' }))).toBeNull();
    expect(quickActionOf(makeItem({ type: 'game', source: 'igdb', sourceId: '72', steamAppId: '620' }))).toBeNull();
  });
});

describe('describeCurrent', () => {
  it('gives the bar and the numbers when the total is known', () => {
    const anime = makeItem({ type: 'anime', status: 'in_progress', progress: 6, progressTotal: 12 });
    expect(describeCurrent(anime)).toEqual({
      action: 'step', ratio: 0.5, amount: '6/12', inWords: '6/12 episodes', canType: true,
    });
  });

  it('gives only words when there is no total', () => {
    const game = makeItem({ type: 'game', status: 'in_progress', source: 'steam', sourceId: '620', progress: 90 });
    expect(describeCurrent(game)).toEqual({ action: null, ratio: null, amount: '1.5 h', inWords: '1.5 h', canType: false });
    expect(describeCurrent(makeItem({ type: 'movie', status: 'in_progress' }))).toMatchObject({
      action: 'complete', amount: 'Movie', canType: false,
    });
  });

  it('names the quick change', () => {
    expect(actionLabel(makeItem({ type: 'anime' }), 'step')).toBe('+1 episode');
    expect(actionLabel(makeItem({ type: 'game' }), 'step')).toBe('+1 hour');
    expect(actionLabel(makeItem({ type: 'book' }), 'type')).toBe('Update page');
    expect(actionLabel(makeItem({ type: 'movie' }), 'complete')).toBe('Complete');
  });
});

describe('pickUpNext', () => {
  it('leaves out what is already suggested and has a limit', () => {
    const planned = Array.from({ length: UP_NEXT_LIMIT + 2 }, (_, index) => makeItem({ id: String(index) }));
    const next = pickUpNext(planned, [planned[0]]);
    expect(next).toHaveLength(UP_NEXT_LIMIT);
    expect(next[0].id).toBe('1');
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
  const refresh = { at: '2026-12-29T08:00:00.000Z', recentAppIds: ['3', '1', '2', '4', '5', '6', '9'] };
  const game = (sourceId: string, status: 'planned' | 'in_progress' | 'completed' | 'paused' | 'skipped' | null) =>
    makeItem({ id: sourceId, type: 'game', source: 'steam', sourceId, status });
  const games = [game('1', null), game('2', 'in_progress'), game('3', 'paused'), game('4', 'completed'), game('5', 'planned'), game('6', 'skipped')];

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
