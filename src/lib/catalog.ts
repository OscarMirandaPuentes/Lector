// Catalog search for every type except books, which are found by ISBN (lib/books.ts).

import type { SQLiteDatabase } from 'expo-sqlite';

import { clearIgdbToken, getCredentials, getIgdbToken, saveIgdbToken } from '@/lib/credentials';
import {
  findActiveBySource,
  findSimilarTitle,
  insertItem,
  listStaleItems,
  markFetched,
  updateItem,
} from '@/lib/db/items';
import { HttpError } from '@/lib/http';
import { searchAniList } from '@/lib/lookup/anilist';
import { isTokenFresh, requestIgdbToken, searchIgdb } from '@/lib/lookup/igdb';
import { fetchTmdbDetails, searchTmdb } from '@/lib/lookup/tmdb';
import { ownedByDefault } from '@/lib/tracking';
import type { Item, ItemPatch, ItemType, NewItemInput } from '@/lib/types';

export type CatalogType = Exclude<ItemType, 'book'>;

// missing_key: the user has not saved the key. credentials: the service rejected it.
// busy: too many requests (429).
export type CatalogFailure = 'missing_key' | 'credentials' | 'busy' | 'network' | 'server';
export type CatalogResult = { ok: true; entries: NewItemInput[] } | { ok: false; reason: CatalogFailure };

export const CATALOG_NAME: Record<CatalogType, string> = {
  game: 'IGDB',
  anime: 'AniList',
  manga: 'AniList',
  series: 'TMDB',
  movie: 'TMDB',
};

class MissingKeyError extends Error {}
class RejectedKeyError extends Error {}

export function catalogFailureOf(error: unknown): CatalogFailure {
  if (error instanceof MissingKeyError) return 'missing_key';
  if (error instanceof RejectedKeyError) return 'credentials';
  if (!(error instanceof HttpError)) return 'server';
  if (error.kind === 'network') return 'network';
  if (error.status === 401 || error.status === 403) return 'credentials';
  return error.status === 429 ? 'busy' : 'server';
}

async function newIgdbToken(clientId: string, clientSecret: string): Promise<string> {
  try {
    const token = await requestIgdbToken(clientId, clientSecret, Date.now());
    await saveIgdbToken(token);
    return token.accessToken;
  } catch (error) {
    // Twitch answers 400 or 403 when the client id or the secret are wrong.
    if (error instanceof HttpError && (error.status === 400 || error.status === 403)) throw new RejectedKeyError();
    throw error;
  }
}

async function searchGames(query: string): Promise<NewItemInput[]> {
  const { igdb_client_id: clientId, igdb_client_secret: clientSecret } = await getCredentials();
  if (!clientId || !clientSecret) throw new MissingKeyError();

  const saved = await getIgdbToken();
  if (saved && isTokenFresh(saved, Date.now())) {
    try {
      return await searchIgdb(query, clientId, saved.accessToken);
    } catch (error) {
      if (!(error instanceof HttpError && error.status === 401)) throw error;
      // The token was revoked before its date: asks for a new one, only once.
      await clearIgdbToken();
    }
  }
  return searchIgdb(query, clientId, await newIgdbToken(clientId, clientSecret));
}

export async function searchCatalog(type: CatalogType, query: string): Promise<CatalogResult> {
  try {
    if (type === 'game') return { ok: true, entries: await searchGames(query) };
    if (type === 'anime' || type === 'manga') return { ok: true, entries: await searchAniList(type, query) };
    const { tmdb_key: key } = await getCredentials();
    if (!key) throw new MissingKeyError();
    return { ok: true, entries: await searchTmdb(type, query, key) };
  } catch (error) {
    return { ok: false, reason: catalogFailureOf(error) };
  }
}

export type AddOutcome =
  | { kind: 'saved'; item: Item }
  | { kind: 'duplicate'; item: Item }
  // Same title from another source, such as a game imported from Steam. The user decides.
  | { kind: 'similar'; item: Item; entry: NewItemInput };

export async function addFromCatalog(
  db: SQLiteDatabase,
  entry: NewItemInput,
  allowSimilar = false,
): Promise<AddOutcome> {
  if (entry.sourceId) {
    const existing = await findActiveBySource(db, entry.type, entry.source, entry.sourceId);
    if (existing) return { kind: 'duplicate', item: existing };
  }
  if (!allowSimilar) {
    const similar = await findSimilarTitle(db, entry.type, [entry.title, entry.subtitle]);
    if (similar) return { kind: 'similar', item: similar, entry };
  }

  const complete = (await fetchDetails(entry).catch(() => null)) ?? entry;
  return { kind: 'saved', item: await insertItem(db, { ...complete, owned: ownedByDefault(entry.type) }) };
}

// Only TMDB needs a second request. If it fails, the search data is enough to save the item.
async function fetchDetails(entry: Pick<NewItemInput, 'type' | 'source' | 'sourceId'>): Promise<NewItemInput | null> {
  if (entry.source !== 'tmdb' || !entry.sourceId || (entry.type !== 'movie' && entry.type !== 'series')) return null;
  const { tmdb_key: key } = await getCredentials();
  return key ? fetchTmdbDetails(entry.type, entry.sourceId, key) : null;
}

// TMDB does not allow keeping its data for more than 6 months without refreshing it.
const STALE_AFTER_MS = 150 * 24 * 60 * 60 * 1000;
const REFRESH_BATCH = 10;

// Refreshes a few old TMDB items. Runs once at startup and stops at the first failure.
export async function refreshStaleItems(db: SQLiteDatabase, now: Date = new Date()): Promise<void> {
  const before = new Date(now.getTime() - STALE_AFTER_MS).toISOString();
  for (const item of await listStaleItems(db, 'tmdb', before, REFRESH_BATCH)) {
    const fresh = await fetchDetails(item);
    if (!fresh) return;
    const patch: ItemPatch = { description: fresh.description ?? null, creators: fresh.creators ?? [] };
    // A cover photo taken by the user stays.
    if (!item.coverUrl?.startsWith('file:')) patch.coverUrl = fresh.coverUrl ?? null;
    if (fresh.progressTotal) patch.progressTotal = fresh.progressTotal;
    await updateItem(db, item.id, patch);
    await markFetched(db, item.id);
  }
}
