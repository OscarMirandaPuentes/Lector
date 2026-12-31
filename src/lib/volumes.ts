// The volumes of a manga: books that share a group with it. A new volume finds its manga by its name, and the user
// can also mark the ones they own by number. The rules are pure functions, tested in volumes.test.ts.

import type { SQLiteDatabase } from 'expo-sqlite';

import { GOOGLE_BOOKS_API_KEY } from '@/lib/config';
import { applyImport, getItemById, insertItem, listItems, softDeleteItem, updateItem } from '@/lib/db/items';
import { isSeparated } from '@/lib/groups';
import { toProposal, type GroupProposal } from '@/lib/import/group-proposal';
import type { ImportPlan, ImportUpdate } from '@/lib/import/plan';
import { fetchAniListCounts } from '@/lib/lookup/anilist';
import { searchCovers, type FoundCover } from '@/lib/lookup/books';
import { numberVolumes, parseVolume, seriesKeys } from '@/lib/series';
import { titleKey, titleWords } from '@/lib/text';
import type { Item, ItemPatch, NewItemInput, PhysicalFormat } from '@/lib/types';

export const MAX_VOLUMES = 999;

type Group = { groupId: string; groupTitle: string };

// Every phone finds the same id for the same series.
const volumesGroupId = (name: string) => `volumes:${titleKey(name)}`;

// The groups that exist, by each name that a new volume of theirs could have.
function indexGroups(items: Item[]): Map<string, Group> {
  const groups = new Map<string, Group>();
  for (const item of items) {
    if (!item.groupId || isSeparated(item)) continue;
    const isNamed = item.type === 'manga' || parseVolume(item.title, item.subtitle).volume !== null;
    const group = { groupId: item.groupId, groupTitle: item.groupTitle ?? item.title };
    for (const key of [titleKey(group.groupTitle), ...(isNamed ? seriesKeys(item) : [])]) {
      if (key && !groups.has(key)) groups.set(key, group);
    }
  }
  return groups;
}

// Initials and particles say nothing about who the author is.
function shareCreator(a: Item, b: Item): boolean {
  const wordsOf = (item: Item) => item.creators.flatMap((name) => titleWords(name).map(({ key }) => key)).filter((key) => key.length > 2);
  const words = new Set(wordsOf(a));
  return wordsOf(b).some((word) => words.has(word));
}

// Puts each loose book with its manga or with the other volumes of its series, only when the names are equal.
// "items" are the active books and manga.
export function proposeVolumes(items: Item[]): GroupProposal {
  const groups = indexGroups(items);
  const series = new Map<string, Item>();
  for (const item of items) {
    if (item.type !== 'manga' || isSeparated(item)) continue;
    for (const key of seriesKeys(item)) if (!series.has(key)) series.set(key, item);
  }

  const loose = items.flatMap((item) => {
    if (item.type !== 'book' || item.groupId !== null) return [];
    const parsed = parseVolume(item.title, item.subtitle);
    // "Mob Psycho 100" is the name of a manga, and not its volume 100.
    const isWholeName = series.has(titleKey(item.title)) && titleKey(parsed.name) !== titleKey(item.title);
    const { name, volume } = isWholeName ? { name: item.title, volume: null } : parsed;
    const key = titleKey(name);
    const manga = series.get(key);
    // Without a number it could be anything with the same name, so the author has to be the same too.
    return key && (volume !== null || (manga && shareCreator(manga, item))) ? [{ item, name, key, volume, manga }] : [];
  });

  for (const { name, key, manga } of loose) {
    if (groups.has(key)) continue;
    if (manga) {
      const group = { groupId: volumesGroupId(manga.title), groupTitle: manga.title };
      for (const other of seriesKeys(manga)) if (!groups.has(other)) groups.set(other, group);
    } else if (loose.filter((other) => other.key === key).length > 1) {
      groups.set(key, { groupId: volumesGroupId(name), groupTitle: name });
    }
  }

  const updates: ImportUpdate[] = loose.flatMap(({ item, key, volume }) => {
    const group = groups.get(key);
    return group ? [{ item, patch: { ...group, volume } }] : [];
  });

  // The manga joins its volumes. A group takes only one by itself: a novel can have the same name.
  const withBooks = new Set([...items.filter((item) => item.type === 'book').map((item) => item.groupId), ...updates.map(({ patch }) => patch.groupId)]);
  const withManga = new Set(items.filter((item) => item.type === 'manga').map((item) => item.groupId));
  for (const item of items) {
    if (item.type !== 'manga' || item.groupId !== null) continue;
    const group = seriesKeys(item).map((key) => groups.get(key)).find(Boolean);
    if (!group || !withBooks.has(group.groupId) || withManga.has(group.groupId)) continue;
    withManga.add(group.groupId);
    updates.push({ item, patch: { ...group } });
  }

  // Volumes that the user grouped by hand before the app kept their number.
  for (const groupId of new Set(items.filter((item) => !isSeparated(item)).flatMap((item) => item.groupId ?? []))) {
    const members = items.filter((item) => item.groupId === groupId);
    for (const [id, volume] of numberVolumes(members)) {
      updates.push(...members.filter((item) => item.id === id).map((item) => ({ item, patch: { groupId, volume } })));
    }
  }
  return toProposal(items, updates);
}

