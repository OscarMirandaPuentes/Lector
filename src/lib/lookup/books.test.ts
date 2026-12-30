import { HttpError } from '@/lib/http';

import googleSample from './__fixtures__/google-books-documented-format.json';
import olDebolsillo from './__fixtures__/open-library-cien-anos-debolsillo.json';
import olVintage from './__fixtures__/open-library-cien-anos-vintage.json';
import olNotFound from './__fixtures__/open-library-not-found.json';
import {
  bookToNewItem,
  lookupBook,
  openLibraryCoverUrl,
  parseGoogleBooks,
  parseOpenLibrary,
  type OpenLibraryResponse,
  searchBooks,
  searchCovers,
} from './books';
import { parseYear } from './common';

// google-books-documented-format.json was built from the API's documented format,
// because without a key Google Books' public quota answered 429 when the tests were prepared.
// The open-library-* files are real Open Library responses.

describe('parseYear', () => {
  it('extracts the year from different date formats', () => {
    expect(parseYear('2009-03-10')).toBe(2009);
    expect(parseYear('March 2007')).toBe(2007);
    expect(parseYear('s. f.')).toBeNull();
    expect(parseYear(undefined)).toBeNull();
  });
});

describe('parseGoogleBooks', () => {
  it('picks the volume whose ISBN matches and normalizes the fields', () => {
    const book = parseGoogleBooks('9780307474728', googleSample);
    expect(book).toMatchObject({
      isbn13: '9780307474728',
      title: 'Cien años de soledad',
      subtitle: 'Edición conmemorativa',
      authors: ['Gabriel García Márquez'],
      publisher: 'Vintage Español',
      year: 2009,
      pageCount: 496,
      language: 'es',
      source: 'google_books',
      sourceId: 'sampleVolume02',
    });
    expect(book?.coverUrl).toBe(
      'https://books.google.com/books/content?id=sampleVolume02&printsec=frontcover&img=1&zoom=1&source=gbs_api',
    );
  });

  it('returns null if there are no results', () => {
    expect(parseGoogleBooks('9780307474728', { totalItems: 0 })).toBeNull();
  });
});

describe('parseOpenLibrary', () => {
  it('reads a real response without a cover', () => {
    const book = parseOpenLibrary('9780307474728', olVintage as OpenLibraryResponse);
    expect(book).toMatchObject({
      title: 'Cien años de soledad',
      authors: ['Gabriel García Márquez'],
      publisher: 'Vintage Español',
      year: 2009,
      pageCount: 494,
      coverUrl: null,
      source: 'open_library',
      sourceId: 'OL23961914M',
    });
  });

  it('trims the publisher and takes the large cover', () => {
    const book = parseOpenLibrary('9788497592208', olDebolsillo as OpenLibraryResponse);
    expect(book?.publisher).toBe('Penguin Random House');
    expect(book?.coverUrl).toBe('https://covers.openlibrary.org/b/id/7438332-L.jpg');
  });

  it('returns null when Open Library does not know the ISBN', () => {
    expect(parseOpenLibrary('9780307474728', olNotFound)).toBeNull();
  });
});

describe('lookupBook', () => {
  const isbn = '9780307474728';

  function fakeFetcher(responses: Record<string, unknown>) {
    const calls: string[] = [];
    const fetcher = async <T,>(url: string): Promise<T> => {
      calls.push(url);
      const key = url.includes('googleapis') ? 'google' : 'openLibrary';
      const response = responses[key];
      if (response instanceof Error) throw response;
      return response as T;
    };
    return { fetcher, calls };
  }

  it('without a key, queries Open Library first and fills in the cover by ISBN', async () => {
    const { fetcher, calls } = fakeFetcher({ openLibrary: olVintage, google: googleSample });
    const result = await lookupBook(isbn, { fetcher });
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain('openlibrary.org');
    expect(result.status).toBe('found');
    if (result.status === 'found') {
      expect(result.book.source).toBe('open_library');
      expect(result.book.coverUrl).toBe(openLibraryCoverUrl(isbn));
    }
  });

  it('with a key, queries Google Books first', async () => {
    const { fetcher, calls } = fakeFetcher({ openLibrary: olVintage, google: googleSample });
    const result = await lookupBook(isbn, { fetcher, apiKey: 'test-key' });
    expect(calls[0]).toContain('googleapis.com');
    expect(calls[0]).toContain('key=test-key');
    expect(result.status === 'found' && result.book.source).toBe('google_books');
  });

  it('falls back to the second source if the first does not have it', async () => {
    const { fetcher } = fakeFetcher({ openLibrary: olNotFound, google: googleSample });
    const result = await lookupBook(isbn, { fetcher });
    expect(result.status === 'found' && result.book.source).toBe('google_books');
  });

  it('is "not found" if one source answered and the other has no quota left', async () => {
    const { fetcher } = fakeFetcher({ openLibrary: olNotFound, google: new HttpError('server', 'quota', 429) });
    expect(await lookupBook(isbn, { fetcher })).toEqual({ status: 'not_found' });
  });

  it('is a network error if no source answered because there is no connection', async () => {
    const offline = new HttpError('network', 'offline');
    const { fetcher } = fakeFetcher({ openLibrary: offline, google: offline });
    expect(await lookupBook(isbn, { fetcher })).toEqual({ status: 'error', reason: 'network' });
  });

  it('is a server error if both sources failed for another reason', async () => {
    const { fetcher } = fakeFetcher({
      openLibrary: new HttpError('server', 'down', 503),
      google: new HttpError('server', 'quota', 429),
    });
    expect(await lookupBook(isbn, { fetcher })).toEqual({ status: 'error', reason: 'server' });
  });
});

