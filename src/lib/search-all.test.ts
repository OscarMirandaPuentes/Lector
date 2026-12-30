import { openMigrated } from '@/lib/__fixtures__/database';
import { makeItem } from '@/lib/__fixtures__/item';

import { insertItem, listSavedRefs, softDeleteItem } from './db/items';
import {
  buildRows,
  indexSaved,
  isKnownIsbn,
  NO_RESULTS,
  savedIdOf,
  searchCatalogs,
  searchCollection,
  SHOWN_PER_SECTION,
  type ResultRow,
} from './search-all';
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
// The key of .env does not change these tests.
jest.mock('@/lib/config', () => ({ GOOGLE_BOOKS_API_KEY: undefined }));

// One saved answer for each server. A number is an error status.
const ANSWERS = {
  'openlibrary.org/search': { docs: [{ key: '/works/OL1W', title: 'Frieren' }] },
  'openlibrary.org/api/books': { 'ISBN:9780441013593': { key: '/books/OL2M', title: 'Dune' } },
  'graphql.anilist.co': { data: { anime: { media: [{ id: 1, title: { romaji: 'Sousou no Frieren' } }] }, manga: { media: [{ id: 2, title: { romaji: 'Sousou no Frieren' } }] } } },
  'api.themoviedb.org': {
    results: [
      { id: 5, media_type: 'tv', name: 'Frieren', original_language: 'ja', genre_ids: [16] },
      { id: 5, media_type: 'movie', title: 'Frieren the movie', original_language: 'en', genre_ids: [] },
    ],
  },
  'id.twitch.tv': { access_token: 'token', expires_in: 5000000 },
  'api.igdb.com': [{ id: 9, name: 'Frieren game' }],
};

let answers: Record<string, unknown>;
const fetchMock = jest.fn(async (url: string) => {
  const [, body] = Object.entries(answers).find(([server]) => url.includes(server)) ?? [];
  if (body === undefined) throw new TypeError('offline');
  const status = typeof body === 'number' ? body : 200;
  return { status, ok: status < 400, json: async () => body };
});
const originalFetch = globalThis.fetch;
beforeEach(() => {
  answers = { ...ANSWERS };
  mockStore.clear();
  mockStore.set('tmdb_key', 'key');
  mockStore.set('igdb_client_id', 'id');
  mockStore.set('igdb_client_secret', 'secret');
  fetchMock.mockClear();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});
afterAll(() => {
  globalThis.fetch = originalFetch;
});

const typesOf = ({ sections }: { sections: { type: string }[] }) => sections.map(({ type }) => type);

