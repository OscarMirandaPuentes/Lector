// Captura de la portada con la cámara del teléfono (específico del móvil, por eso vive fuera de lib/).

import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

// 600 px de ancho bastan para la ficha y dejan cada portada en unos 60 KB.
const COVER_WIDTH = 600;
const COVER_QUALITY = 0.7;

export type CoverPhotoResult = { status: 'taken'; uri: string } | { status: 'canceled' } | { status: 'denied' };

// Abre la cámara con recorte en proporción de portada (2:3), reduce la foto y la deja en la caché.
// Para conservarla hay que pasar la URI a storeCoverPhoto (lib/covers.ts).
export async function takeCoverPhoto(): Promise<CoverPhotoResult> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) return { status: 'denied' };

  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [2, 3],
    quality: 1,
  });
  if (result.canceled) return { status: 'canceled' };

  const image = await ImageManipulator.manipulate(result.assets[0].uri).resize({ width: COVER_WIDTH }).renderAsync();
  const saved = await image.saveAsync({ compress: COVER_QUALITY, format: SaveFormat.JPEG });
  return { status: 'taken', uri: saved.uri };
}