// A volume that was marked by hand and has no ISBN yet: the same book, now with its data.
export function findPlaceholder(items: Item[], entry: NewItemInput): Item | null {
  const { name, volume } = parseVolume(entry.title, entry.subtitle);
  const group = volume === null ? undefined : indexGroups(items).get(titleKey(name));
  if (!group) return null;
  return (
    items.find(
      (item) =>
        item.type === 'book' && item.groupId === group.groupId && item.volume === volume && item.source === 'manual' && !item.barcode,
    ) ?? null
  );
}

const FILLED = [
  'barcode', 'subtitle', 'creators', 'publisher', 'releaseYear', 'pageCount', 'language', 'description', 'coverUrl',
  'physical', 'status', 'progress', 'startedAt', 'finishedAt',
] as const satisfies (keyof ItemPatch)[];

const isEmpty = (value: unknown) => value === null || value === undefined || (Array.isArray(value) && value.length === 0);

// Only what is empty, so nothing that the user wrote is lost. "previous" undoes it.
export function fillPatch(item: Item, entry: NewItemInput): { patch: ItemPatch; previous: ItemPatch } {
  const keys = FILLED.filter((key) => isEmpty(item[key]) && !isEmpty(entry[key]));
  const pick = (from: Item | NewItemInput): ItemPatch => ({
    ...Object.fromEntries(keys.map((key) => [key, from[key]])),
    source: from.source,
    sourceId: from.sourceId ?? null,
  });
  return { patch: pick(entry), previous: pick(item) };
}

export type VolumeRow = { key: string; volume: number | null; item: Item | null };

// One row per number, with the books that the user has and the ones they do not. Without a total there is one more
// row after the last one, to add the next volume. The books without a number go at the end.
export function listVolumes(books: Item[], total: number | null): VolumeRow[] {
  const highest = Math.max(0, ...books.map((book) => book.volume ?? 0));
  const last = Math.min(Math.max(total ?? highest + 1, highest), MAX_VOLUMES);
  const rowOf = (item: Item): VolumeRow => ({ key: item.id, volume: item.volume, item });
  const numbered = Array.from({ length: last }, (_, index) => index + 1).flatMap((volume) => {
    const own = books.filter((book) => book.volume === volume);
    return own.length > 0 ? own.map(rowOf) : [{ key: `missing-${volume}`, volume, item: null }];
  });
  // A volume 0 exists in some series.
  return [
    ...books.filter((book) => book.volume === 0).map(rowOf),
    ...numbered,
    ...books.filter((book) => book.volume === null).map(rowOf),
  ];
}

