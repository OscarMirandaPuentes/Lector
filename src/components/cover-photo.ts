// Cover capture with the phone camera (mobile-specific, so it lives outside lib/).

import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

// 600 px wide is enough for the detail screen and keeps each cover at about 60 KB.
const COVER_WIDTH = 600;
const COVER_QUALITY = 0.7;

export type CoverPhotoResult = { status: 'taken'; uri: string } | { status: 'canceled' } | { status: 'denied' };

// Opens the camera with a cover-ratio crop (2:3), shrinks the photo and leaves it in the cache.
// To keep it, pass the URI to storeCoverPhoto (lib/covers.ts).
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
