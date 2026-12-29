// Cover photos from the camera or the gallery of the phone (mobile-specific, so it lives outside lib/).

import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

// 600 px wide is enough for the detail screen and keeps each cover at about 60 KB.
const COVER_WIDTH = 600;
const COVER_QUALITY = 0.7;

// Both open a crop with the ratio of a cover (2:3).
const PICKER_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  allowsEditing: true,
  aspect: [2, 3],
  quality: 1,
};

export type CoverPhotoResult = { status: 'taken'; uri: string } | { status: 'canceled' } | { status: 'denied' };

// Shrinks the photo and leaves it in the cache. To keep it, pass the URI to storeCoverPhoto (lib/covers.ts).
async function shrink(result: ImagePicker.ImagePickerResult): Promise<CoverPhotoResult> {
  if (result.canceled) return { status: 'canceled' };
  const image = await ImageManipulator.manipulate(result.assets[0].uri).resize({ width: COVER_WIDTH }).renderAsync();
  const saved = await image.saveAsync({ compress: COVER_QUALITY, format: SaveFormat.JPEG });
  return { status: 'taken', uri: saved.uri };
}

export async function takeCoverPhoto(): Promise<CoverPhotoResult> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) return { status: 'denied' };
  return shrink(await ImagePicker.launchCameraAsync(PICKER_OPTIONS));
}

// The system shows the gallery and gives the app only the chosen photo, so it needs no permission.
export async function pickCoverPhoto(): Promise<CoverPhotoResult> {
  return shrink(await ImagePicker.launchImageLibraryAsync(PICKER_OPTIONS));
}
