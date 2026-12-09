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
  parseYear,
  type OpenLibraryResponse,
} from './books';

// google-books-documented-format.json se armó con el formato documentado de la API,
// porque sin clave la cuota pública de Google Books respondió 429 al preparar las pruebas.
// Los archivos open-library-* son respuestas reales de Open Library.

describe('parseYear', () => {
  it('extrae el año de distintos formatos de fecha', () => {
    expect(parseYear('2009-03-10')).toBe(2009);
    expect(parseYear('March 2007')).toBe(2007);
    expect(parseYear('s. f.')).toBeNull();
    expect(parseYear(undefined)).toBeNull();
  });
});

describe('parseGoogleBooks', () => {
  it('elige el volumen cuyo ISBN coincide y normaliza los campos', () => {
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

  it('devuelve null si no hay resultados', () => {
    expect(parseGoogleBooks('9780307474728', { totalItems: 0 })).toBeNull();
  });
});

describe('parseOpenLibrary', () => {
  it('lee una respuesta real sin portada', () => {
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

  it('recorta espacios de la editorial y toma la portada grande', () => {
    const book = parseOpenLibrary('9788497592208', olDebolsillo as OpenLibraryResponse);
    expect(book?.publisher).toBe('Penguin Random House');
    expect(book?.coverUrl).toBe('https://covers.openlibrary.org/b/id/7438332-L.jpg');
  });

  it('devuelve null cuando Open Library no conoce el ISBN', () => {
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

  it('sin clave consulta primero Open Library y completa la portada por ISBN', async () => {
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

  it('con clave consulta primero Google Books', async () => {
    const { fetcher, calls } = fakeFetcher({ openLibrary: olVintage, google: googleSample });
    const result = await lookupBook(isbn, { fetcher, apiKey: 'clave' });
    expect(calls[0]).toContain('googleapis.com');
    expect(calls[0]).toContain('key=clave');
    expect(result.status === 'found' && result.book.source).toBe('google_books');
  });

  it('pasa a la segunda fuente si la primera no lo tiene', async () => {
    const { fetcher } = fakeFetcher({ openLibrary: olNotFound, google: googleSample });
    const result = await lookupBook(isbn, { fetcher });
    expect(result.status === 'found' && result.book.source).toBe('google_books');
  });

  it('es "no encontrado" si una fuente respondió y la otra tiene la cuota agotada', async () => {
    const { fetcher } = fakeFetcher({ openLibrary: olNotFound, google: new HttpError('server', 'cuota', 429) });
    expect(await lookupBook(isbn, { fetcher })).toEqual({ status: 'not_found' });
  });

  it('es error de red si ninguna fuente respondió por falta de conexión', async () => {
    const offline = new HttpError('network', 'sin conexión');
    const { fetcher } = fakeFetcher({ openLibrary: offline, google: offline });
    expect(await lookupBook(isbn, { fetcher })).toEqual({ status: 'error', reason: 'network' });
  });

  it('es error de servidor si ambas fuentes fallaron por otra causa', async () => {
    const { fetcher } = fakeFetcher({
      openLibrary: new HttpError('server', 'caído', 503),
      google: new HttpError('server', 'cuota', 429),
    });
    expect(await lookupBook(isbn, { fetcher })).toEqual({ status: 'error', reason: 'server' });
  });
});

describe('bookToNewItem', () => {
  it('convierte el libro en un registro de tipo libro con el ISBN como código', () => {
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
