import { openMigrated } from '@/lib/__fixtures__/database';
import { makeItem } from '@/lib/__fixtures__/item';
import { exportAllItems, getEpisodesText, getItemById, insertItem } from '@/lib/db/items';

import {
  hasEpisodes,
  listEpisodes,
  loadEpisodes,
  needsEpisodes,
  readEpisodes,
  toggleEpisode,
  watchedOf,
  type SavedEpisodes,
} from './episodes';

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

const NOW = new Date('2026-12-30T12:00:00.000Z');
const anime = makeItem({ type: 'anime', source: 'anilist', sourceId: '1', format: 'tv', progressTotal: 3 });
const saved = (titles: (string | null)[], savedAt = NOW.toISOString()): SavedEpisodes => ({
  savedAt,
  list: titles.map((title, index) => ({ season: null, number: index + 1, title })),
});

describe('watched episodes', () => {
  it('are the first ones, up to the progress', () => {
    expect(watchedOf({ ...anime, progress: 2 }, 3)).toBe(2);
    expect(watchedOf({ ...anime, status: 'completed' }, 3)).toBe(3);
    expect(watchedOf(anime, 3)).toBe(0);
    expect(watchedOf({ ...anime, progress: 9 }, 3)).toBe(3);
  });

  it('change with one tap', () => {
    expect(toggleEpisode(anime, 2, 3)).toEqual({ progress: 2 });
    expect(toggleEpisode({ ...anime, progress: 3 }, 2, 3)).toEqual({ progress: 1 });
    expect(toggleEpisode({ ...anime, status: 'completed' }, 3, 3)).toEqual({ progress: 2 });
    // The catalog has a new season since the item was added.
    expect(toggleEpisode({ ...anime, progress: 3 }, 4, 6)).toEqual({ progress: 4, progressTotal: 6 });
    expect(toggleEpisode({ ...anime, progressTotal: null }, 4, 6)).toEqual({ progress: 4 });
  });
});

describe('list of episodes', () => {
  it('has the numbers when there are no titles, and the ones that the catalog lacks', () => {
    expect(listEpisodes(anime, null).map((episode) => episode.number)).toEqual([1, 2, 3]);
    expect(listEpisodes({ ...anime, progressTotal: null, progress: 4 }, saved(['a', 'b'])).map((episode) => episode.title)).toEqual(['a', 'b', null, null]);
    expect(listEpisodes({ ...anime, progressTotal: null }, null)).toEqual([]);
  });

  it('is only for what is watched in parts', () => {
    expect(hasEpisodes(anime)).toBe(true);
    expect(hasEpisodes({ ...anime, format: 'movie' })).toBe(false);
    expect(hasEpisodes({ ...anime, progressTotal: 1 })).toBe(false);
    expect(hasEpisodes(makeItem({ type: 'manga' }))).toBe(false);
  });

  it('is asked again only when it is old and could have changed', () => {
    const old = '2026-12-28T12:00:00.000Z';
    expect(needsEpisodes(anime, null, NOW)).toBe(true);
    expect(needsEpisodes(anime, saved(['a', 'b', 'c'], old), NOW)).toBe(false);
    expect(needsEpisodes(anime, saved(['a', 'b', null], old), NOW)).toBe(true);
    expect(needsEpisodes(anime, saved(['a', 'b', null]), NOW)).toBe(false);
    const series = { ...anime, type: 'series', source: 'tmdb' } as const;
    expect(needsEpisodes(series, saved(['a', 'b', 'c'], old), NOW)).toBe(false);
    expect(needsEpisodes(series, saved(['a', 'b', 'c'], '2026-12-01T12:00:00.000Z'), NOW)).toBe(true);
    expect(needsEpisodes({ ...anime, source: 'manual' }, null, NOW)).toBe(false);
  });

  it('ignores a damaged list', () => {
    expect(readEpisodes(null)).toBeNull();
    expect(readEpisodes('{')).toBeNull();
    expect(readEpisodes('{"list":3}')).toBeNull();
  });
});

describe('loadEpisodes', () => {
  const answers = (responses: Record<string, unknown>) =>
    fetchMock.mockImplementation(async (url: string) => {
      const match = Object.entries(responses).find(([part]) => url.includes(part));
      return match ? { status: 200, ok: true, json: async () => match[1] } : { status: 500, ok: false };
    });

  it('saves the titles of an anime once, without changing the item or its export', async () => {
    const db = await openMigrated();
    const item = await insertItem(db, { type: 'anime', barcode: null, title: 'A', source: 'anilist', sourceId: '1', progressTotal: 3 });
    answers({
      '/mappings': { included: [{ id: '12', type: 'anime' }] },
      '/anime/12/episodes': {
        data: [{ attributes: { number: 1, canonicalTitle: 'One' } }, { attributes: { number: 2, canonicalTitle: 'Two' } }, { attributes: { number: 3, canonicalTitle: 'Three' } }, { attributes: { number: 4, canonicalTitle: 'Extra' } }],
        meta: { count: 4 },
      },
    });
    const { saved: list, failure } = await loadEpisodes(db, item, NOW);
    expect(failure).toBeNull();
    expect(list?.list.map((episode) => episode.title)).toEqual(['One', 'Two', 'Three']);
    expect(await getItemById(db, item.id)).toEqual(item);
    expect(JSON.stringify(await exportAllItems(db))).not.toContain('Three');

    fetchMock.mockClear();
    expect((await loadEpisodes(db, item, new Date('2027-12-30T12:00:00.000Z'))).saved).toEqual(list);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('keeps the saved list when the catalog fails, and says why', async () => {
    const db = await openMigrated();
    const item = await insertItem(db, { type: 'series', barcode: null, title: 'Dark', source: 'tmdb', sourceId: '70523', progressTotal: 2 });
    expect(await loadEpisodes(db, item, NOW)).toEqual({ saved: null, failure: 'missing_key' });

    mockStore.set('tmdb_key', 'key');
    answers({
      '/tv/70523/season/1': { episodes: [{ episode_number: 1, name: 'Secrets' }] },
      '/tv/70523/season/2': { episodes: [{ episode_number: 1, name: 'Episode 1' }] },
      '/tv/70523?': { seasons: [{ season_number: 0, episode_count: 3 }, { season_number: 1, episode_count: 1 }, { season_number: 2, episode_count: 1 }] },
    });
    const { saved: list } = await loadEpisodes(db, item, NOW);
    expect(list?.list).toEqual([
      { season: 1, number: 1, title: 'Secrets' },
      { season: 2, number: 1, title: null },
    ]);

    fetchMock.mockRejectedValue(new TypeError('offline'));
    const later = new Date('2027-01-30T12:00:00.000Z');
    expect(await loadEpisodes(db, item, later)).toEqual({ saved: list, failure: 'network' });
    expect(readEpisodes(await getEpisodesText(db, item.id))).toEqual(list);
  });
});
