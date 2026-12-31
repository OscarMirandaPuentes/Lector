import { openMigrated } from '@/lib/__fixtures__/database';

import { addFromCatalog, completeEntry, findKnown, refreshStaleItems, searchCatalog } from './catalog';
import { getItemById, insertItem, softDeleteItem } from './db/items';
import { NO_COPIES } from './platforms';
import { todayDate } from './tracking';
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

const NO_CHOICES = { status: null, ...NO_COPIES };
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

describe('adding a result', () => {
  it('completes the entry once, or keeps the data of the search if that fails', async () => {
    mockStore.set('tmdb_key', 'key');
    answer(200, { id: 348, title: 'Alien', credits: { crew: [{ job: 'Director', name: 'Ridley Scott' }] } });
    expect(await completeEntry(alien)).toMatchObject({ title: 'Alien', creators: ['Ridley Scott'] });
    answer(500);
    expect(await completeEntry(alien)).toEqual(alien);
    const game: NewItemInput = { type: 'game', barcode: null, title: 'Portal', source: 'igdb', sourceId: '71' };
    expect(await completeEntry(game)).toEqual(game);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('saves the choices of the user, and does not save the same entry twice', async () => {
    const db = await openMigrated();
    const series: NewItemInput = { type: 'series', barcode: null, title: 'Dark', source: 'tmdb', sourceId: '70523', progressTotal: 26 };
    const saved = await addFromCatalog(db, series, { ...NO_CHOICES, status: 'in_progress' });
    expect(saved).toMatchObject({ kind: 'saved', item: { status: 'in_progress', startedAt: todayDate(), owned: false } });
    expect(await addFromCatalog(db, series, NO_CHOICES)).toEqual({ kind: 'duplicate', item: saved.item });

    const game: NewItemInput = { type: 'game', barcode: null, title: 'Hades', source: 'igdb', sourceId: '1', platforms: ['steam'] };
    expect(await addFromCatalog(db, game, { ...NO_CHOICES, platforms: ['nintendo'] })).toMatchObject({
      item: { status: null, startedAt: null, platforms: ['nintendo'], owned: true },
    });
    // A subscription is not a purchase.
    const halo: NewItemInput = { ...game, title: 'Halo Infinite', sourceId: '2' };
    expect(await addFromCatalog(db, halo, { ...NO_CHOICES, platforms: ['game_pass'] })).toMatchObject({ item: { owned: false } });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('keeps the year that the user remembers, only for something completed', async () => {
    const db = await openMigrated();
    const choices = { ...NO_CHOICES, finishedAt: '1999' };
    expect(await addFromCatalog(db, alien, { ...choices, status: 'completed' })).toMatchObject({ item: { finishedAt: '1999', startedAt: null } });
    const other = { ...alien, title: 'Aliens', sourceId: '679' };
    expect(await addFromCatalog(db, other, { ...choices, status: 'planned' })).toMatchObject({ item: { finishedAt: null } });
  });

  it('owns what has a physical copy, and never guesses one', async () => {
    const db = await openMigrated();
    expect(await addFromCatalog(db, alien, { ...NO_CHOICES, physical: ['bluray'] })).toMatchObject({ item: { physical: ['bluray'], owned: true } });
    const other = { ...alien, title: 'Aliens', sourceId: '679' };
    expect(await addFromCatalog(db, other, NO_CHOICES)).toMatchObject({ item: { physical: [], owned: false } });
  });

  it('warns about a title that came from another source', async () => {
    const db = await openMigrated();
    const steam = await insertItem(db, { type: 'game', barcode: null, title: 'DARK SOULS\u2122 III', source: 'steam', sourceId: '374320' });
    const entry: NewItemInput = { type: 'game', barcode: null, title: 'Dark Souls III', source: 'igdb', sourceId: '11133' };
    expect(await findKnown(db, entry)).toEqual({ kind: 'similar', item: steam });
    const { item } = await addFromCatalog(db, entry, NO_CHOICES);
    expect(await findKnown(db, entry)).toEqual({ kind: 'same', item });

    await softDeleteItem(db, item.id);
    await softDeleteItem(db, steam.id);
    expect(await findKnown(db, entry)).toBeNull();
  });

  it('knows a book by its ISBN, and not by its subtitle', async () => {
    const db = await openMigrated();
    const book: NewItemInput = { type: 'book', barcode: '9780441013593', title: 'Dune', subtitle: 'A novel', source: 'google_books', sourceId: 'a' };
    const item = await insertItem(db, book);
    expect(await findKnown(db, { ...book, source: 'open_library', sourceId: 'b' })).toEqual({ kind: 'same', item });
    expect(await findKnown(db, { ...book, barcode: null, title: 'Emma', sourceId: 'c' })).toBeNull();
    expect(await findKnown(db, { ...book, barcode: null, subtitle: null, sourceId: 'd' })).toEqual({ kind: 'similar', item });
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