// "4, 7-9": the numbers that the user does not have, up to the total or to their last volume. Null if there are none.
export function describeMissing(books: Item[], total: number | null): string | null {
  const owned = new Set(books.map((book) => book.volume));
  const last = Math.min(Math.max(total ?? 0, ...books.map((book) => book.volume ?? 0)), MAX_VOLUMES);
  const ranges: [number, number][] = [];
  for (let volume = 1; volume <= last; volume++) {
    if (owned.has(volume)) continue;
    const range = ranges.at(-1);
    if (range?.[1] === volume - 1) range[1] = volume;
    else ranges.push([volume, volume]);
  }
  return ranges.length === 0 ? null : ranges.map(([from, to]) => (from === to ? from : `${from}-${to}`)).join(', ');
}

// The format of the last volume, to propose the same one for the next ones. Null: that volume is not physical.
export function lastFormat(books: Item[]): PhysicalFormat | null {
  const last = books.reduce<Item | null>((found, book) => ((book.volume ?? -1) > (found?.volume ?? -1) ? book : found), null);
  return last?.physical[0] ?? null;
}

// Changes to mark some numbers as owned. "books" are the volumes that the user already has.
export function planVolumes(manga: Item, books: Item[], numbers: number[], format: PhysicalFormat | null): ImportPlan {
  const isGrouped = manga.groupId !== null && !isSeparated(manga);
  const groupId = isGrouped && manga.groupId ? manga.groupId : volumesGroupId(manga.title);
  const groupTitle = (isGrouped && manga.groupTitle) || manga.title;
  const numbered = books.filter((book) => book.volume !== null).sort((a, b) => (b.volume ?? 0) - (a.volume ?? 0));
  // The edition that the user has may have a translated name.
  const named = numbered.map((book) => parseVolume(book.title, book.subtitle)).find(({ volume }) => volume !== null);
  const owned = new Set(books.map((book) => book.volume));
  return {
    add: numbers
      .filter((volume) => !owned.has(volume))
      .map((volume) => ({
        type: 'book',
        barcode: null,
        title: `${named?.name ?? manga.title} ${volume}`,
        creators: manga.creators,
        publisher: numbered.find((book) => book.publisher)?.publisher ?? null,
        physical: format ? [format] : [],
        source: 'manual',
        groupId,
        groupTitle,
        groupCoverUrl: isGrouped ? manga.groupCoverUrl : null,
        volume,
      })),
    update: isGrouped ? [] : [{ item: manga, patch: { groupId, groupTitle } }],
    unchanged: 0,
    deleted: 0,
  };
}

// The cover is a photo of the user, and not one from the internet.
const hasPhoto = ({ coverUrl }: Item) => coverUrl?.startsWith('file:') ?? false;

// The volumes of a range to photograph, by number. The ones that already have a photo are left out, so a row that was
// interrupted goes on where it stopped.
export function volumesToPhoto(books: Item[], first: number, last: number): Item[] {
  return books
    .filter((book) => book.volume !== null && book.volume >= first && book.volume <= last && !hasPhoto(book))
    .sort((a, b) => (a.volume ?? 0) - (b.volume ?? 0));
}

// True if deleting the volume would lose something that the user wrote or scanned.
export function hasOwnData(book: Item): boolean {
  const { barcode, status, rating, notes, progress, startedAt, finishedAt } = book;
  const isWritten = [barcode, status, rating, notes, progress, startedAt, finishedAt].some((value) => value !== null);
  return isWritten || hasPhoto(book);
}

export async function listSeriesItems(db: SQLiteDatabase): Promise<Item[]> {
  return (await Promise.all([listItems(db, { type: 'manga' }), listItems(db, { type: 'book' })])).flat();
}

// Puts a book or a manga in the group of its series, with the other volumes that have none yet.
// "group" is the title of the group, or null if it is alone.
export async function groupVolumes(db: SQLiteDatabase, item: Item): Promise<{ item: Item; group: string | null }> {
  const { groups, updates } = proposeVolumes(await listSeriesItems(db));
  const groupId = updates.find((update) => update.item.id === item.id)?.patch.groupId;
  const group = groups.find(({ id }) => id === groupId);
  if (!group) return { item, group: null };
  const update = updates.filter(({ patch }) => patch.groupId === groupId);
  await applyImport(db, { add: [], update, unchanged: 0, deleted: 0 });
  return { item: (await getItemById(db, item.id)) ?? item, group: group.title };
}

