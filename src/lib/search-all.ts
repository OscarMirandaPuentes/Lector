// Search of the Add tab: the collection first, and then one catalog or all of them at once.
// The rows of the screen are pure functions. Tested in search-all.test.ts.

import type { SQLiteDatabase } from 'expo-sqlite';

import {
  CATALOG_NAME,
  catalogFailureOf,
  requireTmdbKey,
  searchCatalog,
  type CatalogFailure,
} from '@/lib/catalog';
import { listItems, type SavedRef } from '@/lib/db/items';
import { splitVolumes } from '@/lib/groups';
import { toIsbn13 } from '@/lib/isbn';
import { searchAniListAll } from '@/lib/lookup/anilist';
import { searchTmdbAll } from '@/lib/lookup/tmdb';
import { ITEM_TYPES, TYPE_PLURAL_LABEL } from '@/lib/tracking';
import type { Item, ItemType, NewItemInput } from '@/lib/types';

const COLLECTION_LIMIT = 20;
// Results of each section until the user asks for all of them.
export const SHOWN_PER_SECTION = 3;

export type SearchResult = {
  // In the order of the categories. Without the empty ones.
  sections: { type: ItemType; entries: NewItemInput[] }[];
  // A catalog that failed does not hide the results of the rest.
  failures: { types: ItemType[]; catalog: string; reason: CatalogFailure }[];
};

export const NO_RESULTS: SearchResult = { sections: [], failures: [] };

// The volumes of a manga that was found are not repeated under it.
export async function searchCollection(db: SQLiteDatabase, query: string, type: ItemType | null): Promise<Item[]> {
  const found = await listItems(db, { search: toIsbn13(query) ?? query, type, followSeries: true });
  return splitVolumes(found).entries.slice(0, COLLECTION_LIMIT);
}

// An ISBN that is already in the collection needs no request.
export function isKnownIsbn(query: string, items: Item[]): boolean {
  const isbn = toIsbn13(query);
  return isbn !== null && items.some((item) => item.barcode === isbn);
}

type Answer<T> = { ok: true; value: T } | { ok: false; reason: CatalogFailure };

function settle<T>(request: Promise<T>): Promise<Answer<T>> {
  return request.then(
    (value) => ({ ok: true, value }),
    (error: unknown) => ({ ok: false, reason: catalogFailureOf(error) }),
  );
}

// Without a type, asks every catalog at the same time: one request for each one. An ISBN is always a book.
export async function searchCatalogs(query: string, type: ItemType | null): Promise<SearchResult> {
  const only = type ?? (toIsbn13(query) ? 'book' : null);
  if (only) return collect([{ types: [only], result: await searchCatalog(only, query) }]);

  const [books, games, aniList, tmdb] = await Promise.all([
    searchCatalog('book', query),
    searchCatalog('game', query),
    settle(searchAniListAll(query)),
    settle(requireTmdbKey().then((key) => searchTmdbAll(query, key))),
  ]);
  // Japanese animation is in both. The one of AniList is the one that can be grouped by seasons.
  const hasAnime = aniList.ok && aniList.value.some((entry) => entry.type === 'anime');
  return collect([
    { types: ['book'], result: books },
    { types: ['game'], result: games },
    { types: ['anime', 'manga'], result: aniList.ok ? { ok: true, entries: aniList.value } : aniList },
    {
      types: ['series', 'movie'],
      result: tmdb.ok
        ? { ok: true, entries: tmdb.value.filter(({ isAnime }) => !(isAnime && hasAnime)).map(({ entry }) => entry) }
        : tmdb,
    },
  ]);
}

function collect(
  answers: { types: ItemType[]; result: Awaited<ReturnType<typeof searchCatalog>> }[],
): SearchResult {
  const entries = answers.flatMap(({ result }) => (result.ok ? result.entries : []));
  return {
    sections: ITEM_TYPES.map((type) => ({ type, entries: entries.filter((entry) => entry.type === type) })).filter(
      (section) => section.entries.length > 0,
    ),
    failures: answers.flatMap(({ types, result }) =>
      result.ok ? [] : [{ types, catalog: CATALOG_NAME[types[0]], reason: result.reason }],
    ),
  };
}

// Movies and series of TMDB can have the same number, so the type is part of the key.
export function entryKey(entry: Pick<NewItemInput, 'type' | 'source' | 'sourceId'>): string {
  return `${entry.type}-${entry.source}-${entry.sourceId}`;
}

export type SavedIndex = ReadonlyMap<string, string>;

// What is already in the collection, to mark it in the results.
export function indexSaved(refs: SavedRef[]): SavedIndex {
  return new Map(
    refs.flatMap((ref) => [
      ...(ref.sourceId ? [[entryKey(ref), ref.id] as const] : []),
      ...(ref.barcode ? [[ref.barcode, ref.id] as const] : []),
    ]),
  );
}

export function savedIdOf(entry: NewItemInput, saved: SavedIndex): string | null {
  return (entry.barcode && saved.get(entry.barcode)) || saved.get(entryKey(entry)) || null;
}

export type SectionId = 'collection' | ItemType;

export type ResultRow = { key: string } & (
  | { kind: 'header'; title: string }
  | { kind: 'item'; item: Item }
  | { kind: 'entry'; entry: NewItemInput; isSaved: boolean }
  | { kind: 'more'; section: SectionId; count: number }
  | { kind: 'failure'; title: string; catalog: string; reason: CatalogFailure }
);

type RowsInput = {
  items: Item[];
  // Null while the catalogs have not answered.
  result: SearchResult | null;
  saved: SavedIndex;
  // Sections that show everything.
  expanded: SectionId[];
};

export function buildRows({ items, result, saved, expanded }: RowsInput): ResultRow[] {
  const section = (id: SectionId, title: string, rows: ResultRow[]): ResultRow[] => {
    if (rows.length === 0) return [];
    const isCut = rows.length > SHOWN_PER_SECTION && !expanded.includes(id);
    return [
      { kind: 'header', key: `header-${id}`, title },
      ...(isCut ? rows.slice(0, SHOWN_PER_SECTION) : rows),
      ...(isCut ? [{ kind: 'more', key: `more-${id}`, section: id, count: rows.length } as const] : []),
    ];
  };
  return [
    ...section(
      'collection',
      'In your collection',
      items.map((item) => ({ kind: 'item', key: item.id, item })),
    ),
    ...(result?.sections ?? []).flatMap(({ type, entries }) =>
      section(
        type,
        TYPE_PLURAL_LABEL[type],
        entries.map((entry) => ({
          kind: 'entry',
          key: entryKey(entry),
          entry,
          isSaved: savedIdOf(entry, saved) !== null,
        })),
      ),
    ),
    ...(result?.failures ?? []).map(({ types, catalog, reason }): ResultRow => {
      const [first, ...rest] = types.map((type) => TYPE_PLURAL_LABEL[type]);
      const title = [first, ...rest.map((label) => label.toLowerCase())].join(' and ');
      return { kind: 'failure', key: `failure-${types[0]}`, title, catalog, reason };
    }),
  ];
}
