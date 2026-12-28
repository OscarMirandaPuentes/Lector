import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Keyboard, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  addFromCatalog,
  CATALOG_NAME,
  searchCatalog,
  type AddOutcome,
  type CatalogFailure,
  type CatalogResult,
  type CatalogType,
} from '@/lib/catalog';
import { softDeleteItem } from '@/lib/db/items';
import { groupAnime } from '@/lib/import/anime-groups';
import type { NewItemInput } from '@/lib/types';

import { CatalogRow } from './catalog-row';
import { ItemCover } from './item-cover';
import { ITEM_ROW_HEIGHT } from './item-row';
import { SearchRow } from './search-row';
import { AppText } from './ui/app-text';
import { Banner } from './ui/banner';
import { TextButton } from './ui/text-button';

const openItem = (id: string) => router.push({ pathname: '/item/[id]', params: { id } });

function failureText(reason: CatalogFailure, catalog: string): string {
  switch (reason) {
    case 'missing_key':
      return `${catalog} needs a free key before you can search.`;
    case 'credentials':
      return `${catalog} rejected the key. Check it and try again.`;
    case 'busy':
      return `Too many searches for ${catalog}. Wait a minute and try again.`;
    case 'network':
      return 'No connection. Check it and try again.';
    case 'server':
      return `${catalog} did not respond. Try again later.`;
  }
}

type Notice = { kind: 'outcome'; outcome: AddOutcome; group?: string } | { kind: 'error' };

// Search by title in the catalog of one type. Tapping a result adds it to the collection.
export function CatalogSearch({ type }: { type: CatalogType }) {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [result, setResult] = useState<CatalogResult | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  // Avoids adding twice with a double tap.
  const addingRef = useRef(false);
  const catalog = CATALOG_NAME[type];

  // Only when the user submits, never on each key press: the catalogs limit the number of requests.
  const search = async () => {
    const text = query.trim();
    if (!text || searching) return;
    Keyboard.dismiss();
    setNotice(null);
    setSearching(true);
    setResult(await searchCatalog(type, text));
    setSearching(false);
  };

  const add = useCallback(
    async (entry: NewItemInput, allowSimilar = false) => {
      if (addingRef.current) return;
      addingRef.current = true;
      try {
        const outcome = await addFromCatalog(db, entry, allowSimilar);
        setNotice({ kind: 'outcome', outcome });
        if (outcome.kind !== 'saved') return;
        // Without waiting: the item is already saved. If it fails, Settings > Group anime seasons finds it later.
        groupAnime(db, outcome.item)
          .then((group) => {
            if (group) setNotice((current) => (current?.kind === 'outcome' && current.outcome === outcome ? { ...current, group } : current));
          })
          .catch(() => {});
      } catch {
        setNotice({ kind: 'error' });
      } finally {
        addingRef.current = false;
      }
    },
    [db],
  );
  const addEntry = useCallback((entry: NewItemInput) => void add(entry), [add]);

  const undo = async (id: string) => {
    await softDeleteItem(db, id);
    setNotice(null);
  };

  const addManually = (
    <TextButton
      variant="plain"
      icon="create-outline"
      label="Add manually"
      onPress={() => router.push({ pathname: '/item/new', params: { type } })}
    />
  );
  const needsKey = result?.ok === false && (result.reason === 'missing_key' || result.reason === 'credentials');

  return (
    <View style={styles.screen}>
      <SearchRow
        placeholder={`Search ${catalog}`}
        value={query}
        onChangeText={setQuery}
        onSubmit={() => void search()}
      />

      {searching ? (
        <View style={styles.message}>
          <ActivityIndicator color={colors.accent} />
        </View>
      ) : result?.ok ? (
        <FlatList
          data={result.entries}
          keyExtractor={(entry) => `${entry.source}-${entry.sourceId}`}
          renderItem={({ item }) => <CatalogRow entry={item} onAdd={addEntry} />}
          getItemLayout={(_, index) => ({ length: ITEM_ROW_HEIGHT, offset: ITEM_ROW_HEIGHT * index, index })}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          ListEmptyComponent={
            <AppText tone="muted" style={styles.centered}>
              No results.
            </AppText>
          }
          ListFooterComponent={<View style={styles.footer}>{addManually}</View>}
        />
      ) : (
        <View style={styles.message}>
          {result && (
            <AppText tone="muted" style={styles.centered}>
              {failureText(result.reason, catalog)}
            </AppText>
          )}
          {needsKey && (
            <TextButton
              variant="primary"
              icon="key-outline"
              label="Service keys"
              onPress={() => router.push('/keys')}
            />
          )}
          {addManually}
        </View>
      )}

      {notice && (
        <View style={styles.banner}>
          <AddNotice
            notice={notice}
            onDismiss={() => setNotice(null)}
            onUndo={(id) => void undo(id)}
            onAddAnyway={(entry) => void add(entry, true)}
          />
        </View>
      )}
    </View>
  );
}

type AddNoticeProps = {
  notice: Notice;
  onDismiss: () => void;
  onUndo: (id: string) => void;
  onAddAnyway: (entry: NewItemInput) => void;
};

function AddNotice({ notice, onDismiss, onUndo, onAddAnyway }: AddNoticeProps) {
  if (notice.kind === 'error') {
    return (
      <Banner
        title="Not saved"
        message="The item could not be saved. Try again."
        icon="alert-circle-outline"
        iconTone="danger"
        onDismiss={onDismiss}
      />
    );
  }
  const { outcome } = notice;
  const view = { label: 'View', onPress: () => openItem(outcome.item.id) };
  switch (outcome.kind) {
    case 'saved':
      return (
        <Banner
          title={outcome.item.title}
          message={notice.group ? `Saved in the group ${notice.group}` : 'Saved'}
          leading={<ItemCover uri={outcome.item.coverUrl} width={36} />}
          actions={[{ label: 'Undo', onPress: () => onUndo(outcome.item.id) }, view]}
          onDismiss={onDismiss}
        />
      );
    case 'duplicate':
      return (
        <Banner
          title="Already in your collection"
          message={outcome.item.title}
          icon="checkmark-circle-outline"
          actions={[view]}
          onDismiss={onDismiss}
        />
      );
    case 'similar':
      return (
        <Banner
          title="You may already have this"
          message={outcome.item.title}
          icon="help-circle-outline"
          iconTone="muted"
          actions={[{ label: 'Add anyway', onPress: () => onAddAnyway(outcome.entry) }, view]}
          onDismiss={onDismiss}
        />
      );
  }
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
    padding: Spacing.lg,
  },
  footer: {
    alignItems: 'center',
    padding: Spacing.lg,
  },
  banner: {
    position: 'absolute',
    left: Spacing.md,
    right: Spacing.md,
    bottom: Spacing.md,
  },
});