describe('searchCatalogs', () => {
  it('asks every catalog at once and hides the anime of TMDB, which AniList already has', async () => {
    const result = await searchCatalogs('frieren', null);
    expect(result.failures).toEqual([]);
    expect(typesOf(result)).toEqual(['book', 'game', 'anime', 'manga', 'movie']);
    // One request for each catalog, and the token of IGDB.
    expect(fetchMock).toHaveBeenCalledTimes(5);
  });

  it('keeps the anime of TMDB when AniList has none or fails', async () => {
    answers['graphql.anilist.co'] = { data: { anime: { media: [] }, manga: { media: [] } } };
    expect(typesOf(await searchCatalogs('frieren', null))).toContain('series');
    answers['graphql.anilist.co'] = 429;
    const result = await searchCatalogs('frieren', null);
    expect(typesOf(result)).toEqual(['book', 'game', 'series', 'movie']);
    expect(result.failures).toEqual([{ types: ['anime', 'manga'], catalog: 'AniList', reason: 'busy' }]);
  });

  it('says what failed in each catalog without losing the rest', async () => {
    mockStore.clear();
    delete answers['openlibrary.org/search'];
    const result = await searchCatalogs('frieren', null);
    expect(typesOf(result)).toEqual(['anime', 'manga']);
    expect(result.failures).toEqual([
      { types: ['book'], catalog: 'Open Library', reason: 'network' },
      { types: ['game'], catalog: 'IGDB', reason: 'missing_key' },
      { types: ['series', 'movie'], catalog: 'TMDB', reason: 'missing_key' },
    ]);
  });

  it('asks only one catalog for one category, and only the books for an ISBN', async () => {
    expect(typesOf(await searchCatalogs('frieren', 'game'))).toEqual(['game']);
    fetchMock.mockClear();
    const result = await searchCatalogs('978-0-441-01359-3', null);
    expect(result.sections).toMatchObject([{ type: 'book', entries: [{ title: 'Dune', barcode: '9780441013593' }] }]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('the collection in the search', () => {
  const dune: NewItemInput = { type: 'book', barcode: '9780441013593', title: 'Dune', source: 'google_books', sourceId: 'a' };

  it('finds an ISBN with hyphens, which then needs no request', async () => {
    const db = await openMigrated();
    const item = await insertItem(db, dune);
    const found = await searchCollection(db, '978-0-441-01359-3', null);
    expect(found).toEqual([item]);
    expect(isKnownIsbn('978-0-441-01359-3', found)).toBe(true);
    expect(isKnownIsbn('dune', found)).toBe(false);
    expect(await searchCollection(db, 'dune', 'game')).toEqual([]);
  });

  it('does not repeat the volumes of a manga that was found', async () => {
    const db = await openMigrated();
    const manga = await insertItem(db, { type: 'manga', barcode: null, title: 'Akira', source: 'manual', groupId: 'g' });
    const volume = await insertItem(db, { ...dune, title: 'Akira 1', groupId: 'g', volume: 1 });
    expect(await searchCollection(db, 'akira', null)).toEqual([manga]);
    expect(await searchCollection(db, 'akira 1', 'manga')).toEqual([volume]);
    expect(await searchCollection(db, 'akira', 'book')).toEqual([]);
  });

  it('knows which results are already saved', async () => {
    const db = await openMigrated();
    const book = await insertItem(db, dune);
    const movie = await insertItem(db, { type: 'movie', barcode: null, title: 'Dune', source: 'tmdb', sourceId: '5' });
    const saved = indexSaved(await listSavedRefs(db));
    // The same edition from another source.
    expect(savedIdOf({ ...dune, source: 'open_library', sourceId: 'x' }, saved)).toBe(book.id);
    expect(savedIdOf({ type: 'movie', barcode: null, title: 'Dune', source: 'tmdb', sourceId: '5' }, saved)).toBe(movie.id);
    // A series can have the same number as a movie.
    expect(savedIdOf({ type: 'series', barcode: null, title: 'Dune', source: 'tmdb', sourceId: '5' }, saved)).toBeNull();

    await softDeleteItem(db, movie.id);
    expect(indexSaved(await listSavedRefs(db)).size).toBe(2);
  });
});

describe('buildRows', () => {
  const entry = (id: number): NewItemInput => ({ type: 'game', barcode: null, title: `Game ${id}`, source: 'igdb', sourceId: String(id) });
  const games = [1, 2, 3, 4, 5].map(entry);
  const kinds = (rows: ResultRow[]) => rows.map(({ kind }) => kind);
  const base = { items: [], result: { ...NO_RESULTS, sections: [{ type: 'game' as const, entries: games }] }, saved: new Map(), expanded: [] };

  it('puts the collection first and cuts each section', () => {
    const rows = buildRows({ ...base, items: [makeItem({ id: 'mine' })] });
    expect(kinds(rows)).toEqual(['header', 'item', 'header', ...Array(SHOWN_PER_SECTION).fill('entry'), 'more']);
    expect(rows.at(-1)).toMatchObject({ section: 'game', count: 5 });
    expect(new Set(rows.map(({ key }) => key)).size).toBe(rows.length);
  });

  it('shows everything in a section that the user opened, and marks what is saved', () => {
    const rows = buildRows({ ...base, saved: new Map([['game-igdb-2', 'mine']]), expanded: ['game'] });
    expect(kinds(rows)).toEqual(['header', ...Array(5).fill('entry')]);
    expect(rows.filter((row) => row.kind === 'entry' && row.isSaved)).toMatchObject([{ entry: { title: 'Game 2' } }]);
  });

  it('puts the failures at the end, and only the collection while it waits', () => {
    const failures = [{ types: ['series', 'movie'] as const, catalog: 'TMDB', reason: 'network' as const }].map(
      (failure) => ({ ...failure, types: [...failure.types] }),
    );
    expect(buildRows({ ...base, result: { ...base.result, failures } }).at(-1)).toMatchObject({
      kind: 'failure', title: 'Series and movies',
    });
    expect(buildRows({ ...base, result: null })).toEqual([]);
  });
});
