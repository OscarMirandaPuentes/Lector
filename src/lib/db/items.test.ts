// Runs the real migrations and queries on Node's built-in SQLite (see __fixtures__/database.ts).

import { openMigrated } from '@/lib/__fixtures__/database';
import { makeItem } from '@/lib/__fixtures__/item';
import { convertOldPhysical } from '@/lib/physical';
import { convertOldCopies, convertOldPlatform, convertXboxText, PLATFORM_NAMES } from '@/lib/platforms';

import {
  clearCatalogCopies,
  eraseAllItems,
  exportAllItems,
  findActiveByBarcode,
  getEpisodesText,
  getItemById,
  getSeasonsText,
  importItems,
  insertItem,
  listItems,
  listSteamGames,
  restoreItems,
  saveEpisodesText,
  saveSeasonsText,
  softDeleteItem,
  softDeleteItems,
  updateItem,
} from './items';
import { migrateDbIfNeeded } from './migrations';

jest.mock('expo-crypto', () => {
  let next = 0;
  return { randomUUID: () => `id-${++next}` };
});

// Columns of migration 11, and of 10 and 11.
const DROP_COPIES = 'ALTER TABLE items DROP COLUMN physical_platforms; ALTER TABLE items DROP COLUMN season_finishes;';
const DROP_SEASONS = `ALTER TABLE items DROP COLUMN season_ratings; ALTER TABLE items DROP COLUMN seasons; ${DROP_COPIES}`;

