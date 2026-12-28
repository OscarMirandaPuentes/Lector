// Migraciones numeradas de la base local (PRAGMA user_version).
// Regla: una migración ya aplicada no se edita nunca; los cambios van en una migración nueva al final.

import type { SQLiteDatabase } from 'expo-sqlite';

export const DATABASE_NAME = 'lector.db';

const MIGRATIONS: string[] = [
  // 1: tabla de registros de la colección.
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
