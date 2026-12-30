import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router, useIsFocused } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { registerBook, type RegisterOutcome } from '@/lib/books';
import { undoSave, type SavedVolume } from '@/lib/volumes';

import { ScanBanner, type ScanState } from './scan-banner';
import { AppText } from './ui/app-text';
import { IconButton } from './ui/icon-button';
import { TextButton } from './ui/text-button';

function feedbackFor(outcome: RegisterOutcome): Haptics.NotificationFeedbackType {
  if (outcome.kind === 'saved') return Haptics.NotificationFeedbackType.Success;
  if (outcome.kind === 'error') return Haptics.NotificationFeedbackType.Error;
  return Haptics.NotificationFeedbackType.Warning;
}

// Camera that saves each book as soon as it reads its barcode. An ISBN is exact, so there is no preview: only Undo.
export function BookScanner() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  // The camera is mounted only while this screen is visible (CLAUDE.md).
  const isFocused = useIsFocused();
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [state, setState] = useState<ScanState>({ status: 'idle' });
  // Avoids processing the same code several times: the camera reports it on every frame.
  const busyRef = useRef(false);
  const lastCodeRef = useRef<string | null>(null);

  const processCode = useCallback(
    async (code: string) => {
      if (busyRef.current) return;
      busyRef.current = true;
      lastCodeRef.current = code;
      setState({ status: 'busy', code });

      let outcome: RegisterOutcome;
      try {
        outcome = await registerBook(db, code);
      } catch {
        outcome = { kind: 'error', isbn: code, reason: 'server' };
      }
      busyRef.current = false;
      setState({ status: 'done', outcome });
      void Haptics.notificationAsync(feedbackFor(outcome));
    },
    [db],
  );

  const handleBarcode = useCallback(
    ({ data }: BarcodeScanningResult) => {
      // The last code is ignored while its banner is still on screen.
      if (busyRef.current || data === lastCodeRef.current) return;
      void processCode(data);
    },
    [processCode],
  );

  const dismiss = useCallback(() => {
    lastCodeRef.current = null;
    setState({ status: 'idle' });
  }, []);

  const undo = useCallback(
    async (saved: SavedVolume) => {
      await undoSave(db, saved);
      dismiss();
    },
    [db, dismiss],
  );

  return (
    <View style={styles.screen}>
      <View style={styles.screen}>
        {permission?.granted ? (
          <>
            {isFocused && (
              <CameraView
                style={StyleSheet.absoluteFill}
                facing="back"
                enableTorch={torch}
                barcodeScannerSettings={{ barcodeTypes: ['ean13'] }}
                onBarcodeScanned={state.status === 'busy' ? undefined : handleBarcode}
              />
            )}
            <View style={styles.topBar}>
              <View style={[styles.hint, { backgroundColor: colors.overlay }]}>
                <AppText variant="small" tone="onOverlay">
                  Point at the book&apos;s barcode
                </AppText>
              </View>
              <IconButton
                tone="overlay"
                icon={torch ? 'flash-outline' : 'flash-off-outline'}
                accessibilityLabel={torch ? 'Turn flashlight off' : 'Turn flashlight on'}
                selected={torch}
                onPress={() => setTorch((value) => !value)}
              />
            </View>
            <View pointerEvents="none" style={styles.frameWrap}>
              <View style={[styles.frame, { borderColor: colors.onOverlay }]} />
            </View>
          </>
        ) : permission ? (
          <View style={styles.permission}>
            <AppText variant="title">Camera is off</AppText>
            <AppText tone="muted" style={styles.centered}>
              Lector uses the camera to read the barcodes of your books. You can also type the ISBN in the search.
            </AppText>
            {permission.canAskAgain ? (
              <TextButton
                variant="primary"
                icon="camera-outline"
                label="Allow camera"
                onPress={() => void requestPermission()}
              />
            ) : (
              <TextButton
                variant="primary"
                icon="settings-outline"
                label="Open settings"
                onPress={() => void Linking.openSettings()}
              />
            )}
          </View>
        ) : null}

        <View style={styles.bannerArea}>
          <ScanBanner
            state={state}
            onDismiss={dismiss}
            onUndo={(saved) => void undo(saved)}
            onOpen={(id) => router.push({ pathname: '/item/[id]', params: { id } })}
            onAddManually={(isbn) => {
              dismiss();
              router.push({ pathname: '/item/new', params: { type: 'book', isbn, scanned: '1' } });
            }}
            onRetry={(isbn) => void processCode(isbn)}
          />
        </View>
      </View>

      <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing.sm }]}>
        <TextButton
          variant="plain"
          icon="create-outline"
          label="Add manually"
          onPress={() => router.push({ pathname: '/item/new', params: { type: 'book' } })}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
  },
  hint: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.lg,
  },
  frameWrap: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frame: {
    width: '72%',
    aspectRatio: 2.2,
    borderWidth: 2,
    borderRadius: Radius.md,
    opacity: 0.7,
  },
  permission: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
  },
  centered: {
    textAlign: 'center',
  },
  bannerArea: {
    position: 'absolute',
    left: Spacing.md,
    right: Spacing.md,
    bottom: Spacing.md,
  },
  footer: {
    alignItems: 'center',
    paddingTop: Spacing.sm,
  },
});
