// Consulta de datos de un libro por ISBN-13 en Google Books y Open Library.

import { fetchJson, HttpError } from '@/lib/http';
import type { NewItemInput } from '@/lib/types';

export type BookSource = 'google_books' | 'open_library';

export type BookData = {
  isbn13: string;
  title: string;
  subtitle: string | null;
  authors: string[];
  publisher: string | null;
  year: number | null;
  pageCount: number | null;
  language: string | null;
  description: string | null;
  coverUrl: string | null;
  source: BookSource;
  sourceId: string | null;
  raw: unknown;
};

export type BookLookupResult =
  | { status: 'found'; book: BookData }
  | { status: 'not_found' }
  | { status: 'error'; reason: 'network' | 'server' };

// Solo los campos de las respuestas que usamos.
type GoogleVolume = {
  id: string;
  volumeInfo?: {
    title?: string;
    subtitle?: string;
    authors?: string[];
    publisher?: string;
    publishedDate?: string;
    description?: string;
    industryIdentifiers?: { type: string; identifier: string }[];
    pageCount?: number;
    language?: string;
    imageLinks?: { smallThumbnail?: string; thumbnail?: string };
  };
};
export type GoogleVolumesResponse = { totalItems?: number; items?: GoogleVolume[] };

type OpenLibraryBook = {
  key?: string;
  title?: string;
  subtitle?: string;
  authors?: { name?: string }[];
  publishers?: { name?: string }[];
  publish_date?: string;
  number_of_pages?: number;
  cover?: { small?: string; medium?: string; large?: string };
};
export type OpenLibraryResponse = Record<string, OpenLibraryBook | undefined>;

export function googleBooksUrl(isbn13: string, apiKey?: string): string {
  const key = apiKey ? `&key=${encodeURIComponent(apiKey)}` : '';
  return `https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn13}${key}`;
}

export function openLibraryUrl(isbn13: string): string {
  return `https://openlibrary.org/api/books?bibkeys=ISBN:${isbn13}&format=json&jscmd=data`;
}

// Portada por ISBN. Con default=false responde 404 si no existe, y la app muestra el recuadro vacío.
export function openLibraryCoverUrl(isbn13: string): string {
  return `https://covers.openlibrary.org/b/isbn/${isbn13}-L.jpg?default=false`;
}

function clean(value?: string | null): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function cleanList(values: (string | undefined)[]): string[] {
  return values.map((value) => clean(value)).filter((value): value is string => value !== null);
}

export function parseYear(value?: string | null): number | null {
  const match = value?.match(/\b(\d{4})\b/);
  return match ? Number(match[1]) : null;
}

function googleCover(links?: { smallThumbnail?: string; thumbnail?: string }): string | null {
  const url = links?.thumbnail ?? links?.smallThumbnail;
  return url ? url.replace(/^http:\/\//, 'https://').replace('&edge=curl', '') : null;
}

export function parseGoogleBooks(isbn13: string, json: GoogleVolumesResponse): BookData | null {
  const items = json.items ?? [];
  // Preferir el volumen cuyo ISBN coincide exactamente; si no, el primero.
  const volume =
    items.find((item) => item.volumeInfo?.industryIdentifiers?.some((id) => id.identifier === isbn13)) ??
    items[0];
  const info = volume?.volumeInfo;
  const title = clean(info?.title);
  if (!volume || !info || !title) return null;

  return {
    isbn13,
    title,
    subtitle: clean(info.subtitle),
    authors: cleanList(info.authors ?? []),
    publisher: clean(info.publisher),
    year: parseYear(info.publishedDate),
    pageCount: info.pageCount && info.pageCount > 0 ? info.pageCount : null,
    language: clean(info.language),
    description: clean(info.description),
    coverUrl: googleCover(info.imageLinks),
    source: 'google_books',
    sourceId: volume.id,
    raw: volume,
  };
}

export function parseOpenLibrary(isbn13: string, json: OpenLibraryResponse): BookData | null {
  const data = json[`ISBN:${isbn13}`];
  const title = clean(data?.title);
  if (!data || !title) return null;

  return {
    isbn13,
    title,
    subtitle: clean(data.subtitle),
    authors: cleanList((data.authors ?? []).map((author) => author.name)),
    publisher: cleanList((data.publishers ?? []).map((publisher) => publisher.name))[0] ?? null,
    year: parseYear(data.publish_date),
    pageCount: data.number_of_pages && data.number_of_pages > 0 ? data.number_of_pages : null,
    language: null,
    description: null,
    coverUrl: data.cover?.large ?? data.cover?.medium ?? null,
    source: 'open_library',
    sourceId: data.key ? data.key.replace('/books/', '') : null,
    raw: data,
  };
}

type Fetcher = <T>(url: string) => Promise<T>;

type LookupOptions = {
  apiKey?: string;
  // Inyectable para las pruebas.
  fetcher?: Fetcher;
};

// Busca el libro en las dos fuentes, una después de la otra.
// Con clave de Google Books, Google va primero porque trae descripción e idioma.
// Sin clave, la cuota pública de Google suele estar agotada (429), así que Open Library va primero.
export async function lookupBook(isbn13: string, options: LookupOptions = {}): Promise<BookLookupResult> {
  const fetcher: Fetcher = options.fetcher ?? ((url) => fetchJson(url));
  const google = async () =>
    parseGoogleBooks(isbn13, await fetcher<GoogleVolumesResponse>(googleBooksUrl(isbn13, options.apiKey)));
  const openLibrary = async () =>
    parseOpenLibrary(isbn13, await fetcher<OpenLibraryResponse>(openLibraryUrl(isbn13)));
  const sources = options.apiKey ? [google, openLibrary] : [openLibrary, google];

  // Si al menos una fuente respondió (aunque sin resultado), el libro "no se encontró".
  // Si ninguna pudo responder, es un error de red o de servidor.
  let answered = false;
  let networkFailure = false;
  for (const source of sources) {
    try {
      const book = await source();
      answered = true;
      if (book) {
        return { status: 'found', book: { ...book, coverUrl: book.coverUrl ?? openLibraryCoverUrl(isbn13) } };
      }
    } catch (error) {
      // Cualquier otro error (respuesta de error, JSON inválido) cuenta como fallo del servidor.
      if (error instanceof HttpError && error.kind === 'not_found') {
        answered = true;
      } else if (error instanceof HttpError && error.kind === 'network') {
        networkFailure = true;
      }
    }
  }

  if (answered) return { status: 'not_found' };
  return { status: 'error', reason: networkFailure ? 'network' : 'server' };
}

// Convierte el resultado de la consulta en los datos para guardar el registro.
export function bookToNewItem(book: BookData): NewItemInput {
  return {
    type: 'book',
    barcode: book.isbn13,
    title: book.title,
    subtitle: book.subtitle,
    creators: book.authors,
    publisher: book.publisher,
    releaseYear: book.year,
    pageCount: book.pageCount,
    language: book.language,
    description: book.description,
    coverUrl: book.coverUrl,
    source: book.source,
    sourceId: book.sourceId,
    rawJson: JSON.stringify(book.raw),
  };
}
