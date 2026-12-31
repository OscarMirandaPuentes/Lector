// Search in the catalog of one type, and how a result is added. The search of every catalog is in lib/search-all.ts,
// and a scanned book goes through lib/books.ts.

import type { SQLiteDatabase } from 'expo-sqlite';

import { GOOGLE_BOOKS_API_KEY } from '@/lib/config';
import { clearIgdbToken, getCredentials, getIgdbToken, saveIgdbToken } from '@/lib/credentials';
import {
  clearCatalogCopies,
  findActiveByBarcode,
  findActiveBySource,
  findSimilarTitle,
  listStaleItems,
  markFetched,
  updateItem,
} from '@/lib/db/items';
import { HttpError } from '@/lib/http';
import { toIsbn13 } from '@/lib/isbn';
import { searchAniList } from '@/lib/lookup/anilist';
import { bookToNewItem, lookupBook, searchBooks } from '@/lib/lookup/books';
import { isTokenFresh, requestIgdbToken, searchIgdb } from '@/lib/lookup/igdb';
import { fetchTmdbDetails, searchTmdb } from '@/lib/lookup/tmdb';
import { isSubscription, type GameCopies } from '@/lib/platforms';
import { ownedByDefault, todayDate, withStatus } from '@/lib/tracking';
import type { Item, ItemPatch, ItemStatus, ItemType, NewItemInput } from '@/lib/types';
import { saveInSeries, type SavedVolume } from '@/lib/volumes';

// missing_key: the user has not saved the key. credentials: the service rejected it.
// busy: too many requests (429).
export type CatalogFailure = 'missing_key' | 'credentials' | 'busy' | 'network' | 'server';
export type CatalogResult = { ok: true; entries: NewItemInput[] } | { ok: false; reason: CatalogFailure };

export const CATALOG_NAME: Record<ItemType, string> = {
  // Also the last one to be asked when there is a key of Google Books.
  book: 'Open Library',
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

export async function requireTmdbKey(): Promise<string> {
  const { tmdb_key: key } = await getCredentials();
  if (!key) throw new MissingKeyError();
  return key;
}

// By title, or by ISBN if the text is one.
async function searchBookCatalog(query: string): Promise<NewItemInput[]> {
  const isbn = toIsbn13(query);
  if (!isbn) return searchBooks(query, { apiKey: GOOGLE_BOOKS_API_KEY });
  const result = await lookupBook(isbn, { apiKey: GOOGLE_BOOKS_API_KEY });
  if (result.status === 'error') throw new HttpError(result.reason, 'The book could not be looked up');
  return result.status === 'found' ? [bookToNewItem(result.book)] : [];
}

export async function searchCatalog(type: ItemType, query: string): Promise<CatalogResult> {
  try {
    if (type === 'book') return { ok: true, entries: await searchBookCatalog(query) };
    if (type === 'game') return { ok: true, entries: await searchGames(query) };
    if (type === 'anime' || type === 'manga') return { ok: true, entries: await searchAniList(type, query) };
    return { ok: true, entries: await searchTmdb(type, query, await requireTmdbKey()) };
  } catch (error) {
    return { ok: false, reason: catalogFailureOf(error) };
  }
}

async function findSame(db: SQLiteDatabase, entry: NewItemInput): Promise<Item | null> {
  const same = entry.barcode ? await findActiveByBarcode(db, entry.barcode) : null;
  if (same || !entry.sourceId) return same;
  return findActiveBySource(db, entry.type, entry.source, entry.sourceId);
}

// same: the entry is already in the collection. similar: something with the same title that came from another
// source, such as a game imported from Steam. The user decides.
export type KnownItem = { kind: 'same' | 'similar'; item: Item };

export async function findKnown(db: SQLiteDatabase, entry: NewItemInput): Promise<KnownItem | null> {
  const same = await findSame(db, entry);
  if (same) return { kind: 'same', item: same };
  // The subtitle of a book is not another name for it: many of them are "A novel".
  const titles = entry.type === 'book' ? [entry.title] : [entry.title, entry.subtitle];
  const similar = await findSimilarTitle(db, entry.type, titles);
  return similar && { kind: 'similar', item: similar };
}

// The entry with what the search leaves out. If it fails, the data of the search is enough.
export async function completeEntry(entry: NewItemInput): Promise<NewItemInput> {
  return (await fetchDetails(entry).catch(() => null)) ?? entry;
}

// finishedAt: only for something that is added as completed.
export type AddChoices = GameCopies & { status: ItemStatus | null; finishedAt?: string | null };
export type AddOutcome = ({ kind: 'saved' } & SavedVolume) | { kind: 'duplicate'; item: Item };

// Saves what the user saw in the preview, with their choices.
export async function addFromCatalog(
  db: SQLiteDatabase,
  entry: NewItemInput,
  { status, platforms, physicalPlatforms, physical, finishedAt = null }: AddChoices,
): Promise<AddOutcome> {
  const same = await findSame(db, entry);
  if (same) return { kind: 'duplicate', item: same };
  const owned = physical.length > 0 || (ownedByDefault(entry.type) && !isSubscription(platforms));
  const chosen = withStatus({ ...entry, platforms, physicalPlatforms, physical, owned }, status, todayDate());
  const dated = status === 'completed' && finishedAt ? { ...chosen, finishedAt } : chosen;
  return { kind: 'saved', ...(await saveInSeries(db, dated)) };
}

// Only TMDB needs a second request.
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
    // The seasons and the names of the episodes are data of TMDB too. They are asked again when the user opens them.
    await clearCatalogCopies(db, item.id);
    await markFetched(db, item.id);
  }
}
