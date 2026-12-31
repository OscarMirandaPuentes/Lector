import { openMigrated } from '@/lib/__fixtures__/database';
import { makeItem } from '@/lib/__fixtures__/item';
import { registerBook } from '@/lib/books';
import { getItemById, insertItem, listGroup, listItems, updateItem } from '@/lib/db/items';
import { leavePatch } from '@/lib/groups';
import { planGroups } from '@/lib/import/group-proposal';
import type { BookLookupResult } from '@/lib/lookup/books';
import type { Item, NewItemInput } from '@/lib/types';

import {
  coverPatches,
  describeMissing,
  groupVolumes,
  hasOwnData,
  lastFormat,
  listVolumes,
  matchCovers,
  planVolumes,
  proposeVolumes,
  saveInSeries,
  undoSave,
  volumesToPhoto,
} from './volumes';

jest.mock('expo-crypto', () => {
  let next = 0;
  return { randomUUID: () => `id-${++next}` };
});
jest.mock('expo-secure-store', () => ({}));

const book = (title: string, overrides: Partial<Item> = {}) => makeItem({ id: title, title, ...overrides });
const manga = (title: string, overrides: Partial<Item> = {}) => makeItem({ id: `manga ${title}`, type: 'manga', title, ...overrides });
const groupsOf = (items: Item[]) =>
  proposeVolumes(items).groups.map((group) => [group.id, group.items.map((item) => item.volume ?? item.title)]);

describe('proposeVolumes', () => {
  it('puts the volumes with their manga, by any of its names', () => {
    const titan = manga('Shingeki no Kyojin', { subtitle: 'Attack on Titan' });
    const items = [
      book('Dimension W, Vol. 2'), book('DIMENSION W 01'), manga('Dimension W'), titan, book('Attack on Titan 19'),
      book('Fahrenheit 451'), book('Dune'),
    ];
    expect(groupsOf(items)).toEqual([
      ['volumes:dimensionw', ['Dimension W', 1, 2]],
      ['volumes:shingekinokyojin', ['Shingeki no Kyojin', 19]],
    ]);
  });

  it('never groups by similarity', () => {
    const items = [manga('Attack on Titan'), book('Attack on Titan: Before the Fall 6'), book('Attack on Titan Omnibus 9')];
    expect(groupsOf(items)).toEqual([]);
  });

  it('groups two volumes without a manga, which can join them later', () => {
    const volumes = [book('Vagabond 1'), book('Vagabond 2')];
    expect(groupsOf(volumes.slice(1))).toEqual([]);
    const saved = proposeVolumes(volumes).updates.map(({ item, patch }) => ({ ...item, ...patch }));
    expect(saved.map((item) => item.groupId)).toEqual(['volumes:vagabond', 'volumes:vagabond']);
    expect(proposeVolumes(saved).updates).toEqual([]);
    expect(groupsOf([...saved, manga('Vagabond'), manga('Vagabond', { id: 'novel' })])).toEqual([
      ['volumes:vagabond', ['Vagabond', 1, 2]],
    ]);
  });

  it('needs the same author for a book without a number', () => {
    const series = manga('Mob Psycho 100', { creators: ['ONE Tomohiro'] });
    expect(groupsOf([series, book('Mob Psycho 100')])).toEqual([]);
    const [group] = proposeVolumes([series, book('Mob Psycho 100', { creators: ['Tomohiro, O.'] })]).groups;
    // The 100 is part of the name.
    expect(group.items.map((item) => item.volume)).toEqual([null, null]);
  });

  it('leaves alone what the user separated', () => {
    const [first, second] = [book('Vagabond 1'), book('Vagabond 2')];
    const separated = { ...first, ...leavePatch(first) };
    expect(groupsOf([separated, second])).toEqual([]);
    const series = manga('Vagabond');
    expect(groupsOf([{ ...series, ...leavePatch(series) }, second])).toEqual([]);
  });

  it('numbers the volumes that were grouped by hand, and keeps them if the user rejects the group', () => {
    const own = { groupId: 'manual:1', groupTitle: 'My Vagabond' };
    const items = [book('Vagabond 1', own), book('Vagabond 2', own), book('Vagabond 3')];
    const proposal = proposeVolumes(items);
    expect(proposal.groups).toMatchObject([{ id: 'manual:1', title: 'My Vagabond', items: [{ volume: 1 }, { volume: 2 }, { volume: 3 }] }]);
    expect(planGroups(proposal, new Set(['manual:1'])).update).toMatchObject([{ item: { id: 'Vagabond 3' }, patch: { groupId: 'own:Vagabond 3' } }]);
  });
});

