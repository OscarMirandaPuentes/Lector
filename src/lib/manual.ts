// Manual entry of any type of item.

import type { SQLiteDatabase } from 'expo-sqlite';

import { storeCoverPhoto } from '@/lib/covers';
import { findActiveByBarcode, insertItem } from '@/lib/db/items';
import { validateManualInput, type ManualErrors, type ManualItemInput } from '@/lib/manual-input';
import { todayDate, withStatus } from '@/lib/tracking';
import type { Item, ItemType } from '@/lib/types';

export type ManualItemResult =
  | { kind: 'saved'; item: Item }
  | { kind: 'duplicate'; item: Item }
  | { kind: 'invalid'; errors: ManualErrors };

// coverPhotoUri is the temporary cover photo (if one was taken). It is copied to the permanent folder
// only when the item is actually going to be saved.
export async function createManualItem(
  db: SQLiteDatabase,
  type: ItemType,
  input: ManualItemInput,
  coverPhotoUri: string | null = null,
): Promise<ManualItemResult> {
  const validation = validateManualInput(type, input);
  if (!validation.ok) return { kind: 'invalid', errors: validation.errors };

  if (validation.item.barcode) {
    const existing = await findActiveByBarcode(db, validation.item.barcode);
    if (existing) return { kind: 'duplicate', item: existing };
  }

  const coverUrl = coverPhotoUri ? await storeCoverPhoto(coverPhotoUri) : null;
  const entry = withStatus(validation.item, validation.item.status ?? null, todayDate());
  return { kind: 'saved', item: await insertItem(db, { ...entry, coverUrl }) };
}
