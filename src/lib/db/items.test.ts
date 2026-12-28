// Runs the real migrations and queries on Node's built-in SQLite (see __fixtures__/database.ts).

import { openMigrated } from '@/lib/__fixtures__/database';
import { makeItem } from '@/lib/__fixtures__/item';

import {
  countActiveByType,
  eraseAllItems,
  exportAllItems,
  findActiveByBarcode,
  getItemById,
  importItems,
  insertItem,
  listItems,
  softDeleteItem,
  updateItem,
} from './items';
import { migrateDbIfNeeded } from './migrations';

jest.mock('expo-crypto', () => {
  let next = 0;
  return { randomUUID: () => `id-${++next}` };
});

describe('migrations', () => {
  it('keeps the books of a version 1 database and marks them as owned', async () => {
    const db = await openMigrated();
    // Goes back to version 1: removes what the later migrations added.
    await db.execAsync('DROP INDEX ux_items_active_source');
    for (const column of [
      'status', 'format', 'progress', 'progress_total', 'rating', 'started_at', 'finished_at', 'owned', 'fetched_at',
      'group_id', 'group_title', 'steam_app_id', 'achievements', 'achievements_total',
    ]) {
      await db.execAsync(`ALTER TABLE items DROP COLUMN ${column}`);
    }
    await db.execAsync(`PRAGMA user_version = 1;
      INSERT INTO items (id, type, barcode, title, source, created_at, updated_at)
      VALUES ('old', 'book', '9780307474728', 'Dune', 'manual', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z')`);

    await migrateDbIfNeeded(db);
    expect(await getItemById(db, 'old')).toEqual(makeItem({ id: 'old', barcode: '9780307474728', title: 'Dune' }));
  });
});

describe('items', () => {
  it('stores and reads back every tracking field', async () => {
    const db = await openMigrated();
    const saved = await insertItem(db, {
      type: 'anime',
      barcode: null,
      title: 'Angel Beats!',
      source: 'anilist',
      sourceId: '6547',
      status: 'in_progress',
      format: 'tv',
      progress: 5,
      progressTotal: 13,
      rating: 100,
      startedAt: '2017-08-15',
      finishedAt: '2017-08-25',
      owned: false,
      groupId: 'anilist:6547',
      groupTitle: 'Angel Beats!',
      steamAppId: '620',
      achievements: 12,
      achievementsTotal: 50,
    });
    expect(await getItemById(db, saved.id)).toEqual(saved);

    await updateItem(db, saved.id, { status: 'completed', progress: 13, owned: true, achievements: 13 });
    expect(await getItemById(db, saved.id)).toMatchObject({ status: 'completed', progress: 13, owned: true, rating: 100, achievements: 13, achievementsTotal: 50 });
  });

  it('filters by type, status and text', async () => {
    const db = await openMigrated();
    await insertItem(db, { type: 'game', barcode: null, title: 'Pokémon', source: 'manual', status: 'completed' });
    await insertItem(db, { type: 'game', barcode: null, title: '100% Orange Juice', source: 'manual' });
    const movie = await insertItem(db, { type: 'movie', barcode: null, title: 'Alien', source: 'manual' });
    const titles = async (filter: Parameters<typeof listItems>[1]) => (await listItems(db, filter)).map((i) => i.title);

    expect(await titles({})).toHaveLength(3);
    expect(await titles({ type: 'game', status: 'completed' })).toEqual(['Pokémon']);
    expect(await titles({ type: 'game', status: 'none' })).toEqual(['100% Orange Juice']);
    expect(await titles({ search: 'pokemon' })).toEqual(['Pokémon']);
    expect(await titles({ search: '100%' })).toEqual(['100% Orange Juice']);

    await softDeleteItem(db, movie.id);
    expect(await countActiveByType(db)).toEqual({ book: 0, game: 2, anime: 0, manga: 0, series: 0, movie: 0 });
  });

  it('rejects a second active item with the same source entry, except after deleting the first', async () => {
    const db = await openMigrated();
    const game = { type: 'game', barcode: null, title: 'Portal 2', source: 'steam', sourceId: '620' } as const;
    const first = await insertItem(db, game);
    await expect(insertItem(db, game)).rejects.toThrow();
    await softDeleteItem(db, first.id);
    await expect(insertItem(db, game)).resolves.toMatchObject({ title: 'Portal 2' });
  });

  it('imports an export into an empty database, and changes nothing the second time', async () => {
    const source = await openMigrated();
    await insertItem(source, { type: 'book', barcode: '9780307474728', title: 'Dune', source: 'manual', rating: 90 });
    await insertItem(source, { type: 'game', barcode: null, title: 'Portal 2', source: 'steam', sourceId: '620' });
    const items = await exportAllItems(source);

    const target = await openMigrated();
    expect(await importItems(target, items)).toEqual({ inserted: 2, updated: 0, skipped: 0 });
    expect(await importItems(target, items)).toEqual({ inserted: 0, updated: 0, skipped: 0 });
    expect(await exportAllItems(target)).toEqual(items);
    expect(await findActiveByBarcode(target, '9780307474728')).toMatchObject({ rating: 90 });
  });

  it('can import the same backup again after erasing everything', async () => {
    const db = await openMigrated();
    const item = await insertItem(db, { type: 'game', barcode: null, title: 'Portal 2', source: 'steam', sourceId: '620' });
    const backup = await exportAllItems(db);

    await softDeleteItem(db, item.id);
    await eraseAllItems(db);
    expect(await exportAllItems(db)).toEqual([]);
    expect(await importItems(db, backup)).toEqual({ inserted: 1, updated: 0, skipped: 0 });
  });
});