// previous: what a volume had before the book filled it in. Null if the book is new.
export type SavedVolume = { item: Item; group: string | null; previous: ItemPatch | null };

// Saves something new. A book or a manga also goes to the group of its series.
export async function saveInSeries(db: SQLiteDatabase, entry: NewItemInput): Promise<SavedVolume> {
  if (entry.type !== 'book' && entry.type !== 'manga') {
    return { item: await insertItem(db, entry), group: null, previous: null };
  }
  const placeholder = entry.type === 'book' ? findPlaceholder(await listSeriesItems(db), entry) : null;
  if (placeholder) {
    const { patch, previous } = fillPatch(placeholder, entry);
    const item = (await updateItem(db, placeholder.id, patch)) ?? placeholder;
    return { item, group: placeholder.groupTitle, previous };
  }
  const item = await insertItem(db, entry);
  // The item is already saved: without its group it can be found later in Settings > Group volumes.
  const grouped = await groupVolumes(db, item).catch(() => ({ item, group: null }));
  return { ...grouped, previous: null };
}

export async function undoSave(db: SQLiteDatabase, { item, previous }: Pick<SavedVolume, 'item' | 'previous'>): Promise<void> {
  if (previous) await updateItem(db, item.id, previous);
  else await softDeleteItem(db, item.id);
}

// Covers by number for the volumes of a series, from the books whose name is exactly one of these.
export function matchCovers(found: FoundCover[], names: string[]): Map<number, string> {
  const wanted = new Set(names.map(titleKey));
  const covers = new Map<number, string>();
  for (const { title, subtitle, coverUrl } of found) {
    const { name, volume } = parseVolume(title, subtitle);
    if (volume !== null && wanted.has(titleKey(name)) && !covers.has(volume)) covers.set(volume, coverUrl);
  }
  return covers;
}

const withoutCover = (books: Item[]) => books.filter((book) => book.volume !== null && !book.coverUrl);

// Covers by number, from Google Books and Open Library. Fails only if none of them answered.
export async function searchVolumeCovers(manga: Item, books: Item[]): Promise<Map<number, string>> {
  // The name of the edition that the user has goes first, and then the ones of the manga.
  const own = withoutCover(books).map((book) => parseVolume(book.title, book.subtitle).name);
  const names = [own[0], manga.title, manga.subtitle].filter((name): name is string => Boolean(name));
  const searches = names.filter((name, index) => names.findIndex((other) => titleKey(other) === titleKey(name)) === index);
  const author = manga.creators[0]?.split(' ').at(-1) ?? null;
  const results = await Promise.allSettled(searches.map((name) => searchCovers(name, author, { apiKey: GOOGLE_BOOKS_API_KEY })));
  const failure = results.find((result) => result.status === 'rejected');
  if (failure && results.every((result) => result.status === 'rejected')) throw failure.reason;
  return matchCovers(results.flatMap((result) => (result.status === 'fulfilled' ? result.value : [])), names);
}

// Gives its cover to each volume that has none.
export function coverPatches(books: Item[], covers: ReadonlyMap<number, string>): ImportUpdate[] {
  return withoutCover(books).flatMap((item) => {
    const coverUrl = covers.get(item.volume ?? 0);
    return coverUrl ? [{ item, patch: { coverUrl } }] : [];
  });
}

// AniList only knows the total of a finished manga, and the ones added before the app kept it have none.
export async function updateVolumesTotal(db: SQLiteDatabase, manga: Item): Promise<Item> {
  if (manga.volumesTotal !== null || manga.source !== 'anilist' || !manga.sourceId) return manga;
  const { volumes } = await fetchAniListCounts(manga.sourceId);
  return (volumes !== null && (await updateItem(db, manga.id, { volumesTotal: volumes }))) || manga;
}
