// Portadas tomadas con la cámara: se guardan en el almacenamiento permanente de la app
// (Paths.document/covers), que el sistema no borra como la caché.
// Nota para la sincronización (Fase 3): estas portadas son archivos locales; el JSON de
// exportación solo guarda su ruta, así que hay que subirlas aparte.

import { randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';

const COVERS_DIR = 'covers';

// Copia la foto (que llega a la caché) a la carpeta de portadas y devuelve su URI permanente.
// Cada foto tiene un nombre nuevo para que la caché de imágenes no muestre la anterior.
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

// Borra una portada local que ya no se usa. Las portadas de internet se ignoran.
export function deleteLocalCover(uri: string | null): void {
  if (!isLocalCover(uri)) return;
  const file = new File(uri);
  if (file.exists) file.delete();
}
