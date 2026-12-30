// Registers a book from its scanned or typed code. Manual entry is in lib/manual.ts.

import type { SQLiteDatabase } from 'expo-sqlite';

import { GOOGLE_BOOKS_API_KEY } from '@/lib/config';
import { findActiveByBarcode } from '@/lib/db/items';
import { toIsbn13 } from '@/lib/isbn';
import { bookToNewItem, lookupBook, type BookLookupResult } from '@/lib/lookup/books';
import type { Item } from '@/lib/types';
import { saveInSeries, type SavedVolume } from '@/lib/volumes';

export type RegisterOutcome =
  | { kind: 'invalid'; code: string }
  | { kind: 'duplicate'; item: Item }
  | ({ kind: 'saved' } & SavedVolume)
  | { kind: 'not_found'; isbn: string }
  | { kind: 'error'; isbn: string; reason: 'network' | 'server' };

type Lookup = (isbn13: string) => Promise<BookLookupResult>;

const defaultLookup: Lookup = (isbn13) => lookupBook(isbn13, { apiKey: GOOGLE_BOOKS_API_KEY });

// Scan flow: validate the ISBN, check the local database and, only if needed, query the APIs.
export async function registerBook(
  db: SQLiteDatabase,
  code: string,
  lookup: Lookup = defaultLookup,
): Promise<RegisterOutcome> {
  const isbn = toIsbn13(code);
  if (!isbn) return { kind: 'invalid', code };

  const existing = await findActiveByBarcode(db, isbn);
  if (existing) return { kind: 'duplicate', item: existing };

  const result = await lookup(isbn);
  if (result.status === 'not_found') return { kind: 'not_found', isbn };
  if (result.status === 'error') return { kind: 'error', isbn, reason: result.reason };

  try {
    // The user has it in their hands. The barcode does not say which cover it has.
    return { kind: 'saved', ...(await saveInSeries(db, { ...bookToNewItem(result.book), physical: ['print'] })) };
  } catch (error) {
    // Another save with the same ISBN won the race (unique index): report it as a duplicate.
    const again = await findActiveByBarcode(db, isbn);
    if (again) return { kind: 'duplicate', item: again };
    throw error;
  }
}
