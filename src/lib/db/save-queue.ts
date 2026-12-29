// Saves the changes that the screens show at once, one after the other, so two quick changes never overwrite each other.
// There is one queue for the whole app: a screen can wait for what the previous one left pending.

import type { SQLiteDatabase } from 'expo-sqlite';

import { updateItem } from '@/lib/db/items';
import type { ItemPatch } from '@/lib/types';

let queue: Promise<unknown> = Promise.resolve();

// Rejects if this change could not be saved. The next ones are still saved.
export function queueUpdate(db: SQLiteDatabase, id: string, patch: ItemPatch): Promise<unknown> {
  const saved = queue.then(() => updateItem(db, id, patch));
  queue = saved.catch(() => {});
  return saved;
}

// Resolves when everything that was pending is saved.
export async function pendingSaves(): Promise<void> {
  await queue;
}
