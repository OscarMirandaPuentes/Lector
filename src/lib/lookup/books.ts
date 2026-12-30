// Looks up a book by ISBN-13, or books by title, in Google Books and Open Library.

import { fetchJson, HttpError } from '@/lib/http';
import { toIsbn13 } from '@/lib/isbn';
import type { NewItemInput } from '@/lib/types';

import { clean, cleanList, parseYear } from './common';

export type BookSource = 'google_books' | 'open_library';

export type BookData = {
  // Null in a search by title when the source does not say which edition it is.
  isbn13: string | null;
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

// Only the response fields we use.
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

// Cover by ISBN. With default=false it answers 404 if there is none, and the app shows the empty box.
export function openLibraryCoverUrl(isbn13: string): string {
  return `https://covers.openlibrary.org/b/isbn/${isbn13}-L.jpg?default=false`;
}

function googleCover(links?: { smallThumbnail?: string; thumbnail?: string }): string | null {
  const url = links?.thumbnail ?? links?.smallThumbnail;
  return url ? url.replace(/^http:\/\//, 'https://').replace('&edge=curl', '') : null;
}

export function parseGoogleBooks(isbn13: string, json: GoogleVolumesResponse): BookData | null {
  const items = json.items ?? [];
  // Prefer the volume whose ISBN matches exactly; otherwise, the first one.
  const volume =
    items.find((item) => item.volumeInfo?.industryIdentifiers?.some((id) => id.identifier === isbn13)) ??
    items[0];
  return volume ? parseGoogleVolume(isbn13, volume) : null;
}

function parseGoogleVolume(isbn13: string | null, volume: GoogleVolume): BookData | null {
  const info = volume.volumeInfo;
  const title = clean(info?.title);
  if (!info || !title) return null;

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
  // Injectable for tests.
  fetcher?: Fetcher;
};

// Looks for the book in both sources, one after the other.
// With a Google Books key, Google goes first because it includes description and language.
// Without a key, Google's public quota is usually exhausted (429), so Open Library goes first.
export async function lookupBook(isbn13: string, options: LookupOptions = {}): Promise<BookLookupResult> {
  const fetcher: Fetcher = options.fetcher ?? ((url) => fetchJson(url));
  const google = async () =>
    parseGoogleBooks(isbn13, await fetcher<GoogleVolumesResponse>(googleBooksUrl(isbn13, options.apiKey)));
  const openLibrary = async () =>
    parseOpenLibrary(isbn13, await fetcher<OpenLibraryResponse>(openLibraryUrl(isbn13)));
  const sources = options.apiKey ? [google, openLibrary] : [openLibrary, google];

  // If at least one source answered (even with no result), the book was "not found".
  // If none could answer, it is a network or server error.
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
      // Any other error (error response, invalid JSON) counts as a server failure.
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

const SEARCH_LIMIT = 20;

export function googleSearchUrl(query: string, apiKey: string): string {
  return (
    `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}` +
    `&printType=books&maxResults=${SEARCH_LIMIT}&key=${encodeURIComponent(apiKey)}`
  );
}

export function openLibrarySearchUrl(query: string): string {
  const fields = 'key,title,subtitle,author_name,first_publish_year,cover_i,number_of_pages_median';
  return `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=${SEARCH_LIMIT}&fields=${fields}`;
}

export function parseGoogleSearch(json: GoogleVolumesResponse): BookData[] {
  return (json.items ?? []).flatMap((volume) => {
    const code = volume.volumeInfo?.industryIdentifiers?.find((id) => id.type === 'ISBN_13')?.identifier;
    const isbn13 = code ? toIsbn13(code) : null;
    const book = parseGoogleVolume(isbn13, volume);
    return book ? [{ ...book, coverUrl: book.coverUrl ?? (isbn13 ? openLibraryCoverUrl(isbn13) : null) }] : [];
  });
}

type OpenLibraryWork = {
  key: string;
  title?: string;
  subtitle?: string;
  author_name?: string[];
  first_publish_year?: number;
  cover_i?: number;
  number_of_pages_median?: number;
};
export type OpenLibrarySearchResponse = { docs?: OpenLibraryWork[] };

// Open Library answers with works, not editions: there is no ISBN, and the pages are the usual ones.
export function parseOpenLibrarySearch(json: OpenLibrarySearchResponse): BookData[] {
  return (json.docs ?? []).flatMap((work) => {
    const title = clean(work.title);
    if (!title) return [];
    return [
      {
        isbn13: null,
        title,
        subtitle: clean(work.subtitle),
        authors: cleanList(work.author_name ?? []),
        publisher: null,
        year: work.first_publish_year ?? null,
        pageCount: work.number_of_pages_median || null,
        language: null,
        description: null,
        coverUrl: work.cover_i ? `https://covers.openlibrary.org/b/id/${work.cover_i}-L.jpg` : null,
        source: 'open_library',
        sourceId: work.key.replace('/works/', ''),
        raw: work,
      },
    ];
  });
}

// Books by title. Without a key, or if Google rejects it, asks Open Library. Without a connection it does not insist.
export async function searchBooks(query: string, options: LookupOptions = {}): Promise<NewItemInput[]> {
  const fetcher: Fetcher = options.fetcher ?? ((url) => fetchJson(url));
  if (options.apiKey) {
    try {
      const response = await fetcher<GoogleVolumesResponse>(googleSearchUrl(query, options.apiKey));
      return parseGoogleSearch(response).map(bookToNewItem);
    } catch (error) {
      if (error instanceof HttpError && error.kind === 'network') throw error;
    }
  }
  const response = await fetcher<OpenLibrarySearchResponse>(openLibrarySearchUrl(query));
  return parseOpenLibrarySearch(response).map(bookToNewItem);
}

export type FoundCover = { title: string; subtitle: string | null; coverUrl: string };

const COVERS_PER_PAGE = 40;

// Every book with this title that has a cover, from both sources: each one lacks some volumes of a series.
// Fails only if none of them answered.
export async function searchCovers(title: string, author: string | null, options: LookupOptions = {}): Promise<FoundCover[]> {
  const fetcher: Fetcher = options.fetcher ?? ((url) => fetchJson(url));
  const query = [`intitle:"${title}"`, author && `inauthor:${author}`].filter(Boolean).join(' ');
  const google = (start: number) =>
    fetcher<GoogleVolumesResponse>(
      `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&printType=books` +
        `&maxResults=${COVERS_PER_PAGE}&startIndex=${start}&key=${encodeURIComponent(options.apiKey ?? '')}`,
    ).then((response) => (response.items ?? []).map((volume) => parseGoogleVolume(null, volume)));
  const openLibrary = () =>
    fetcher<OpenLibrarySearchResponse>(
      `https://openlibrary.org/search.json?title=${encodeURIComponent(title)}&limit=100&fields=key,title,subtitle,cover_i`,
    ).then(parseOpenLibrarySearch);

  const answers = await Promise.allSettled([...(options.apiKey ? [google(0), google(COVERS_PER_PAGE)] : []), openLibrary()]);
  const books = answers.flatMap((answer) => (answer.status === 'fulfilled' ? answer.value : []));
  const failure = answers.find((answer) => answer.status === 'rejected');
  if (failure && answers.every((answer) => answer.status === 'rejected')) throw failure.reason;
  return books.flatMap((book) => (book?.coverUrl ? [{ title: book.title, subtitle: book.subtitle, coverUrl: book.coverUrl }] : []));
}

// Converts the lookup result into the data needed to save the item.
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