describe('list of volumes', () => {
  const books = [book('a', { volume: 1 }), book('b', { volume: 3 }), book('c', { volume: 3 }), book('d')];
  const numbers = (total: number | null) => listVolumes(books, total).map(({ volume, item }) => [volume, item?.id ?? null]);

  it('has a row for each number, and the next one when the total is not known', () => {
    expect(numbers(4)).toEqual([[1, 'a'], [2, null], [3, 'b'], [3, 'c'], [4, null], [null, 'd']]);
    expect(numbers(null)).toEqual(numbers(4));
    // The user has more than the total says.
    expect(numbers(2)).toEqual([[1, 'a'], [2, null], [3, 'b'], [3, 'c'], [null, 'd']]);
    expect(listVolumes([], null)).toHaveLength(1);
  });

  it('describes the ones that are missing', () => {
    expect(describeMissing(books, 9)).toBe('2, 4-9');
    expect(describeMissing(books, null)).toBe('2');
    expect(describeMissing([books[0]], null)).toBeNull();
  });

  it('creates only the ones that the user does not have, with the name of their edition', () => {
    const series = manga('Shingeki no Kyojin', { creators: ['Hajime Isayama'] });
    const owned = [book('Ataque a los titanes 1', { volume: 1, publisher: 'Panini' })];
    const plan = planVolumes(series, owned, [1, 2], 'paperback');
    expect(plan.add).toMatchObject([
      { type: 'book', title: 'Ataque a los titanes 2', volume: 2, publisher: 'Panini', physical: ['paperback'], creators: ['Hajime Isayama'], groupId: 'volumes:shingekinokyojin' },
    ]);
    expect(plan.update).toEqual([{ item: series, patch: { groupId: 'volumes:shingekinokyojin', groupTitle: 'Shingeki no Kyojin' } }]);
    const grouped = { ...series, groupId: 'manual:1', groupTitle: 'Titanes', groupCoverUrl: 'g.jpg' };
    expect(planVolumes(grouped, [], [1], null)).toMatchObject({
      add: [{ title: 'Shingeki no Kyojin 1', physical: [], groupId: 'manual:1', groupTitle: 'Titanes', groupCoverUrl: 'g.jpg' }],
      update: [],
    });
  });

  it('proposes the format of the last volume', () => {
    const volume = (number: number | null, physical: Item['physical']) => book(`v${number}`, { volume: number, physical });
    expect(lastFormat([])).toBeNull();
    expect(lastFormat([volume(10, ['hardcover']), volume(2, ['paperback']), volume(null, ['print'])])).toBe('hardcover');
    expect(lastFormat([volume(1, ['paperback']), volume(2, [])])).toBeNull();
  });

  it('knows which ones have something to lose', () => {
    expect(hasOwnData(book('a', { coverUrl: 'https://example.com/a.jpg' }))).toBe(false);
    expect(hasOwnData(book('a', { coverUrl: 'file:///a.jpg' }))).toBe(true);
    expect(hasOwnData(book('a', { notes: 'Signed' }))).toBe(true);
  });

  it('photographs a range by number, without the ones that already have a photo', () => {
    const range = [
      book('ten', { volume: 10 }), book('two', { volume: 2, coverUrl: 'https://example.com/2.jpg' }),
      book('one', { volume: 1, coverUrl: 'file:///1.jpg' }), book('eleven', { volume: 11 }), book('none'),
    ];
    expect(volumesToPhoto(range, 1, 10).map(({ id }) => id)).toEqual(['two', 'ten']);
    expect(volumesToPhoto(range, 1, 1)).toEqual([]);
  });

  it('takes covers only from books with exactly the same name', () => {
    const found = [
      { title: 'Attack on Titan: Before the Fall 1', subtitle: null, coverUrl: 'other' },
      { title: 'Attack on Titan, Vol. 1', subtitle: null, coverUrl: 'one' },
      { title: 'Attack on Titan 1', subtitle: null, coverUrl: 'later' },
      { title: 'Attack on Titan', subtitle: 'Volume 3', coverUrl: 'three' },
      { title: 'Attack on Titan', subtitle: null, coverUrl: 'none' },
    ];
    const covers = matchCovers(found, ['Shingeki no Kyojin', 'Attack on Titan']);
    expect([...covers]).toEqual([[1, 'one'], [3, 'three']]);
    const withCover = book('x', { volume: 1, coverUrl: 'mine' });
    expect(coverPatches([withCover, ...books], covers).map(({ item, patch }) => [item.id, patch.coverUrl])).toEqual([
      ['a', 'one'], ['b', 'three'], ['c', 'three'],
    ]);
  });
});

