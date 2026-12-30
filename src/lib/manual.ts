// Manual entry of any type of item.

import type { SQLiteDatabase } from 'expo-sqlite';

import { storeCoverPhoto } from '@/lib/covers';
import { findActiveByBarcode, updateItem } from '@/lib/db/items';
import { validateManualInput, type ManualErrors, type ManualItemInput } from '@/lib/manual-input';
import { todayDate, withStatus } from '@/lib/tracking';
import type { Item, ItemType } from '@/lib/types';
import { saveInSeries } from '@/lib/volumes';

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
  const { item } = await saveInSeries(db, { ...entry, coverUrl });
  // A volume that was already there may have a cover from the internet: the photo of the user goes first.
  const isShown = coverUrl === null || item.coverUrl === coverUrl;
  return { kind: 'saved', item: isShown ? item : ((await updateItem(db, item.id, { coverUrl })) ?? item) };
}
