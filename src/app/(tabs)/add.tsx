import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect, useIsFocused, useNavigation } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CatalogSearch } from '@/components/catalog-search';
import { ScanBanner, type ScanOrigin, type ScanState } from '@/components/scan-banner';
import { SearchRow } from '@/components/search-row';
import { AppText } from '@/components/ui/app-text';
import { IconButton } from '@/components/ui/icon-button';
import { Select } from '@/components/ui/select';
import { TextButton } from '@/components/ui/text-button';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { registerBook, type RegisterOutcome } from '@/lib/books';
import { softDeleteItem } from '@/lib/db/items';
import { ITEM_TYPES, TYPE_PLURAL_LABEL } from '@/lib/tracking';
import type { ItemType } from '@/lib/types';

const CATEGORIES = ITEM_TYPES.map((type) => ({ value: type, label: TYPE_PLURAL_LABEL[type] }));

function feedbackFor(outcome: RegisterOutcome): Haptics.NotificationFeedbackType {
  if (outcome.kind === 'saved') return Haptics.NotificationFeedbackType.Success;
  if (outcome.kind === 'error') return Haptics.NotificationFeedbackType.Error;
  return Haptics.NotificationFeedbackType.Warning;
}

// Add tab: asks for the category first and then shows its search. Every category has the same layout.
export default function AddScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const [type, setType] = useState<ItemType | null>(null);

  // Asks again after visiting another tab. Opening a detail screen on top keeps the category and the results.
  useFocusEffect(
    useCallback(
      () => () => {
        const state = navigation.getState();
        if (state && state.routes[state.index]?.name !== 'add') setType(null);
      },
      [navigation],
    ),
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.category, { paddingTop: insets.top + Spacing.md }]}>
        {type === null && <AppText variant="heading">What do you want to add?</AppText>}
        <Select
          label="Category"
          hideLabel
          placeholder="Choose a category"
          options={CATEGORIES}
          value={type}
          onChange={setType}
        />
      </View>
      {type === 'book' && <BookScanner />}
      {/* The key starts a new search when the type changes. */}
      {type !== null && type !== 'book' && <CatalogSearch key={type} type={type} />}
    </View>
  );
}

function BookScanner() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  // The camera is mounted only while this tab is visible with Books selected (CLAUDE.md).
  const isFocused = useIsFocused();
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [state, setState] = useState<ScanState>({ status: 'idle' });
  // Avoids processing the same code several times: the camera reports it on every frame.
  const busyRef = useRef(false);
  const lastCodeRef = useRef<string | null>(null);

  const processCode = useCallback(
    async (code: string, origin: ScanOrigin) => {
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
      setState({ status: 'done', outcome, origin });
      void Haptics.notificationAsync(feedbackFor(outcome));
      if (origin === 'manual' && outcome.kind !== 'invalid') setManualCode('');
    },
    [db],
  );

  const handleBarcode = useCallback(
    ({ data }: BarcodeScanningResult) => {
      // The last code is ignored while its banner is still on screen.
      if (busyRef.current || data === lastCodeRef.current) return;
      void processCode(data, 'camera');
    },
    [processCode],
  );

  const dismiss = useCallback(() => {
    lastCodeRef.current = null;
    setState({ status: 'idle' });
  }, []);

  const undo = useCallback(
    async (id: string) => {
      await softDeleteItem(db, id);
      dismiss();
    },
    [db, dismiss],
  );

  const submitManual = () => {
    if (manualCode.trim()) void processCode(manualCode, 'manual');
  };

  return (
    <View style={styles.screen}>
      <SearchRow
        placeholder="Type ISBN"
        value={manualCode}
        onChangeText={setManualCode}
        onSubmit={submitManual}
        autoCapitalize="characters"
      />
      <View style={styles.cameraArea}>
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
              Lector uses the camera to read the barcodes of your books. You can also type the ISBN
              above.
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
            onUndo={(id) => void undo(id)}
            onOpen={(id) => router.push({ pathname: '/item/[id]', params: { id } })}
            onAddManually={(isbn) => {
              dismiss();
              router.push({ pathname: '/item/new', params: { type: 'book', isbn } });
            }}
            onRetry={(isbn) => void processCode(isbn, state.status === 'done' ? state.origin : 'camera')}
          />
        </View>
      </View>

      <View style={styles.footer}>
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
  category: {
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
  },
  cameraArea: {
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
    padding: Spacing.sm,
  },
});
