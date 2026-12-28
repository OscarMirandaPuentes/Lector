import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { ITEM_ROW_HEIGHT, ItemRow } from '@/components/item-row';
import { AppText } from '@/components/ui/app-text';
import { IconButton } from '@/components/ui/icon-button';
import { Select, type Choice } from '@/components/ui/select';
import { TextButton } from '@/components/ui/text-button';
import { TextField } from '@/components/ui/text-field';
import { Spacing, TouchSize } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { buildCollectionRows, layoutRows } from '@/lib/collection-rows';
import { countActiveByType, listItems, type TypeCounts } from '@/lib/db/items';
import { ITEM_STATUSES, ITEM_TYPES, STATUS_LABEL, TYPE_PLURAL_LABEL } from '@/lib/tracking';
import type { Item, ItemStatus, ItemType } from '@/lib/types';

const SEARCH_DELAY_MS = 200;
const HEADER_ROW_HEIGHT = 40;

type TypeFilter = ItemType | 'all';
type StatusFilter = ItemStatus | 'none' | 'any';

const STATUS_OPTIONS: Choice<StatusFilter>[] = [
  { value: 'any', label: 'Any status' },
  ...ITEM_STATUSES.map((status) => ({ value: status, label: STATUS_LABEL[status] })),
  { value: 'none', label: 'No status' },
];

const openAdd = () => router.navigate('/add');

// First tab: everything the user tracks, with search, filters and an optional view by category.
export default function CollectionScreen() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [type, setType] = useState<TypeFilter>('all');
  const [status, setStatus] = useState<StatusFilter>('any');
  const [groupByType, setGroupByType] = useState(false);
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

  // With a single category there is nothing to group.
  const grouped = groupByType && type === 'all';
  const { rows, layouts, headerIndexes } = useMemo(() => {
    const built = buildCollectionRows(items, grouped);
    return {
      rows: built,
      layouts: layoutRows(built, { header: HEADER_ROW_HEIGHT, item: ITEM_ROW_HEIGHT }),
      headerIndexes: built.flatMap((row, index) => (row.kind === 'header' ? [index] : [])),
    };
  }, [items, grouped]);

  const total = counts && ITEM_TYPES.reduce((sum, itemType) => sum + counts[itemType], 0);

  if (total === 0) {
    return (
      <View style={styles.empty}>
        <AppText variant="title">Your collection is empty</AppText>
        <AppText tone="muted" style={styles.centered}>
          Scan a book or add anything you are playing, watching or reading.
        </AppText>
        <TextButton variant="primary" icon="add-outline" label="Add" onPress={openAdd} />
      </View>
    );
  }

  // Types without items are hidden, except the selected one: its last item may have just been deleted.
  const typeOptions: Choice<TypeFilter>[] = [
    { value: 'all', label: 'All categories' },
    ...ITEM_TYPES.filter((itemType) => itemType === type || (counts?.[itemType] ?? 0) > 0).map((itemType) => ({
      value: itemType,
      label: TYPE_PLURAL_LABEL[itemType],
    })),
  ];
  const typeTotal = counts && type !== 'all' ? counts[type] : total;

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.row}>
          <View style={styles.flex}>
            <TextField
              placeholder="Search by title, author or ISBN"
              value={search}
              onChangeText={setSearch}
              returnKeyType="search"
              autoCorrect={false}
              clearButtonMode="while-editing"
            />
          </View>
          <IconButton icon="add-outline" accessibilityLabel="Add to collection" onPress={openAdd} />
        </View>
        <View style={styles.row}>
          <View style={styles.flex}>
            <Select label="Category" hideLabel options={typeOptions} value={type} onChange={setType} />
          </View>
          <View style={styles.flex}>
            <Select label="Status" hideLabel options={STATUS_OPTIONS} value={status} onChange={setStatus} />
          </View>
        </View>
        <View style={[styles.row, styles.summary]}>
          <AppText variant="small" tone="muted" style={styles.flex}>
            {typeTotal !== null &&
              `${items.length === typeTotal ? typeTotal : `${items.length} of ${typeTotal}`} ${typeTotal === 1 ? 'item' : 'items'}`}
          </AppText>
          {type === 'all' && (
            <TextButton
              label="Group by category"
              variant={groupByType ? 'primary' : 'secondary'}
              selected={groupByType}
              onPress={() => setGroupByType((value) => !value)}
            />
          )}
        </View>
      </View>
      <FlatList
        // Starts from the top when the view changes.
        key={grouped ? 'grouped' : 'flat'}
        data={rows}
        keyExtractor={(row) => row.key}
        renderItem={({ item: row }) =>
          row.kind === 'header' ? (
            <View
              accessibilityRole="header"
              style={[styles.groupHeader, { backgroundColor: colors.surfaceMuted }]}>
              <AppText variant="label" style={styles.flex}>
                {TYPE_PLURAL_LABEL[row.type]}
              </AppText>
              <AppText variant="small" tone="muted">
                {row.count}
              </AppText>
            </View>
          ) : (
            <ItemRow item={row.item} showType={type === 'all' && !grouped} onPress={openItem} />
          )
        }
        getItemLayout={(_, index) => layouts[index] ?? { length: 0, offset: 0, index }}
        stickyHeaderIndices={headerIndexes}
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
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  // Same height with and without the button, so the list does not jump.
  summary: {
    minHeight: TouchSize,
  },
  flex: {
    flex: 1,
  },
  groupHeader: {
    height: HEADER_ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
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
