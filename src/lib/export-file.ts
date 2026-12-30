// The file of an exported collection: saved in a folder of the phone or sent to another app.

import { Directory, File, Paths } from 'expo-file-system';

import { todayDate } from '@/lib/tracking';

const MIME_TYPE = 'application/json';
// Where the folder picker opens. Android does not let an app use the main Downloads folder.
const DOCUMENTS_URI = 'content://com.android.externalstorage.documents/document/primary%3ADocuments';

const fileName = () => `lector-collection-${todayDate()}.json`;

// "Documents/Lector/file.json", from the address that Android gives to a file in a folder that the user chose.
// Null if it is not in the storage of the phone, because other apps use addresses that say nothing.
export function pathInPhone(uri: string): string | null {
  if (!uri.startsWith('content://com.android.externalstorage.documents/')) return null;
  const id = decodeURIComponent(uri.slice(uri.lastIndexOf('/') + 1));
  return id.slice(id.indexOf(':') + 1) || null;
}

// The error code depends on the name of a class, which changes in the APK. The message does not.
const isCancel = (error: unknown) => error instanceof Error && /cancell?ed by the user/i.test(error.message);

// The user chooses the folder, so no permission is needed. If the name is taken, Android adds a number to it.
// Returns the name of the file, with its folder if it is known, or null if the user cancels.
export async function saveToPhone(text: string): Promise<string | null> {
  let folder: Directory;
  try {
    folder = await Directory.pickDirectoryAsync(DOCUMENTS_URI);
  } catch (error) {
    if (isCancel(error)) return null;
    throw error;
  }
  const name = fileName();
  const file = folder.createFile(name, MIME_TYPE);
  try {
    await file.write(text);
  } catch (error) {
    // An empty file would look like a backup.
    try {
      file.delete();
    } catch {}
    throw error;
  }
  return pathInPhone(file.uri) ?? name;
}

// Leaves the file in the cache, to share it with another app. Returns its URI.
export async function writeToCache(text: string): Promise<string> {
  const file = new File(Paths.cache, fileName());
  file.create({ overwrite: true });
  await file.write(text);
  return file.uri;
}
