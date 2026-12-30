// Covers of the items: the larger version of the ones from the internet, and the photos of the user.
// Photos are stored in the app's permanent storage
// (Paths.document/covers), which the system does not clear the way it clears the cache.
// Note for sync (Phase 3): these covers are local files; the export JSON
// only stores their path, so they must be uploaded separately.

import { randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';

import type { Item } from '@/lib/types';

const COVERS_DIR = 'covers';

// How each catalog names the larger version of the cover that the app stores.
const LARGE_COVERS: [RegExp, string][] = [
  [/^(https:\/\/image\.tmdb\.org\/t\/p\/)w342\//, '$1w780/'],
  [/^(https:\/\/images\.igdb\.com\/igdb\/image\/upload\/)t_cover_big\//, '$1t_cover_big_2x/'],
  [/^(https:\/\/s4\.anilist\.co\/.+\/cover\/)medium\//, '$1large/'],
  [/^(https:\/\/[^/]+\.steamstatic\.com\/.+\/library_(?:600x900|capsule))\.jpg/, '$1_2x.jpg'],
  [/^(https:\/\/books\.google\.com\/books\/content\?(?!.*&fife=).+)$/, '$1&fife=w800'],
];

// Cover for a large space. A cover without a larger version, such as a photo, stays the same.
export function largeCoverUrl(uri: string): string {
  const rule = LARGE_COVERS.find(([pattern]) => pattern.test(uri));
  return rule ? uri.replace(...rule) : uri;
}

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

// The export only has the path of a cover photo. If the photo is not on this phone, the item or its group is left
// without a cover.
export function withoutMissingCovers(items: Item[]): Item[] {
  const existing = (uri: string | null) => (isLocalCover(uri) && !new File(uri).exists ? null : uri);
  return items.map((item) => ({
    ...item,
    coverUrl: existing(item.coverUrl),
    groupCoverUrl: existing(item.groupCoverUrl),
  }));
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
