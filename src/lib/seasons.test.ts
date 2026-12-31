import { openMigrated } from '@/lib/__fixtures__/database';
import { makeItem } from '@/lib/__fixtures__/item';
import { exportAllItems, getItemById, insertItem } from '@/lib/db/items';

import {
  animeRows,
  dateSeason,
  describeRow,
  hasSeasons,
  loadSeasons,
  markSeason,
  nearbyRows,
  rateSeason,
  readSeasons,
  seriesRows,
} from './seasons';

jest.mock('expo-crypto', () => ({ randomUUID: () => 'id' }));
const mockStore = new Map<string, string>();
jest.mock('expo-secure-store', () => ({ getItemAsync: async (key: string) => mockStore.get(key) ?? null }));

const fetchMock = jest.fn();
const originalFetch = globalThis.fetch;
beforeEach(() => {
  mockStore.clear();
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});
afterAll(() => {
  globalThis.fetch = originalFetch;
});

const dragon = makeItem({ type: 'series', source: 'tmdb', sourceId: '94997', status: 'in_progress', progressTotal: 26 });
const season = (number: number, episodes: number, year: number, title: string | null = null) => ({ number, title, year, episodes });
const list = { seasons: [season(1, 10, 2022), season(2, 8, 2024), season(3, 8, 2026)], released: 26 };

describe('seasons of a series', () => {
  it('come from the progress of the whole series', () => {
    const rows = seriesRows({ ...dragon, progress: 13, seasonRatings: [{ season: 1, rating: 94 }, { season: 2, rating: 80 }] }, list);
    expect(rows.map(({ title, detail, watched, total, action, score }) => [title, detail, watched, total, action, score])).toEqual([
      ['Season 1', '2022', 10, 10, 'score', 9],
      // Its score stays stored, hidden until the season is finished.
      ['Season 2', '2024', 3, 8, 'mark', null],
      ['Season 3', '2026', 0, 8, 'mark', null],
    ]);
    expect(rows.map(describeRow)).toEqual(['2022 · 10 episodes', '2024 · 3/8 episodes', '2026 · 0/8 episodes']);
  });

  it('are all watched in a completed series without progress', () => {
    expect(seriesRows({ ...dragon, status: 'completed' }, list).map((row) => row.action)).toEqual(['score', 'score', 'score']);
    expect(seriesRows(dragon, list).map((row) => row.watched)).toEqual([0, 0, 0]);
  });

  it('can only be marked until the last episode that is out', () => {
    const onAir = { seasons: [...list.seasons, season(4, 8, 2028)], released: 20 };
    const actions = (progress: number) => seriesRows({ ...dragon, progress }, onAir).map((row) => row.action);
    expect(actions(18)).toEqual(['score', 'score', 'mark', null]);
    expect(actions(20)).toEqual(['score', 'score', null, null]);
    expect(markSeason(dragon, onAir, 3)).toEqual({ progress: 20 });
  });

  it('can be scored in a dropped series if they were started', () => {
    const rows = seriesRows({ ...dragon, status: 'dropped', progress: 13 }, list);
    expect(rows.map((row) => row.action)).toEqual(['score', 'score', 'mark']);
  });

  it('are marked with the ones before them, and the total grows with the catalog', () => {
    expect(markSeason(dragon, list, 2)).toEqual({ progress: 18 });
    expect(markSeason({ ...dragon, progressTotal: 18 }, list, 3)).toEqual({ progress: 26, progressTotal: 26 });
    expect(markSeason({ ...dragon, progressTotal: null }, { ...list, released: null }, 3)).toEqual({ progress: 26 });
  });

  it('have one score each', () => {
    const first = rateSeason(dragon, 2, 8);
    expect(first).toEqual({ seasonRatings: [{ season: 2, rating: 80 }] });
    const rated = { ...dragon, seasonRatings: [{ season: 1, rating: 94 }, { season: 2, rating: 80 }] };
    expect(rateSeason(rated, 1, 7)).toEqual({ seasonRatings: [{ season: 1, rating: 70 }, { season: 2, rating: 80 }] });
    expect(rateSeason(rated, 1, null)).toEqual({ seasonRatings: [{ season: 2, rating: 80 }] });
    expect(rateSeason(rated, 1, 9)).toEqual({});
  });

  it('have the date when each one was finished, which is never filled in by itself', () => {
    const dated = { ...dragon, progress: 18, startedAt: '2022-08-21', ...dateSeason(dragon, 2, '2026') };
    expect(dated.seasonFinishes).toEqual([{ season: 2, finishedAt: '2026' }]);
    const rows = seriesRows(dated, list);
    expect(rows.map((row) => row.finish)).toEqual([
      { finishedAt: null, startedAt: '2022-08-21', releaseYear: 2022 },
      { finishedAt: '2026', startedAt: '2022-08-21', releaseYear: 2024 },
      // Not finished yet.
      null,
    ]);
    expect(rows.map(describeRow)).toEqual(['2022 · 10 episodes', '2024 · 8 episodes · finished 2026', '2026 · 0/8 episodes']);
    expect(markSeason(dated, list, 3)).not.toHaveProperty('seasonFinishes');
    expect(dateSeason(dated, 1, '2023-01-05')).toEqual({
      seasonFinishes: [{ season: 1, finishedAt: '2023-01-05' }, { season: 2, finishedAt: '2026' }],
    });
    expect(dateSeason(dated, 2, null)).toEqual({ seasonFinishes: [] });
  });
});

