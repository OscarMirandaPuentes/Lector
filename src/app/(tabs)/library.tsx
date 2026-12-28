import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { ITEM_ROW_HEIGHT, ItemRow } from '@/components/item-row';
import { AppText } from '@/components/ui/app-text';
import { ChoiceChips, type Choice } from '@/components/ui/choice-chips';
import { TextButton } from '@/components/ui/text-button';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { countActiveByType, listItems, type TypeCounts } from '@/lib/db/items';
import { ITEM_STATUSES, ITEM_TYPES, STATUS_LABEL, TYPE_PLURAL_LABEL } from '@/lib/tracking';
import type { Item, ItemStatus, ItemType } from '@/lib/types';

const SEARCH_DELAY_MS = 200;

type TypeFilter = ItemType | 'all';
type StatusFilter = ItemStatus | 'none' | 'any';

const STATUS_OPTIONS: Choice<StatusFilter>[] = [
  { value: 'any', label: 'Any status' },
  ...ITEM_STATUSES.map((status) => ({ value: status, label: STATUS_LABEL[status] })),
  { value: 'none', label: 'No status' },
];

export default function LibraryScreen() {
  const db = useSQLiteContext();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [type, setType] = useState<TypeFilter>('all');
  const [status, setStatus] = useState<StatusFilter>('any');
  const [items, setItems] = useState<Item[]>([]);
  const [counts, setCounts] = useState<TypeCounts | null>(null);

  // Waits 200 ms after the last key press before searching.
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [search]);

  // Reloads when the tab opens (for example, after scanning) and when the search or the filters change.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      const filter = {
        type: type === 'all' ? null : type,
        status: status === 'any' ? null : status,
        search: debouncedSearch,
      };
      void Promise.all([listItems(db, filter), countActiveByType(db)]).then(([list, byType]) => {
        if (!active) return;
        setItems(list);
        setCounts(byType);
      });
      return () => {
        active = false;
      };
    }, [db, debouncedSearch, type, status]),
  );

  const openItem = useCallback((id: string) => router.push({ pathname: '/item/[id]', params: { id } }), []);
  const total = counts && ITEM_TYPES.reduce((sum, itemType) => sum + counts[itemType], 0);

  if (total === 0) {
    return (
      <View style={styles.empty}>
        <AppText variant="title">Your library is empty</AppText>
        <AppText tone="muted" style={styles.centered}>
          Scan a book or add anything you are playing, watching or reading.
        </AppText>
        <TextButton variant="primary" icon="add-outline" label="Add" onPress={() => router.navigate('/')} />
      </View>
    );
  }

  // Types without items are hidden, except the selected one: its last item may have just been deleted.
  const typeOptions: Choice<TypeFilter>[] = [
    { value: 'all', label: 'All' },
    ...ITEM_TYPES.filter((itemType) => itemType === type || (counts?.[itemType] ?? 0) > 0).map((itemType) => ({
      value: itemType,
      label: TYPE_PLURAL_LABEL[itemType],
    })),
  ];
  const typeTotal = counts && type !== 'all' ? counts[type] : total;

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.padded}>
          <TextField
            placeholder="Search by title, author or ISBN"
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
            autoCorrect={false}
            clearButtonMode="while-editing"
          />
        </View>
        <ChoiceChips layout="scroll" options={typeOptions} value={type} onChange={setType} />
        <ChoiceChips layout="scroll" options={STATUS_OPTIONS} value={status} onChange={setStatus} />
        {typeTotal !== null && (
          <AppText variant="small" tone="muted" style={styles.padded}>
            {items.length === typeTotal ? `${typeTotal}` : `${items.length} of ${typeTotal}`}
            {typeTotal === 1 ? ' item' : ' items'}
          </AppText>
        )}
      </View>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <ItemRow item={item} showType={type === 'all'} onPress={openItem} />}
        getItemLayout={(_, index) => ({ length: ITEM_ROW_HEIGHT, offset: ITEM_ROW_HEIGHT * index, index })}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListEmptyComponent={
          counts !== null ? (
            <AppText tone="muted" style={styles.noResults}>
              Nothing matches these filters.
            </AppText>
          ) : undefined
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
    gap: Spacing.sm,
  },
  padded: {
    paddingHorizontal: Spacing.lg,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
  },
  centered: {
    textAlign: 'center',
  },
  noResults: {
    padding: Spacing.lg,
    textAlign: 'center',
  },
});
