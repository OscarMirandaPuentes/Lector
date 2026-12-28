// Casos de uso de libros: registrar por código escaneado o escrito, y alta manual.

import type { SQLiteDatabase } from 'expo-sqlite';

import { GOOGLE_BOOKS_API_KEY } from '@/lib/config';
import { storeCoverPhoto } from '@/lib/covers';
import { findActiveByBarcode, insertItem } from '@/lib/db/items';
import { toIsbn13 } from '@/lib/isbn';
import { bookToNewItem, lookupBook, type BookLookupResult } from '@/lib/lookup/books';
import type { Item } from '@/lib/types';

export type RegisterOutcome =
  | { kind: 'invalid'; code: string }
  | { kind: 'duplicate'; item: Item }
  | { kind: 'saved'; item: Item }
  | { kind: 'not_found'; isbn: string }
  | { kind: 'error'; isbn: string; reason: 'network' | 'server' };

type Lookup = (isbn13: string) => Promise<BookLookupResult>;

const defaultLookup: Lookup = (isbn13) => lookupBook(isbn13, { apiKey: GOOGLE_BOOKS_API_KEY });

// Flujo del escaneo: validar el ISBN, revisar la base local y, solo si hace falta, consultar las APIs.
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
    return { kind: 'saved', item: await insertItem(db, bookToNewItem(result.book)) };
  } catch (error) {
    // Otro guardado con el mismo ISBN ganó la carrera (índice único): se informa como duplicado.
    const again = await findActiveByBarcode(db, isbn);
    if (again) return { kind: 'duplicate', item: again };
    throw error;
  }
}

export type ManualBookInput = {
  isbn: string;
  title: string;
  author: string;
  publisher: string;
  year: string;
};

export type ManualBookResult =
  | { kind: 'saved'; item: Item }
  | { kind: 'duplicate'; item: Item }
  | { kind: 'invalid'; errors: Partial<Record<keyof ManualBookInput, string>> };

// coverPhotoUri es la foto temporal de la portada (si se tomó). Se copia a la carpeta permanente
// solo cuando el libro realmente se va a guardar.
export async function createManualBook(
  db: SQLiteDatabase,
  input: ManualBookInput,
  coverPhotoUri: string | null = null,
): Promise<ManualBookResult> {
  const errors: Partial<Record<keyof ManualBookInput, string>> = {};
  const title = input.title.trim();
  const isbnText = input.isbn.trim();
  const yearText = input.year.trim();
  const isbn = isbnText ? toIsbn13(isbnText) : null;
  const year = yearText ? Number(yearText) : null;

  if (!title) errors.title = 'El título es obligatorio.';
  if (isbnText && !isbn) errors.isbn = 'ISBN no válido.';
  if (yearText && (year === null || !Number.isInteger(year) || year < 1000 || year > 2100)) {
    errors.year = 'Año no válido.';
  }
  if (Object.keys(errors).length > 0) return { kind: 'invalid', errors };

  if (isbn) {
    const existing = await findActiveByBarcode(db, isbn);
    if (existing) return { kind: 'duplicate', item: existing };
  }

  const author = input.author.trim();
  const coverUrl = coverPhotoUri ? await storeCoverPhoto(coverPhotoUri) : null;
  const item = await insertItem(db, {
    type: 'book',
    barcode: isbn,
    title,
    creators: author ? [author] : [],
    publisher: input.publisher.trim() || null,
    releaseYear: year,
    coverUrl,
    source: 'manual',
  });
  return { kind: 'saved', item };
}