describe('seasons of an anime', () => {
  const entry = (id: string, overrides = {}) =>
    makeItem({ id, title: id, type: 'anime', format: 'tv', groupId: 'g', progressTotal: 12, ...overrides });
  const members = [
    entry('Film', { format: 'movie', releaseYear: 2025, progressTotal: 1 }),
    entry('First', { releaseYear: 2023, status: 'completed', rating: 90 }),
    entry('Second', { releaseYear: 2024, status: 'in_progress', progress: 5, rating: 70 }),
    entry('Third', { releaseYear: 2027, progressTotal: null }),
  ];

  it('are the items of its group, with their own status and score', () => {
    const rows = animeRows(members, 'Second', '2026-12-30');
    expect(rows.map(({ key, action, score, isCurrent }) => [key, action, score, isCurrent])).toEqual([
      ['First', 'score', 9, false],
      ['Second', 'mark', null, true],
      ['Film', 'mark', null, false],
      // Announced for another year.
      ['Third', null, null, false],
    ]);
    expect(rows.map(describeRow)).toEqual(['2023 · 12 episodes', '2024 · 5/12 episodes', 'Movie · 2025', '2027']);
  });
});

describe('nearbyRows', () => {
  const rows = (count: number, watched: number) =>
    seriesRows({ ...dragon, progress: watched }, { seasons: Array.from({ length: count }, (_, index) => season(index + 1, 1, 2000)), released: null });
  const keys = (count: number, watched: number) => nearbyRows(rows(count, watched)).map((row) => Number(row.key));

  it('shows a short list whole, and a long one around the first season that is not finished', () => {
    expect(keys(6, 0)).toHaveLength(6);
    expect(keys(38, 0)).toEqual([1, 2, 3, 4, 5]);
    expect(keys(38, 10)).toEqual([9, 10, 11, 12, 13]);
    expect(keys(38, 38)).toEqual([34, 35, 36, 37, 38]);
  });

  it('shows the open season of an anime', () => {
    const long = rows(20, 0).map((row) => ({ ...row, isCurrent: row.key === '12' }));
    expect(nearbyRows(long).map((row) => row.key)).toEqual(['10', '11', '12', '13', '14']);
  });
});

describe('loadSeasons', () => {
  const now = new Date('2026-12-30T12:00:00.000Z');
  const answer = (body: unknown) => fetchMock.mockResolvedValue({ status: 200, ok: true, json: async () => body });

  it('asks TMDB once a week with one request, and changes nothing in the item', async () => {
    const db = await openMigrated();
    const item = await insertItem(db, { type: 'series', barcode: null, title: 'Dark', source: 'tmdb', sourceId: '70523' });
    expect(hasSeasons(item)).toBe(true);
    expect(hasSeasons({ ...item, source: 'manual', sourceId: null })).toBe(false);
    const ref = { id: item.id, sourceId: '70523' };
    // Without the key there is no list, and nothing fails.
    expect(await loadSeasons(db, ref, now)).toBeNull();

    mockStore.set('tmdb_key', 'key');
    answer({ seasons: [{ season_number: 1, episode_count: 10, name: 'Season 1', air_date: '2017-12-01' }], last_episode_to_air: { season_number: 1, episode_number: 10 } });
    const saved = await loadSeasons(db, ref, now);
    expect(saved).toMatchObject({ seasons: [season(1, 10, 2017)], released: 10 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(await loadSeasons(db, ref, new Date('2027-01-05T12:00:00.000Z'))).toEqual(saved);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(await getItemById(db, item.id)).toEqual(item);
    expect(JSON.stringify(await exportAllItems(db))).not.toContain('released');

    fetchMock.mockRejectedValue(new TypeError('offline'));
    expect(await loadSeasons(db, ref, new Date('2027-02-01T12:00:00.000Z'))).toEqual(saved);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('ignores a damaged list', () => {
    expect([null, '{', '{"seasons":3}'].map(readSeasons)).toEqual([null, null, null]);
  });
});
