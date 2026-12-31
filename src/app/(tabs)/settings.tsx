import Constants from 'expo-constants';
import { File } from 'expo-file-system';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Dialog } from '@/components/ui/dialog';
import { DialogOptions } from '@/components/ui/dialog-options';
import { ListRow } from '@/components/ui/list-row';
import { Spacing } from '@/constants/theme';
import { GOOGLE_BOOKS_API_KEY } from '@/lib/config';
import { deleteAllLocalCovers, withoutMissingCovers } from '@/lib/covers';
import { eraseAllItems, exportAllItems, importItems } from '@/lib/db/items';
import { saveToPhone, writeToCache } from '@/lib/export-file';
import { buildExport, ExportFormatError, parseExport } from '@/lib/sync/format';

type Status = { tone: 'muted' | 'danger'; text: string } | null;

function plural(count: number, singular: string, pluralForm: string): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

// Adds the technical reason to the message, so a failure on the phone can be diagnosed.
function describeError(message: string, error: unknown): string {
  return `${message} ${error instanceof Error ? error.message : String(error)}`;
}

export default function SettingsScreen() {
  const db = useSQLiteContext();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);
  const [isExporting, setIsExporting] = useState(false);

  const saveCollection = async (text: string) => {
    const path = await saveToPhone(text);
    if (path) setStatus({ tone: 'muted', text: `Saved: ${path}` });
  };

  const shareCollection = async (text: string) => {
    if (!(await Sharing.isAvailableAsync())) {
      setStatus({ tone: 'danger', text: 'Sharing is not available on this device.' });
      return;
    }
    await Sharing.shareAsync(await writeToCache(text), {
      mimeType: 'application/json',
      UTI: 'public.json',
      dialogTitle: 'Export collection',
    });
  };

  const exportCollection = async (send: (text: string) => Promise<void>) => {
    setIsExporting(false);
    setBusy(true);
    setStatus(null);
    try {
      await send(JSON.stringify(buildExport(await exportAllItems(db)), null, 2));
    } catch (error) {
      setStatus({ tone: 'danger', text: describeError('Could not export the collection.', error) });
    } finally {
      setBusy(false);
    }
  };

  const importCollection = async () => {
    setStatus(null);
    setBusy(true);
    let failure = 'Could not read the file.';
    try {
      const picked = await File.pickFileAsync({
        mimeTypes: ['application/json', 'application/octet-stream', 'text/plain'],
      });
      // The picker also reports its own errors as canceled, so this case is never silent.
      if (picked.canceled) {
        setStatus({ tone: 'muted', text: 'No file was selected.' });
        return;
      }
      const items = parseExport(await picked.result.text());
      failure = 'Could not save the items.';
      const summary = await importItems(db, withoutMissingCovers(items));
      const parts = [
        plural(summary.inserted, 'new', 'new'),
        plural(summary.updated, 'updated', 'updated'),
      ];
      if (summary.skipped > 0) parts.push(plural(summary.skipped, 'duplicate skipped', 'duplicates skipped'));
      setStatus({ tone: 'muted', text: `Import finished: ${parts.join(', ')}.` });
    } catch (error) {
      const text = error instanceof ExportFormatError ? error.message : describeError(failure, error);
      setStatus({ tone: 'danger', text });
    } finally {
      setBusy(false);
    }
  };

  const eraseEverything = async () => {
    setBusy(true);
    setStatus(null);
    try {
      await eraseAllItems(db);
      deleteAllLocalCovers();
      setStatus({ tone: 'muted', text: 'All data was deleted.' });
    } catch (error) {
      setStatus({ tone: 'danger', text: describeError('Could not delete everything.', error) });
    } finally {
      setBusy(false);
    }
  };

  const confirmErase = () => {
    Alert.alert(
      'Delete all data',
      'Every item and cover photo will be deleted from this phone. This cannot be undone. Export the collection first if you want to keep it.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete all', style: 'destructive', onPress: () => void eraseEverything() },
      ],
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.section}>
        <AppText variant="label" tone="muted" style={styles.sectionTitle}>
          Imports
        </AppText>
        <ListRow icon="game-controller-outline" label="Import from Steam" onPress={() => router.push('/import-steam')} />
        <ListRow icon="link-outline" label="Match anime with AniList" onPress={() => router.push('/match-anime')} />
        <ListRow icon="layers-outline" label="Group anime seasons" onPress={() => router.push('/group-seasons')} />
        <ListRow icon="library-outline" label="Group volumes" onPress={() => router.push('/group-volumes')} />
      </View>

      <View style={styles.section}>
        <AppText variant="label" tone="muted" style={styles.sectionTitle}>
          Backup
        </AppText>
        <ListRow
          icon="share-outline"
          label="Export collection"
          onPress={() => setIsExporting(true)}
          disabled={busy}
          showChevron={false}
        />
        <ListRow
          icon="download-outline"
          label="Import collection"
          onPress={() => void importCollection()}
          disabled={busy}
          showChevron={false}
        />
        <ListRow
          icon="trash-outline"
          label="Delete all data"
          tone="danger"
          onPress={confirmErase}
          disabled={busy}
        />
        {status && (
          <AppText variant="small" tone={status.tone} style={styles.note}>
            {status.text}
          </AppText>
        )}
        <AppText variant="small" tone="muted" style={styles.note}>
          The JSON file includes your whole collection. Importing it merges its content into the current one without
          creating duplicates.
        </AppText>
        {isExporting && (
          <Dialog title="Export collection" onClose={() => setIsExporting(false)}>
            <DialogOptions
              options={[
                { icon: 'folder-outline', label: 'Save to phone', onPress: () => void exportCollection(saveCollection) },
                { icon: 'share-outline', label: 'Share', onPress: () => void exportCollection(shareCollection) },
              ]}
            />
          </Dialog>
        )}
      </View>

      <View style={styles.section}>
        <AppText variant="label" tone="muted" style={styles.sectionTitle}>
          Data sources
        </AppText>
        <ListRow icon="key-outline" label="Service keys" onPress={() => router.push('/keys')} />
        <ListRow
          icon="key-outline"
          label="Google Books key"
          detail={GOOGLE_BOOKS_API_KEY ? 'Set' : 'Not set'}
        />
        {!GOOGLE_BOOKS_API_KEY && (
          <AppText variant="small" tone="muted" style={styles.note}>
            Without a key, Open Library is checked first. To use Google Books, add
            EXPO_PUBLIC_GOOGLE_BOOKS_API_KEY to the .env file.
          </AppText>
        )}
      </View>

      <View style={styles.section}>
        <AppText variant="label" tone="muted" style={styles.sectionTitle}>
          About
        </AppText>
        <ListRow icon="information-circle-outline" label="Version" detail={Constants.expoConfig?.version ?? ''} />
        <Image
          source={require('@/assets/images/tmdb.svg')}
          accessibilityLabel="TMDB"
          contentFit="contain"
          contentPosition="left"
          style={styles.tmdbLogo}
        />
        <AppText variant="small" tone="muted" style={styles.note}>
          Lector uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.
        </AppText>
        <AppText variant="small" tone="muted" style={styles.note}>
          Game data from IGDB. Anime and manga data from AniList. Titles of anime episodes from Kitsu. Book data from
          Open Library and Google Books.
        </AppText>
        <AppText variant="small" tone="muted" style={styles.note}>
          The Steam, PlayStation, Nintendo and Xbox logos are trademarks of their owners.
        </AppText>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingVertical: Spacing.lg,
    gap: Spacing.xl,
  },
  section: {
    gap: Spacing.xs,
  },
  sectionTitle: {
    paddingHorizontal: Spacing.lg,
  },
  // The logo is 7.7 times as wide as it is tall.
  tmdbLogo: {
    height: Spacing.lg,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.md,
  },
  note: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xs,
  },
});