describe('saving in a series', () => {
  const entry = (title: string, extra: Partial<NewItemInput> = {}): NewItemInput => ({
    type: 'book', barcode: null, title, source: 'google_books', sourceId: title, ...extra,
  });
  const series: NewItemInput = { type: 'manga', barcode: null, title: 'Dimension W', source: 'anilist', sourceId: '72279' };

  it('joins the manga when a volume is scanned, or the volumes when the manga is added', async () => {
    const db = await openMigrated();
    await saveInSeries(db, series);
    const lookup = async (): Promise<BookLookupResult> => ({
      status: 'found',
      book: {
        isbn13: '9780316272186', title: 'Dimension W, Vol. 1', subtitle: null, authors: [], publisher: null, year: null,
        pageCount: null, language: null, description: null, coverUrl: null, source: 'google_books', sourceId: 'x', raw: null,
      },
    });
    const outcome = await registerBook(db, '9780316272186', lookup);
    expect(outcome).toMatchObject({ kind: 'saved', group: 'Dimension W', previous: null, item: { volume: 1, groupId: 'volumes:dimensionw' } });
    expect(await listGroup(db, 'volumes:dimensionw')).toHaveLength(2);

    await saveInSeries(db, entry('Vagabond 1'));
    await saveInSeries(db, entry('Vagabond 2'));
    expect(await saveInSeries(db, { ...series, title: 'Vagabond', sourceId: '30656' })).toMatchObject({ group: 'Vagabond' });
    expect(await listGroup(db, 'volumes:vagabond')).toHaveLength(3);
    expect(await saveInSeries(db, entry('Dune'))).toMatchObject({ group: null, item: { groupId: null, volume: null } });
  });

  it('fills in a volume that was marked by hand, and can undo it', async () => {
    const db = await openMigrated();
    const { item } = await saveInSeries(db, series);
    const plan = planVolumes(item, [], [1], null);
    await updateItem(db, item.id, plan.update[0].patch);
    const placeholder = await insertItem(db, plan.add[0]);
    await updateItem(db, placeholder.id, { notes: 'Gift', coverUrl: 'mine' });

    const data = { barcode: '9780316272186', pageCount: 208, coverUrl: 'theirs', physical: ['print' as const] };
    const saved = await saveInSeries(db, entry('DIMENSION W 01', data));
    expect(saved).toMatchObject({ group: 'Dimension W', item: { id: placeholder.id, title: 'Dimension W 1' } });
    expect(await getItemById(db, placeholder.id)).toMatchObject({ barcode: '9780316272186', pageCount: 208, notes: 'Gift', coverUrl: 'mine', physical: ['print'], source: 'google_books' });
    expect(await listItems(db, { type: 'book' })).toHaveLength(1);

    await undoSave(db, saved);
    expect(await getItemById(db, placeholder.id)).toMatchObject({ barcode: null, pageCount: null, notes: 'Gift', physical: [], source: 'manual', sourceId: null, deletedAt: null });

    // Another edition of a volume that has its ISBN is another book.
    await saveInSeries(db, entry('Dimension W 1', data));
    const other = await saveInSeries(db, entry('Dimension W, Vol. 1', { barcode: '9780316397780' }));
    expect(other).toMatchObject({ previous: null, item: { volume: 1 } });
    await undoSave(db, other);
    expect(await listItems(db, { type: 'book' })).toHaveLength(1);
  });

  it('finds the loose volumes of a manga', async () => {
    const db = await openMigrated();
    await insertItem(db, entry('Dimension W 2'));
    const added = await insertItem(db, series);
    expect(await groupVolumes(db, added)).toMatchObject({ group: 'Dimension W', item: { groupId: 'volumes:dimensionw' } });
    expect(await groupVolumes(db, await insertItem(db, { ...series, title: 'Akira', sourceId: '1' }))).toMatchObject({ group: null });
  });
});