describe('bookToNewItem', () => {
  it('converts the book into a book item with the ISBN as its barcode', () => {
    const book = parseGoogleBooks('9780307474728', googleSample)!;
    const item = bookToNewItem(book);
    expect(item).toMatchObject({
      type: 'book',
      barcode: '9780307474728',
      title: 'Cien años de soledad',
      creators: ['Gabriel García Márquez'],
      releaseYear: 2009,
      source: 'google_books',
    });
    expect(JSON.parse(item.rawJson ?? 'null')).toMatchObject({ id: 'sampleVolume02' });
  });
});

describe('searchBooks', () => {
  // Fields of a real response of openlibrary.org/search.json.
  const works = {
    docs: [
      { key: '/works/OL893414W', title: 'Dune', author_name: ['Frank Herbert'], first_publish_year: 1965, cover_i: 11481354, number_of_pages_median: 605 },
      { key: '/works/OL1W' },
    ],
  };
  const volumes = {
    items: [
      { id: 'a', volumeInfo: { title: 'Dune', industryIdentifiers: [{ type: 'ISBN_10', identifier: '0441013597' }, { type: 'ISBN_13', identifier: '9780441013593' }] } },
      { id: 'b', volumeInfo: { title: 'Dune (old edition)' } },
    ],
  };
  const answerWith = (google: unknown) => {
    const urls: string[] = [];
    const fetcher = async <T,>(url: string): Promise<T> => {
      urls.push(url);
      const response = url.includes('googleapis') ? google : works;
      if (response instanceof Error) throw response;
      return response as T;
    };
    return { urls, fetcher };
  };

  it('without a key, asks Open Library', async () => {
    const { urls, fetcher } = answerWith(volumes);
    expect(await searchBooks('dune & co', { fetcher })).toEqual([
      expect.objectContaining({
        type: 'book',
        barcode: null,
        title: 'Dune',
        creators: ['Frank Herbert'],
        releaseYear: 1965,
        pageCount: 605,
        coverUrl: 'https://covers.openlibrary.org/b/id/11481354-L.jpg',
        source: 'open_library',
        sourceId: 'OL893414W',
      }),
    ]);
    expect(urls).toEqual([expect.stringContaining('openlibrary.org/search.json?q=dune%20%26%20co&')]);
  });

  it('with a key, asks Google Books and keeps the ISBN', async () => {
    const { urls, fetcher } = answerWith(volumes);
    const [first, second] = await searchBooks('dune', { apiKey: 'k', fetcher });
    expect(first).toMatchObject({ barcode: '9780441013593', source: 'google_books', coverUrl: expect.stringContaining('9780441013593') });
    expect(second).toMatchObject({ barcode: null, coverUrl: null });
    expect(urls).toHaveLength(1);
  });

  it('looks for covers in both sources, and only fails if none answers', async () => {
    const withCover = { items: [{ id: 'a', volumeInfo: { title: 'Dune 2', imageLinks: { thumbnail: 'http://books.google.com/a' } } }, ...volumes.items] };
    const { urls, fetcher } = answerWith(withCover);
    const open = { title: 'Dune', subtitle: null, coverUrl: 'https://covers.openlibrary.org/b/id/11481354-L.jpg' };
    const google = { title: 'Dune 2', subtitle: null, coverUrl: 'https://books.google.com/a' };
    expect(await searchCovers('Dune', 'Herbert', { apiKey: 'k', fetcher })).toEqual([google, google, open]);
    expect(urls[0]).toContain(encodeURIComponent('intitle:"Dune" inauthor:Herbert'));

    const rejected = answerWith(new HttpError('server', 'quota', 429));
    expect(await searchCovers('Dune', null, { apiKey: 'k', fetcher: rejected.fetcher })).toEqual([open]);
    const offline = async () => Promise.reject(new HttpError('network', 'offline'));
    await expect(searchCovers('Dune', null, { fetcher: offline })).rejects.toThrow('offline');
  });

  it('asks Open Library if Google rejects the key, but not without a connection', async () => {
    const rejected = answerWith(new HttpError('server', 'quota', 429));
    expect(await searchBooks('dune', { apiKey: 'k', fetcher: rejected.fetcher })).toHaveLength(1);
    const offline = answerWith(new HttpError('network', 'offline'));
    await expect(searchBooks('dune', { apiKey: 'k', fetcher: offline.fetcher })).rejects.toThrow('offline');
    expect(offline.urls).toHaveLength(1);
  });
});
