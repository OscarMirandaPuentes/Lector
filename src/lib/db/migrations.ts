// Numbered migrations of the local database (PRAGMA user_version).
// Rule: an applied migration is never edited; changes go in a new migration at the end.

import type { SQLiteDatabase } from 'expo-sqlite';

export const DATABASE_NAME = 'lector.db';

const MIGRATIONS: string[] = [
  // 1: table of collection items.
  `
  CREATE TABLE items (
    id TEXT PRIMARY KEY NOT NULL,
    type TEXT NOT NULL,
    barcode TEXT,
    title TEXT NOT NULL,
    subtitle TEXT,
    creators TEXT NOT NULL DEFAULT '[]',
    publisher TEXT,
    platform TEXT,
    release_year INTEGER,
    page_count INTEGER,
    language TEXT,
    description TEXT,
    cover_url TEXT,
    source TEXT NOT NULL,
    source_id TEXT,
    condition TEXT,
    notes TEXT,
    raw_json TEXT,
    search_text TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT
  );
  CREATE UNIQUE INDEX ux_items_active_barcode ON items (barcode)
    WHERE deleted_at IS NULL AND barcode IS NOT NULL;
  CREATE INDEX ix_items_list ON items (type, deleted_at, created_at);
  `,
  // 2: tracking for every hobby. Existing books stay owned. Books are left out of the source index
  // because their unique key is the barcode.
  `
  ALTER TABLE items ADD COLUMN status TEXT;
  ALTER TABLE items ADD COLUMN format TEXT;
  ALTER TABLE items ADD COLUMN progress INTEGER;
  ALTER TABLE items ADD COLUMN progress_total INTEGER;
  ALTER TABLE items ADD COLUMN rating INTEGER;
  ALTER TABLE items ADD COLUMN started_at TEXT;
  ALTER TABLE items ADD COLUMN finished_at TEXT;
  ALTER TABLE items ADD COLUMN owned INTEGER NOT NULL DEFAULT 1;
  ALTER TABLE items ADD COLUMN fetched_at TEXT;
  CREATE UNIQUE INDEX ux_items_active_source ON items (type, source, source_id)
    WHERE deleted_at IS NULL AND source_id IS NOT NULL AND type <> 'book';
  `,
  // 3: groups of related items, such as the seasons of an anime.
  `
  ALTER TABLE items ADD COLUMN group_id TEXT;
  ALTER TABLE items ADD COLUMN group_title TEXT;
  `,
  // 4: Steam achievements.
  `
  ALTER TABLE items ADD COLUMN steam_app_id TEXT;
  ALTER TABLE items ADD COLUMN achievements INTEGER;
  ALTER TABLE items ADD COLUMN achievements_total INTEGER;
  `,
  // 5: platforms where a game was bought, as a JSON list. The text of the owned games becomes a mark when it is
  // one of these names, like convertOldPlatform in lib/platforms.ts. updated_at stays: the user changed nothing.
  `
  ALTER TABLE items ADD COLUMN platforms TEXT NOT NULL DEFAULT '[]';
  UPDATE items SET platforms = '["playstation"]', platform = NULL
    WHERE type = 'game' AND owned = 1 AND upper(trim(platform)) IN (
    'PLAYSTATION', 'PLAYSTATION 1', 'PLAYSTATION 2', 'PLAYSTATION 3', 'PLAYSTATION 4', 'PLAYSTATION 5',
    'PLAYSTATION PORTABLE', 'PLAYSTATION VITA', 'PLAYSTATION VR', 'PLAYSTATION VR2', 'PS', 'PS1', 'PS2', 'PS3',
    'PS4', 'PS5', 'PSP', 'VITA', 'PS VITA', 'PSVR', 'PSVR2'
    );
  UPDATE items SET platforms = '["nintendo"]', platform = NULL
    WHERE type = 'game' AND owned = 1 AND upper(trim(platform)) IN (
    'NINTENDO', 'NINTENDO SWITCH', 'NINTENDO SWITCH 2', 'NINTENDO 3DS', 'NEW NINTENDO 3DS', 'NINTENDO DS',
    'NINTENDO DSI', 'NINTENDO GAMECUBE', 'NINTENDO 64', 'NINTENDO ENTERTAINMENT SYSTEM',
    'SUPER NINTENDO ENTERTAINMENT SYSTEM', 'WII', 'WII U', 'WIIU', 'GAME BOY', 'GAME BOY COLOR',
    'GAME BOY ADVANCE', 'SWITCH', 'SWITCH 2', '3DS', 'NEW 3DS', 'NDS', 'DS', 'NGC', 'GAMECUBE', 'N64', 'NES',
    'SNES', 'GB', 'GBC', 'GBA'
    );
  UPDATE items SET platforms = '["steam"]', platform = NULL
    WHERE type = 'game' AND owned = 1 AND upper(trim(platform)) = 'STEAM';
  UPDATE items SET
      platforms = CASE platforms WHEN '[]' THEN '["steam"]' ELSE '["steam",' || substr(platforms, 2) END,
      platform = CASE upper(trim(platform)) WHEN 'PC' THEN NULL ELSE platform END
    WHERE type = 'game' AND owned = 1 AND (source = 'steam' OR steam_app_id IS NOT NULL)
      AND platforms <> '["steam"]';
  `,
  // 6: order and cover of a group, chosen by the user.
  `
  ALTER TABLE items ADD COLUMN group_order INTEGER;
  ALTER TABLE items ADD COLUMN group_cover_url TEXT;
  `,
  // 7: volumes of a manga. The index finds the manga of each volume.
  `
  ALTER TABLE items ADD COLUMN volume INTEGER;
  ALTER TABLE items ADD COLUMN volumes_total INTEGER;
  CREATE INDEX ix_items_group ON items (group_id) WHERE group_id IS NOT NULL;
  `,
  // 8: list of episodes, as JSON (see lib/episodes.ts). Only in this phone: it is not exported.
  `
  ALTER TABLE items ADD COLUMN episodes TEXT;
  `,
  // 9: formats of the physical copies, as a JSON list. A book with an ISBN was most likely scanned, like
  // convertOldPhysical in lib/physical.ts. updated_at stays: the user changed nothing.
  `
  ALTER TABLE items ADD COLUMN physical TEXT NOT NULL DEFAULT '[]';
  UPDATE items SET physical = '["print"]' WHERE type = 'book' AND owned = 1 AND barcode IS NOT NULL;
  `,
  // 10: ratings of the seasons of a series, as a JSON list, and the copy of the seasons of the catalog (see
  // lib/seasons.ts), which is only in this phone. Xbox becomes a mark, like convertXboxText in lib/platforms.ts.
  `
  ALTER TABLE items ADD COLUMN season_ratings TEXT NOT NULL DEFAULT '[]';
  ALTER TABLE items ADD COLUMN seasons TEXT;
  UPDATE items SET
      platforms = CASE platforms WHEN '[]' THEN '["xbox"]' ELSE substr(platforms, 1, length(platforms) - 1) || ',"xbox"]' END,
      platform = NULL
    WHERE type = 'game' AND owned = 1 AND upper(trim(platform)) IN (
    'XBOX', 'XBOX 360', 'XBOX ONE', 'XBOX ONE S', 'XBOX ONE X', 'XBOX SERIES', 'XBOX SERIES X|S', 'XBOX SERIES X',
    'XBOX SERIES S', 'X360', 'XONE', 'SERIES X|S', 'SERIES X', 'SERIES S', 'XSX'
    );
  `,
  // 11: on which platforms the copy of a game is physical, and when each season of a series was finished, as JSON lists.
  // A game with one console has its disc or cartridge there, like convertOldCopies in lib/platforms.ts.
  `
  ALTER TABLE items ADD COLUMN physical_platforms TEXT NOT NULL DEFAULT '[]';
  ALTER TABLE items ADD COLUMN season_finishes TEXT NOT NULL DEFAULT '[]';
  UPDATE items SET physical_platforms = replace(platforms, '"steam",', '')
    WHERE type = 'game' AND physical <> '[]' AND platforms IN (
    '["playstation"]', '["nintendo"]', '["xbox"]',
    '["steam","playstation"]', '["steam","nintendo"]', '["steam","xbox"]'
    );
  `,
];

export async function migrateDbIfNeeded(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const currentVersion = row?.user_version ?? 0;

  for (let version = currentVersion; version < MIGRATIONS.length; version++) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[version]);
      await db.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
  }
}
