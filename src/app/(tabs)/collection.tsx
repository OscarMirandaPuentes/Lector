import { router, useFocusEffect, useLocalSearchParams, useNavigation } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { BackHandler, FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';

import { CATEGORY_TILE_HEIGHT, CategoryTile } from '@/components/category-tile';
import { CoverTile } from '@/components/cover-tile';
import { GroupRow, ITEM_ROW_HEIGHT, ItemRow } from '@/components/item-row';
import { AppText } from '@/components/ui/app-text';
import { IconButton } from '@/components/ui/icon-button';
import { Select, type Choice } from '@/components/ui/select';
import { TextButton } from '@/components/ui/text-button';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { buildCategories } from '@/lib/categories';
import { countActiveByType, listItems, type TypeCounts } from '@/lib/db/items';
import { getItemsView, saveItemsView, type ItemsView } from '@/lib/db/preferences';
import { buildEntries, canShareGroup, splitVolumes, summarizeGroup, type CollectionEntry } from '@/lib/groups';
import { ITEM_TYPES, scoreOfItem, STATUS_CHOICES, TYPE_PLURAL_LABEL } from '@/lib/tracking';
import type { Item, ItemStatus, ItemType } from '@/lib/types';

const SEARCH_DELAY_MS = 200;
const COVER_MIN_WIDTH = 104;
const MIN_COVER_COLUMNS = 3;
const CATEGORY_COLUMNS = 2;

type TypeFilter = ItemType | 'all';
type StatusFilter = ItemStatus | 'none' | 'any';
type CollectionView = ItemsView | 'categories';

const STATUS_OPTIONS: Choice<StatusFilter>[] = [
  { value: 'any', label: 'Any status', shortLabel: 'Status' },
  ...STATUS_CHOICES.map(({ value, label }) => ({ value: value ?? ('none' as const), label })),
];

const VIEW_OPTIONS: Choice<CollectionView>[] = [
  { value: 'list', label: 'List' },
  { value: 'covers', label: 'Covers' },
  { value: 'categories', label: 'By category', shortLabel: 'Categories' },
];

const openAdd = () => router.navigate('/add');
const openItem = (id: string) => router.push({ pathname: '/item/[id]', params: { id } });
const openGroup = (id: string) => router.push({ pathname: '/group/[id]', params: { id } });

function membersOf(entry: CollectionEntry): Item[] {
  return entry.kind === 'group' ? entry.group.items : [entry.item];
}

// Everything the user tracks, as a list, as covers or by category.
export default function CollectionScreen() {
  const db = useSQLiteContext();
  const navigation = useNavigation();
  const { colors } = useTheme();
  const window = useWindowDimensions();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [type, setType] = useState<TypeFilter>('all');
  const [status, setStatus] = useState<StatusFilter>('any');
  // Null until the saved preference is read, so the list does not change in front of the user.
  const [itemsView, setItemsView] = useState<ItemsView | null>(null);
  const [showCategories, setShowCategories] = useState(false);
  // The user came from the categories, so the back button returns to them.
  const [cameFromCategories, setCameFromCategories] = useState(false);
  const [items, setItems] = useState<Item[]>([]);
  const [counts, setCounts] = useState<TypeCounts | null>(null);
  // Items chosen to be grouped, by id. Null: the user is not choosing.
  const [selection, setSelection] = useState<ReadonlyMap<string, Item> | null>(null);
  // The Group items screen sends a new value each time it saves: the choice is finished.
  const { grouped } = useLocalSearchParams<{ grouped?: string }>();
  const [lastGrouped, setLastGrouped] = useState(grouped);
  if (grouped !== lastGrouped) {
    setLastGrouped(grouped);
    setSelection(null);
  }

  useEffect(() => {
    getItemsView().then(setItemsView, () => setItemsView('list'));
  }, []);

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
        followSeries: true,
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

  const openCategories = useCallback(() => {
    setType('all');
    setShowCategories(true);
    setCameFromCategories(false);
  }, []);

  const isSelecting = selection !== null;
  useFocusEffect(
    useCallback(() => {
      if (!cameFromCategories && !isSelecting) return;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        if (isSelecting) setSelection(null);
        else openCategories();
        return true;
      });
      return () => subscription.remove();
    }, [cameFromCategories, isSelecting, openCategories]),
  );

  const openCategory = useCallback((next: ItemType) => {
    setType(next);
    setShowCategories(false);
    setCameFromCategories(true);
  }, []);

  const chooseType = (next: TypeFilter) => {
    setType(next);
    setShowCategories(false);
    setCameFromCategories(false);
  };

  const chooseView = (next: CollectionView) => {
    if (next === 'categories') {
      openCategories();
      return;
    }
    setShowCategories(false);
    setItemsView(next);
    // Without the saved preference, the app only opens with the list next time.
    saveItemsView(next).catch(() => {});
  };

  const entries = useMemo(() => buildEntries(items), [items]);
  // Chooses or leaves out an item, or a whole group. It also starts the mode (long press).
  const toggle = useCallback(
    (key: string) => {
      const entry = entries.find((candidate) => candidate.key === key);
      if (!entry) return;
      const members = membersOf(entry);
      setSelection((current) => {
        const next = new Map(current);
        const isChosen = members.every((item) => next.has(item.id));
        for (const item of members) {
          if (isChosen) next.delete(item.id);
          else next.set(item.id, item);
        }
        return next;
      });
    },
    [entries],
  );
  const categories = useMemo(() => buildCategories(items), [items]);

  // The number of items goes in the title bar, so it takes no space from the list.
  const itemCount = useMemo(() => (counts === null ? null : splitVolumes(items).entries.length), [counts, items]);
  useLayoutEffect(() => {
    navigation.setOptions({
      headerTitle: isSelecting ? 'Group items' : undefined,
      headerRight: () =>
        isSelecting ? (
          <TextButton variant="plain" label="Cancel" onPress={() => setSelection(null)} style={styles.cancel} />
        ) : itemCount ? (
          <View style={styles.headerRight}>
            <AppText variant="small" tone="muted">
              {`${itemCount} ${itemCount === 1 ? 'item' : 'items'}`}
            </AppText>
            <IconButton
              icon="albums-outline"
              accessibilityLabel="Group items"
              onPress={() => {
                setShowCategories(false);
                setSelection(new Map());
              }}
            />
          </View>
        ) : null,
    });
  }, [navigation, itemCount, isSelecting]);

  if (counts && ITEM_TYPES.every((itemType) => counts[itemType] === 0)) {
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
    { value: 'all', label: 'All categories', shortLabel: 'Category' },
    ...ITEM_TYPES.filter((itemType) => itemType === type || (counts?.[itemType] ?? 0) > 0).map((itemType) => ({
      value: itemType,
      label: TYPE_PLURAL_LABEL[itemType],
    })),
  ];

  const contentWidth = window.width - Spacing.lg * 2;
  const coverColumns = Math.max(
    MIN_COVER_COLUMNS,
    Math.floor((contentWidth + Spacing.sm) / (COVER_MIN_WIDTH + Spacing.sm)),
  );
  const coverWidth = Math.floor((contentWidth - Spacing.sm * (coverColumns - 1)) / coverColumns);
  const coverRow = coverWidth * 1.5 + Spacing.sm;
  const categoryWidth = Math.floor((contentWidth - Spacing.sm * (CATEGORY_COLUMNS - 1)) / CATEGORY_COLUMNS);
  const categoryRow = CATEGORY_TILE_HEIGHT + Spacing.sm;

  // The first choice decides what can be in the group: items of its type, or a manga and its volumes.
  const chosen = [...(selection?.values() ?? [])];
  const selectionOf = (entry: CollectionEntry) => {
    if (!selection) return { onLongPress: toggle };
    const members = membersOf(entry);
    return {
      onLongPress: toggle,
      selected: members.every((item) => selection.has(item.id)),
      disabled: chosen.length > 0 && !canShareGroup(chosen[0].type, members[0].type),
    };
  };

  const listProps = {
    extraData: selection,
    keyboardShouldPersistTaps: 'handled',
    keyboardDismissMode: 'on-drag',
    ListEmptyComponent:
      counts === null ? undefined : (
        <AppText tone="muted" style={styles.noResults}>
          Nothing matches these filters.
        </AppText>
      ),
  } as const;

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
            <Select compact label="Category" options={typeOptions} value={type} onChange={chooseType} />
          </View>
          <View style={styles.flex}>
            <Select compact label="Status" options={STATUS_OPTIONS} value={status} onChange={setStatus} />
          </View>
          <View style={styles.flex}>
            <Select
              compact
              label="View"
              options={VIEW_OPTIONS}
              value={showCategories ? 'categories' : (itemsView ?? 'list')}
              onChange={chooseView}
            />
          </View>
        </View>
      </View>
      {/* The keys start each view from the top. */}
      {showCategories ? (
        <FlatList
          {...listProps}
          key="categories"
          data={categories}
          numColumns={CATEGORY_COLUMNS}
          keyExtractor={(category) => category.type}
          renderItem={({ item }) => <CategoryTile category={item} width={categoryWidth} onPress={openCategory} />}
          getItemLayout={(_, index) => ({ length: categoryRow, offset: categoryRow * index, index })}
          columnWrapperStyle={styles.tiles}
        />
      ) : itemsView === 'covers' ? (
        <FlatList
          {...listProps}
          key={`covers-${coverColumns}`}
          data={entries}
          numColumns={coverColumns}
          keyExtractor={(entry) => entry.key}
          renderItem={({ item: entry }) =>
            entry.kind === 'group' ? (
              <CoverTile
                id={entry.group.id}
                title={entry.group.title}
                coverUrl={summarizeGroup(entry.group).coverUrl}
                width={coverWidth}
                score={summarizeGroup(entry.group).score}
                onPress={selection ? toggle : openGroup}
                {...selectionOf(entry)}
              />
            ) : (
              <CoverTile
                id={entry.item.id}
                title={entry.item.title}
                coverUrl={entry.item.coverUrl}
                width={coverWidth}
                score={scoreOfItem(entry.item)}
                onPress={selection ? toggle : openItem}
                {...selectionOf(entry)}
              />
            )
          }
          getItemLayout={(_, index) => ({ length: coverRow, offset: coverRow * index, index })}
          columnWrapperStyle={styles.tiles}
        />
      ) : itemsView === 'list' ? (
        <FlatList
          {...listProps}
          key="list"
          data={entries}
          keyExtractor={(entry) => entry.key}
          renderItem={({ item: entry }) =>
            entry.kind === 'group' ? (
              <GroupRow
                group={entry.group}
                showType={type === 'all'}
                onPress={selection ? toggle : openGroup}
                {...selectionOf(entry)}
              />
            ) : (
              <ItemRow
                item={entry.item}
                showType={type === 'all'}
                onPress={selection ? toggle : openItem}
                {...selectionOf(entry)}
              />
            )
          }
          getItemLayout={(_, index) => ({ length: ITEM_ROW_HEIGHT, offset: ITEM_ROW_HEIGHT * index, index })}
        />
      ) : null}
      {selection && (
        <View style={[styles.selectionBar, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
          <AppText variant="small" tone="muted" style={styles.flex}>
            {chosen.length === 0
              ? 'Tap one or more items of the same series.'
              : `${chosen.length} selected. Next: similar titles and the name.`}
          </AppText>
          <TextButton
            variant="primary"
            label="Next"
            disabled={chosen.length === 0}
            onPress={() =>
              router.push({ pathname: '/group-items', params: { ids: chosen.map((item) => item.id).join(',') } })
            }
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: Spacing.xs,
  },
  cancel: {
    marginRight: Spacing.sm,
  },
  selectionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  header: {
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  flex: {
    flex: 1,
  },
  // The bottom margin is part of the row height given to getItemLayout.
  tiles: {
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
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
