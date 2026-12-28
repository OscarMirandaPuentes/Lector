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
