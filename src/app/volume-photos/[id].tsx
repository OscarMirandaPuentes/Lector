import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CameraPermission } from '@/components/camera-permission';
import { cropToFrame } from '@/components/cover-photo';
import { ItemCover } from '@/components/item-cover';
import { AppText } from '@/components/ui/app-text';
import { TextButton } from '@/components/ui/text-button';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { deleteLocalCover, FRAME_PART, storeCoverPhoto } from '@/lib/covers';
import { getItemById, listGroup, updateItem } from '@/lib/db/items';
import { pendingSaves } from '@/lib/db/save-queue';
import type { Item } from '@/lib/types';
import { volumesToPhoto } from '@/lib/volumes';

// The preview has the ratio of the picture (3:4), so what is inside the frame is what is saved.
const PREVIEW_RATIO = 3 / 4;
// Part of the screen for the preview, so the buttons fit below it.
const PREVIEW_PART = 0.55;
const LAST_WIDTH = 40;

// The books do not change while the photos are taken, except for their covers.
type Row = { title: string; books: Item[] };

const nameOf = (book: Item) => `Volume ${book.volume}`;

// Takes the cover of several volumes of a manga in a row: one tap for each photo, and it goes to the next volume.
export default function VolumePhotosScreen() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // The camera is mounted only while this screen is visible (CLAUDE.md).
  const isFocused = useIsFocused();
  const [permission, requestPermission] = useCameraPermissions();
  const { id, from, to } = useLocalSearchParams<{ id: string; from: string; to: string }>();
  const [row, setRow] = useState<Row | null | undefined>(undefined);
  const [index, setIndex] = useState(0);
  // Photos taken here, by the id of the volume.
  const [photos, setPhotos] = useState<ReadonlyMap<string, string>>(new Map());
  // Place of the last photo, to repeat it.
  const [last, setLast] = useState<number | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cameraRef = useRef<CameraView>(null);

  useEffect(() => {
    let active = true;
    const load = async (): Promise<Row | null> => {
      await pendingSaves();
      const manga = await getItemById(db, id);
      if (!manga?.groupId) return null;
      const books = (await listGroup(db, manga.groupId)).filter((item) => item.type === 'book');
      return { title: manga.title, books: volumesToPhoto(books, Number(from), Number(to)) };
    };
    load()
      .catch(() => null)
      .then((loaded) => {
        if (active) setRow(loaded);
      });
    return () => {
      active = false;
    };
  }, [db, id, from, to]);

  if (row === undefined || !permission) return null;
  if (row === null) {
    return (
      <View style={styles.message}>
        <AppText tone="muted">This manga is no longer in your collection.</AppText>
      </View>
    );
  }

  const { books } = row;
  const book = index < books.length ? books[index] : null;
  const lastBook = last === null ? null : books[last];
  const retake = () => {
    setError(null);
    // After the last volume the camera starts again.
    if (!book) setIsReady(false);
    if (last !== null) setIndex(last);
  };

  const take = async () => {
    if (!book || saving) return;
    setSaving(true);
    setError(null);
    try {
      const picture = await cameraRef.current?.takePictureAsync({ quality: 0.9 });
      if (!picture) return;
      if (picture.width > picture.height) {
        // The camera turns the picture when the phone is on its side, and the cover would be saved lying down.
        setError('The phone was on its side. Hold it upright and try again.');
        return;
      }
      const coverUrl = await storeCoverPhoto(await cropToFrame(picture));
      // Null if it was deleted meanwhile.
      if (!(await updateItem(db, book.id, { coverUrl }))) throw new Error('The volume is no longer saved');
      deleteLocalCover(photos.get(book.id) ?? null);
      setPhotos((current) => new Map(current).set(book.id, coverUrl));
      setLast(index);
      setIndex(index + 1);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      setError('The photo could not be saved. Try again.');
    } finally {
      setSaving(false);
    }
  };

  if (!book) {
    return (
      <View style={styles.message}>
        <AppText variant="title">{books.length === 0 ? 'Nothing to photograph' : 'That was the last one'}</AppText>
        <AppText tone="muted" style={styles.centered}>
          {books.length === 0
            ? 'These volumes already have your photo. You can change it in the details of each one.'
            : `${photos.size} of ${books.length} ${books.length === 1 ? 'volume has' : 'volumes have'} a new cover.`}
        </AppText>
        <TextButton variant="primary" label="See my volumes" onPress={() => router.back()} />
        {lastBook && <TextButton variant="plain" label={`Repeat ${nameOf(lastBook).toLowerCase()}`} onPress={retake} />}
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <CameraPermission
        permission={permission}
        onRequest={() => void requestPermission()}
        message="Lector uses the camera to take the covers of your volumes. They are already in your collection, so you can also do this later."
      />
    );
  }

  const previewHeight = Math.min(window.width / PREVIEW_RATIO, window.height * PREVIEW_PART);
  return (
    <View style={[styles.screen, { paddingBottom: insets.bottom + Spacing.md }]}>
      <View style={[styles.preview, { height: previewHeight, backgroundColor: colors.surfaceMuted }]}>
        {isFocused && (
          <CameraView
            ref={cameraRef}
            style={StyleSheet.absoluteFill}
            facing="back"
            ratio="4:3"
            onCameraReady={() => setIsReady(true)}
            onMountError={() => setError('The camera did not start. Go back and try again.')}
          />
        )}
        <View pointerEvents="none" style={[styles.frame, { borderColor: colors.onOverlay }]} />
      </View>

      <View style={styles.controls}>
        <View>
          <AppText variant="heading" accessibilityLiveRegion="polite">
            {nameOf(book)}
          </AppText>
          <AppText tone="muted" numberOfLines={1}>
            {`${row.title} · ${index + 1} of ${books.length}`}
          </AppText>
        </View>
        {error && <AppText tone="danger">{error}</AppText>}
        {lastBook && !error && (
          <View style={styles.row}>
            <ItemCover uri={photos.get(lastBook.id) ?? null} width={LAST_WIDTH} />
            <AppText variant="small" tone="muted" style={styles.flex}>
              {nameOf(lastBook)} saved
            </AppText>
            <TextButton variant="plain" label="Repeat" disabled={saving} onPress={retake} />
          </View>
        )}
        <View style={styles.row}>
          <TextButton
            label="Skip"
            disabled={saving}
            onPress={() => {
              setError(null);
              setIndex(index + 1);
            }}
          />
          <TextButton
            variant="primary"
            icon="camera-outline"
            label="Take photo"
            disabled={!isReady}
            loading={saving}
            onPress={() => void take()}
            style={styles.flex}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  message: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
  },
  centered: {
    textAlign: 'center',
  },
  preview: {
    aspectRatio: PREVIEW_RATIO,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  frame: {
    height: `${FRAME_PART * 100}%`,
    aspectRatio: 2 / 3,
    borderWidth: 2,
    borderRadius: Radius.sm,
    opacity: 0.7,
  },
  controls: {
    flex: 1,
    justifyContent: 'flex-end',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  flex: {
    flex: 1,
  },
});