describe('migrations', () => {
  it('keeps the books of a version 1 database and marks them as owned', async () => {
    const db = await openMigrated();
    // Goes back to version 1: removes what the later migrations added.
    await db.execAsync('DROP INDEX ux_items_active_source; DROP INDEX ix_items_group');
    for (const column of [
      'status', 'format', 'progress', 'progress_total', 'rating', 'started_at', 'finished_at', 'owned', 'fetched_at',
      'group_id', 'group_title', 'steam_app_id', 'achievements', 'achievements_total', 'platforms',
      'group_order', 'group_cover_url', 'volume', 'volumes_total', 'episodes', 'physical',
      'season_ratings', 'seasons', 'physical_platforms', 'season_finishes',
    ]) {
      await db.execAsync(`ALTER TABLE items DROP COLUMN ${column}`);
    }
    await db.execAsync(`PRAGMA user_version = 1;
      INSERT INTO items (id, type, barcode, title, source, created_at, updated_at)
      VALUES ('old', 'book', '9780307474728', 'Dune', 'manual', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z')`);

    await migrateDbIfNeeded(db);
    expect(await getItemById(db, 'old')).toEqual(
      makeItem({ id: 'old', barcode: '9780307474728', title: 'Dune', physical: ['print'] }),
    );
  });

  it('turns the platform text of a version 4 database into marks, like the import of an old file', async () => {
    const texts = [null, 'PC', ' ps4 ', 'Xbox', 'PS5, PC', ...Object.values(PLATFORM_NAMES).flat()];
    const origins = [
      { source: 'steam', steamAppId: null },
      { source: 'igdb', steamAppId: '620' },
      { source: 'manual', steamAppId: null },
    ] as const;
    const games = texts.flatMap((platform) =>
      origins.flatMap((origin) => [true, false].map((owned) => ({ ...origin, owned, platform, type: 'game' as const }))),
    );
    const old = [...games, { ...origins[2], owned: true, platform: 'PS4', type: 'book' as const }].map((fields, index) =>
      makeItem({ ...fields, id: String(index) }),
    );

    const db = await openMigrated();
    await db.execAsync(`ALTER TABLE items DROP COLUMN platforms; ALTER TABLE items DROP COLUMN group_order;
      ALTER TABLE items DROP COLUMN group_cover_url; DROP INDEX ix_items_group; ALTER TABLE items DROP COLUMN volume;
      ALTER TABLE items DROP COLUMN volumes_total; ALTER TABLE items DROP COLUMN episodes; ALTER TABLE items DROP COLUMN physical;
      ${DROP_SEASONS} PRAGMA user_version = 4;`);
    for (const item of old) {
      await db.runAsync(
        `INSERT INTO items (id, type, title, source, platform, steam_app_id, owned, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [item.id, item.type, item.title, item.source, item.platform, item.steamAppId, item.owned ? 1 : 0, item.createdAt, item.updatedAt],
      );
    }

    await migrateDbIfNeeded(db);
    for (const item of old) expect(await getItemById(db, item.id)).toEqual({ ...item, ...convertOldPlatform(item) });
  });

  it('marks the books with an ISBN of a version 8 database as printed, like the import of an old file', async () => {
    const db = await openMigrated();
    const old = [
      makeItem({ id: 'scanned', barcode: '9780307474728' }),
      makeItem({ id: 'by hand' }),
      makeItem({ id: 'borrowed', barcode: '9780441013593', owned: false }),
      makeItem({ id: 'game', type: 'game' }),
    ];
    await importItems(db, old);
    await db.execAsync(`ALTER TABLE items DROP COLUMN physical; ${DROP_SEASONS} PRAGMA user_version = 8;`);

    await migrateDbIfNeeded(db);
    for (const item of old) expect(await getItemById(db, item.id)).toEqual({ ...item, physical: convertOldPhysical(item) });
    expect(convertOldPhysical(old[0])).toEqual(['print']);
  });

  it('turns the text of Xbox of a version 9 database into a mark, like the import of an old file', async () => {
    const texts = [null, 'Steam Family', 'PS4', ' xbox one ', ...PLATFORM_NAMES.xbox];
    const marks = [[], ['steam'], ['steam', 'nintendo']] as const;
    const old = texts
      .flatMap((platform) => marks.flatMap((platforms) => [true, false].map((owned) => ({ platform, platforms: [...platforms], owned }))))
      .map((fields, index) => makeItem({ ...fields, id: String(index), type: 'game', status: 'completed', rating: 90 }));
    const db = await openMigrated();
    await importItems(db, old);
    await db.execAsync(`${DROP_SEASONS} PRAGMA user_version = 9;`);

    await migrateDbIfNeeded(db);
    for (const item of old) expect(await getItemById(db, item.id)).toEqual({ ...item, ...convertXboxText(item) });
    expect((await exportAllItems(db)).filter((item) => item.platforms.includes('xbox'))).toHaveLength((texts.length - 3) * marks.length);
  });

  it('puts the disc of a version 10 game in its only console, like the import of an old file', async () => {
    const marks = [[], ['steam'], ['playstation'], ['steam', 'nintendo'], ['steam', 'xbox'], ['playstation', 'xbox']] as const;
    const old = marks.flatMap((platforms, index) =>
      ([[], ['disc'], ['disc', 'cartridge']] as const).map((physical) =>
        makeItem({ id: `${index}-${physical.length}`, type: 'game', platforms: [...platforms], physical: [...physical] }),
      ),
    );
    old.push(makeItem({ id: 'movie', type: 'movie', physical: ['dvd'] }));
    const db = await openMigrated();
    await importItems(db, old);
    await db.execAsync(`${DROP_COPIES} PRAGMA user_version = 10;`);

    await migrateDbIfNeeded(db);
    for (const item of old) {
      expect(await getItemById(db, item.id)).toEqual({ ...item, physicalPlatforms: convertOldCopies(item) });
    }
    expect((await exportAllItems(db)).filter((item) => item.physicalPlatforms.length > 0)).toHaveLength(6);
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
      groupOrder: 2,
      groupCoverUrl: 'https://example.com/group.jpg',
      volume: 3,
      volumesTotal: 16,
      steamAppId: '620',
      achievements: 12,
      achievementsTotal: 50,
      platforms: ['steam', 'playstation'],
      platform: 'Xbox',
    });
    expect(await getItemById(db, saved.id)).toEqual(saved);

    await updateItem(db, saved.id, { groupOrder: 3, groupCoverUrl: null });
    expect(await getItemById(db, saved.id)).toMatchObject({ groupOrder: 3, groupCoverUrl: null, volume: 3, volumesTotal: 16, steamAppId: '620' });
    await updateItem(db, saved.id, { status: 'completed', progress: 13, owned: true, achievements: 13, platforms: ['nintendo'] });
    expect(await getItemById(db, saved.id)).toMatchObject({ status: 'completed', progress: 13, owned: true, rating: 100, achievements: 13, achievementsTotal: 50, platforms: ['nintendo'], platform: 'Xbox' });
  });

  it('stores the ratings of the seasons, and keeps the copies of the catalog out of the item', async () => {
    const db = await openMigrated();
    const seasonRatings = [{ season: 1, rating: 90 }];
    const series = await insertItem(db, { type: 'series', barcode: null, title: 'Dark', source: 'manual', seasonRatings });
    expect(await getItemById(db, series.id)).toEqual(series);
    await updateItem(db, series.id, { status: 'up_to_date', seasonRatings: [...seasonRatings, { season: 2, rating: 80 }] });
    const changed = await getItemById(db, series.id);
    expect(changed).toMatchObject({ status: 'up_to_date', seasonRatings: [{ season: 1, rating: 90 }, { season: 2, rating: 80 }] });

    await saveSeasonsText(db, series.id, 'seasons');
    await saveEpisodesText(db, series.id, 'episodes');
    expect(await getItemById(db, series.id)).toEqual(changed);
    expect([await getSeasonsText(db, series.id), await getEpisodesText(db, series.id)]).toEqual(['seasons', 'episodes']);
    await clearCatalogCopies(db, series.id);
    expect([await getSeasonsText(db, series.id), await getEpisodesText(db, series.id)]).toEqual([null, null]);
  });

  it('filters by type, status and text', async () => {
    const db = await openMigrated();
    await insertItem(db, { type: 'game', barcode: null, title: 'Pokémon', source: 'manual', status: 'completed' });
    await insertItem(db, { type: 'game', barcode: null, title: '100% Orange Juice', source: 'manual' });
    const movie = await insertItem(db, { type: 'movie', barcode: null, title: 'Alien', source: 'manual' });
    const titles = async (filter: Parameters<typeof listItems>[1]) => (await listItems(db, filter)).map((i) => i.title);

    expect(await titles({})).toHaveLength(3);
    expect(await titles({ type: 'game', status: 'completed' })).toEqual(['Pokémon']);
    expect(await titles({ type: 'game', limit: 1 })).toHaveLength(1);
    expect(await titles({ search: 'pokemon' })).toEqual(['Pokémon']);
    expect(await titles({ search: '100%' })).toEqual(['100% Orange Juice']);

    await softDeleteItem(db, movie.id);
    expect(await titles({})).toHaveLength(2);
  });

  it('finds the volumes of a manga with it, and not among the books', async () => {
    const db = await openMigrated();
    const add = (type: 'book' | 'manga', title: string, extra = {}) =>
      insertItem(db, { type, barcode: null, title, source: 'manual', groupId: 'g', ...extra });
    const manga = await add('manga', 'Dimension W');
    await add('book', 'Dimension W 1', { volume: 1 });
    await add('book', 'Dimension W 2', { volume: 2, status: 'in_progress' });
    await add('book', 'Dune', { groupId: 'saga' });
    await add('book', 'Emma', { groupId: null });
    const titles = async (filter: Parameters<typeof listItems>[1]) =>
      (await listItems(db, { ...filter, followSeries: true })).map((item) => item.title).sort();

    const series = ['Dimension W', 'Dimension W 1', 'Dimension W 2'];
    expect(await titles({ type: 'manga' })).toEqual(series);
    expect(await titles({ type: 'book' })).toEqual(['Dune', 'Emma']);
    expect(await titles({ type: 'manga', search: 'w 2' })).toEqual(['Dimension W 2']);
    // Home reads the volumes as books of their own.
    expect(await listItems(db, { status: 'in_progress' })).toHaveLength(1);

    await softDeleteItem(db, manga.id);
    expect(await titles({ type: 'book' })).toHaveLength(4);
  });

  it('deletes several items at once and brings them back', async () => {
    const db = await openMigrated();
    const add = (title: string, sourceId: string) =>
      insertItem(db, { type: 'game', barcode: null, title, source: 'steam', sourceId });
    const [hades, celeste, portal] = [await add('Hades', '1'), await add('Celeste', '2'), await add('Portal 2', '3')];
    const titles = async () => (await listItems(db)).map((item) => item.title).sort();

    await softDeleteItems(db, [hades.id, celeste.id]);
    expect(await titles()).toEqual(['Portal 2']);
    const deleted = await getItemById(db, hades.id);
    expect(deleted?.deletedAt).not.toBeNull();
    // The deletion is synced as a change.
    expect(deleted?.updatedAt).toBe(deleted?.deletedAt);

    await restoreItems(db, [hades.id, celeste.id]);
    expect(await titles()).toEqual(['Celeste', 'Hades', 'Portal 2']);

    // The same game was added again: nothing is restored, not even the others.
    await softDeleteItems(db, [celeste.id, portal.id]);
    await add('Portal 2', '3');
    await expect(restoreItems(db, [celeste.id, portal.id])).rejects.toThrow();
    expect(await titles()).toEqual(['Hades', 'Portal 2']);
  });

  it('finds the active games of some Steam apps, whatever their source is', async () => {
    const db = await openMigrated();
    const add = (title: string, extra: object) =>
      insertItem(db, { type: 'game', barcode: null, title, source: 'steam', ...extra } as const);
    await add('Hades', { sourceId: '1' });
    await add('Portal 2', { source: 'igdb', sourceId: '3', steamAppId: '2' });
    // The IGDB id of another game is not a Steam app.
    await add('Celeste', { source: 'igdb', sourceId: '1' });
    const deleted = await add('Balatro', { sourceId: '4' });
    await softDeleteItem(db, deleted.id);
    const found = await listSteamGames(db, ['1', '2', '4']);
    expect(found.map((item) => item.title).sort()).toEqual(['Hades', 'Portal 2']);
    expect(await listSteamGames(db, [])).toEqual([]);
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
