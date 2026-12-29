// Covers taken with the camera: stored in the app's permanent storage
// (Paths.document/covers), which the system does not clear the way it clears the cache.
// Note for sync (Phase 3): these covers are local files; the export JSON
// only stores their path, so they must be uploaded separately.

import { randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';

import type { Item } from '@/lib/types';

const COVERS_DIR = 'covers';

// Copies the photo (which arrives in the cache) to the covers folder and returns its permanent URI.
// Each photo gets a new name so the image cache does not show the previous one.
export async function storeCoverPhoto(tempUri: string): Promise<string> {
  const directory = new Directory(Paths.document, COVERS_DIR);
  if (!directory.exists) directory.create({ intermediates: true, idempotent: true });
  const target = new File(directory, `${randomUUID()}.jpg`);
  await new File(tempUri).copy(target);
  return target.uri;
}

export function isLocalCover(uri: string | null): uri is string {
  return uri !== null && uri.startsWith('file:');
}

// The export only has the path of a cover photo. If the photo is not on this phone, the item is left without a cover.
export function withoutMissingCovers(items: Item[]): Item[] {
  return items.map((item) =>
    isLocalCover(item.coverUrl) && !new File(item.coverUrl).exists ? { ...item, coverUrl: null } : item,
  );
}

// Deletes a local cover that is no longer used. Covers from the internet are ignored.
export function deleteLocalCover(uri: string | null): void {
  if (!isLocalCover(uri)) return;
  const file = new File(uri);
  if (file.exists) file.delete();
}

// Deletes every cover photo taken with the camera.
export function deleteAllLocalCovers(): void {
  const directory = new Directory(Paths.document, COVERS_DIR);
  if (directory.exists) directory.delete();
}
