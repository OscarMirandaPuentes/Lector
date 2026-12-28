// In-memory database for tests: Node's built-in SQLite behind the expo-sqlite methods that the app uses.

import type { SQLiteDatabase } from 'expo-sqlite';

import { migrateDbIfNeeded } from '@/lib/db/migrations';

type Statement = { all: (...params: unknown[]) => unknown[]; run: (...params: unknown[]) => unknown };
type NodeDatabase = { exec: (sql: string) => void; prepare: (sql: string) => Statement };
const { DatabaseSync } = jest.requireActual<{ DatabaseSync: new (path: string) => NodeDatabase }>('node:sqlite');

function openDatabase(): SQLiteDatabase {
  const node = new DatabaseSync(':memory:');
  const adapter = {
    execAsync: async (sql: string) => node.exec(sql),
    runAsync: async (sql: string, params: unknown[] = []) => node.prepare(sql).run(...params),
    getAllAsync: async (sql: string, params: unknown[] = []) => node.prepare(sql).all(...params),
    getFirstAsync: async (sql: string, params: unknown[] = []) => node.prepare(sql).all(...params)[0] ?? null,
    withTransactionAsync: async (task: () => Promise<void>) => {
      node.exec('BEGIN');
      try {
        await task();
        node.exec('COMMIT');
      } catch (error) {
        node.exec('ROLLBACK');
        throw error;
      }
    },
  };
  return adapter as unknown as SQLiteDatabase;
}

export async function openMigrated(): Promise<SQLiteDatabase> {
  const db = openDatabase();
  await migrateDbIfNeeded(db);
  return db;
}
