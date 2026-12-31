import { makeItem } from '@/lib/__fixtures__/item';

import { buildStats, YEARS_SHOWN } from './stats';

const TODAY = '2026-12-29';

it('counts what was completed and consumed in each category', () => {
  const stats = buildStats(
    [
      makeItem({ type: 'game', status: 'completed', progress: 90 }),
      makeItem({ type: 'game', status: null, progress: 60000 }),
      // Completed without progress: the whole series was watched.
      makeItem({ type: 'anime', status: 'completed', progressTotal: 12 }),
      makeItem({ type: 'anime', status: 'planned', progressTotal: 24 }),
      makeItem({ type: 'manga', status: 'in_progress', progress: 1 }),
      makeItem({ type: 'movie', status: 'completed' }),
    ],
    TODAY,
  );
  expect(stats).toMatchObject({ total: 6, completed: 3 });
  expect(stats.byType).toEqual([
    { type: 'game', total: 2, completed: 1, amount: '1,002 hours' },
    { type: 'anime', total: 2, completed: 1, amount: '12 episodes' },
    { type: 'manga', total: 1, completed: 0, amount: '1 chapter' },
    { type: 'movie', total: 1, completed: 1, amount: null },
  ]);
});

it('counts the volumes only as part of their manga', () => {
  const volume = (number: number) => makeItem({ groupId: 'g', volume: number, status: 'completed', pageCount: 200, rating: 50, finishedAt: '2020' });
  const manga = makeItem({ type: 'manga', groupId: 'g', status: 'completed', progressTotal: 116, rating: 90, finishedAt: '2016' });
  const stats = buildStats([manga, volume(1), volume(2)], TODAY);
  expect(stats).toMatchObject({ total: 1, completed: 1, scored: 1, average: 9, undated: 0 });
  expect(stats.byType).toEqual([{ type: 'manga', total: 1, completed: 1, amount: '116 chapters, 2 volumes' }]);
  expect(stats.years.filter(({ count }) => count > 0)).toEqual([]);
  expect(stats.older).toBe(1);
});

it('gives every year until today, and says what is left out', () => {
  const finished = (finishedAt: string | null, status: 'completed' | 'dropped' = 'completed') =>
    makeItem({ status, finishedAt });
  const stats = buildStats(
    [finished('2024-05-01'), finished('2024-12-31'), finished('2023-01-01'), finished(null), finished('2025-01-01', 'dropped')],
    TODAY,
  );
  expect(stats.years).toEqual([
    { year: 2023, count: 1 },
    { year: 2024, count: 2 },
    { year: 2025, count: 0 },
    { year: 2026, count: 0 },
  ]);
  expect(stats).toMatchObject({ undated: 1, older: 0 });

  const long = buildStats([finished('2001-05-01'), finished('2026-05-01')], TODAY);
  expect(long.years).toHaveLength(YEARS_SHOWN);
  expect(long.years[0]).toEqual({ year: 2026 - YEARS_SHOWN + 1, count: 0 });
  expect(long.older).toBe(1);
});

it('uses only the scores that the app shows', () => {
  const stats = buildStats(
    [
      makeItem({ status: 'completed', rating: 90 }),
      makeItem({ status: 'dropped', rating: 34 }),
      makeItem({ status: 'completed' }),
      // Hidden until it is completed again.
      makeItem({ status: 'in_progress', rating: 100 }),
    ],
    TODAY,
  );
  const series = makeItem({ type: 'series', status: 'up_to_date', seasonRatings: [{ season: 1, rating: 90 }, { season: 2, rating: 70 }] });
  expect(buildStats([series], TODAY)).toMatchObject({ completed: 0, scored: 1, average: 8 });
  expect(stats).toMatchObject({ scored: 2, average: 6.2 });
  expect(stats.scores.map(({ score }) => score)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  expect(stats.scores.filter(({ count }) => count > 0)).toEqual([{ score: 3, count: 1 }, { score: 9, count: 1 }]);
});

it('has nothing to show for an empty collection', () => {
  expect(buildStats([], TODAY)).toMatchObject({ total: 0, byType: [], years: [], undated: 0, average: null });
});
