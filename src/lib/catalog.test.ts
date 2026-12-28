import { openMigrated } from '@/lib/__fixtures__/database';

import { addFromCatalog, refreshStaleItems, searchCatalog } from './catalog';
import { getItemById, insertItem, softDeleteItem } from './db/items';
import type { NewItemInput } from './types';

jest.mock('expo-crypto', () => {
  let next = 0;
  return { randomUUID: () => `id-${++next}` };
});

const mockStore = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => mockStore.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void mockStore.set(key, value),
  deleteItemAsync: async (key: string) => void mockStore.delete(key),
}));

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

function answer(status: number, body: unknown = {}) {
  fetchMock.mockResolvedValueOnce({ status, ok: status < 400, json: async () => body });
}

const alien: NewItemInput = { type: 'movie', barcode: null, title: 'Alien', source: 'tmdb', sourceId: '348' };

describe('searchCatalog', () => {
  it('asks for the key before calling the API', async () => {
    expect(await searchCatalog('movie', 'alien')).toEqual({ ok: false, reason: 'missing_key' });
    expect(await searchCatalog('game', 'portal')).toEqual({ ok: false, reason: 'missing_key' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('tells apart a rejected key, too many requests and no connection', async () => {
    mockStore.set('tmdb_key', 'key');
    answer(401);
    expect(await searchCatalog('movie', 'alien')).toEqual({ ok: false, reason: 'credentials' });
    answer(429);
    expect(await searchCatalog('anime', 'naruto')).toEqual({ ok: false, reason: 'busy' });
    fetchMock.mockRejectedValueOnce(new TypeError('offline'));
    expect(await searchCatalog('anime', 'naruto')).toEqual({ ok: false, reason: 'network' });
  });

  it('reuses the IGDB token and renews it once if it is rejected', async () => {
    mockStore.set('igdb_client_id', 'id');
    mockStore.set('igdb_client_secret', 'secret');
    answer(200, { access_token: 'one', expires_in: 5000000 });
    answer(200, [{ id: 72, name: 'Portal 2' }]);
    expect(await searchCatalog('game', 'portal')).toMatchObject({ ok: true, entries: [{ title: 'Portal 2' }] });

    answer(200, []);
    await searchCatalog('game', 'portal');
    expect(fetchMock).toHaveBeenCalledTimes(3);

    answer(401);
    answer(200, { access_token: 'two', expires_in: 5000000 });
    answer(200, []);
    expect(await searchCatalog('game', 'portal')).toEqual({ ok: true, entries: [] });
    expect(fetchMock).toHaveBeenCalledTimes(6);
    expect(fetchMock.mock.calls[5][1].headers.Authorization).toBe('Bearer two');
  });

  it('reports wrong Twitch keys as rejected', async () => {
    mockStore.set('igdb_client_id', 'id');
    mockStore.set('igdb_client_secret', 'bad');
    answer(400);
    expect(await searchCatalog('game', 'portal')).toEqual({ ok: false, reason: 'credentials' });
  });
});

describe('addFromCatalog', () => {
  it('saves with the details, and detects the same entry later', async () => {
    const db = await openMigrated();
    mockStore.set('tmdb_key', 'key');
    answer(200, { id: 348, title: 'Alien', credits: { crew: [{ job: 'Director', name: 'Ridley Scott' }] } });
    const saved = await addFromCatalog(db, alien);
    expect(saved).toMatchObject({ kind: 'saved', item: { creators: ['Ridley Scott'], owned: false, status: null } });
    expect(await addFromCatalog(db, alien)).toMatchObject({ kind: 'duplicate', item: { id: saved.item.id } });
  });

  it('saves the search data if the details fail', async () => {
    const db = await openMigrated();
    mockStore.set('tmdb_key', 'key');
    answer(500);
    expect(await addFromCatalog(db, alien)).toMatchObject({ kind: 'saved', item: { title: 'Alien' } });
  });

  it('asks before adding a title that came from another source', async () => {
    const db = await openMigrated();
    const steam = await insertItem(db, { type: 'game', barcode: null, title: 'DARK SOULS\u2122 III', source: 'steam', sourceId: '374320' });
    const entry: NewItemInput = { type: 'game', barcode: null, title: 'Dark Souls III', source: 'igdb', sourceId: '11133' };
    expect(await addFromCatalog(db, entry)).toEqual({ kind: 'similar', item: steam, entry });
    expect(await addFromCatalog(db, entry, true)).toMatchObject({ kind: 'saved', item: { owned: true } });

    const other = await openMigrated();
    const deleted = await insertItem(other, { type: 'game', barcode: null, title: 'Dark Souls III', source: 'manual' });
    await softDeleteItem(other, deleted.id);
    expect(await addFromCatalog(other, entry)).toMatchObject({ kind: 'saved' });
  });
});

describe('refreshStaleItems', () => {
  it('refreshes old TMDB data once and keeps what the user wrote', async () => {
    const db = await openMigrated();
    mockStore.set('tmdb_key', 'key');
    const item = await insertItem(db, { ...alien, description: 'old', coverUrl: 'file:///mine.jpg', rating: 95 });
    await refreshStaleItems(db);
    expect(fetchMock).not.toHaveBeenCalled();

    await db.runAsync("UPDATE items SET fetched_at = '2020-01-01T00:00:00.000Z'");
    answer(200, { id: 348, title: 'Alien', overview: 'new', poster_path: '/b.jpg' });
    await refreshStaleItems(db);
    await refreshStaleItems(db);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(await getItemById(db, item.id)).toMatchObject({ description: 'new', coverUrl: 'file:///mine.jpg', rating: 95 });
  });
});
