import { router, useFocusEffect, useLocalSearchParams, useNavigation } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { Alert, BackHandler, FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';

import { CATEGORY_TILE_HEIGHT, CategoryTile } from '@/components/category-tile';
import { CoverTile } from '@/components/cover-tile';
import { CopiesDialog } from '@/components/copies-dialog';
import { FilterButton } from '@/components/filter-button';
import { GroupRow, ITEM_ROW_HEIGHT, ItemRow } from '@/components/item-row';
import { openItem } from '@/components/open-item';
import { PhysicalDialog } from '@/components/physical-dialog';
import { SelectionBar } from '@/components/selection-bar';
import { AppText } from '@/components/ui/app-text';
import { Banner } from '@/components/ui/banner';
import type { IconName } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/icon-button';
import { Select, type Choice } from '@/components/ui/select';
import { TextButton } from '@/components/ui/text-button';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { buildCategories } from '@/lib/categories';
import { applyImport, listItems, restoreItems, softDeleteItems } from '@/lib/db/items';
import { getItemsView, getSortOrder, saveItemsView, type ItemsView } from '@/lib/db/preferences';
import { pendingSaves } from '@/lib/db/save-queue';
import {
  countActive,
  filterItems,
  listEntries,
  NO_FILTERS,
  parseFilters,
  parseSort,
  splitsGroups,
  withTypes,
  type SortOrder,
  type StatusChoice,
} from '@/lib/filters';
import { membersOf, sequenceOf, splitVolumes, summarizeGroup, type CollectionEntry } from '@/lib/groups';
import type { ImportUpdate } from '@/lib/import/plan';
import { physicalUpdates } from '@/lib/physical';
import { copyUpdates } from '@/lib/platforms';
import { areGames, describeDeletion } from '@/lib/selection';
import { ITEM_TYPES, scoreOfItem, STATUS_CHOICES, TYPE_PLURAL_LABEL } from '@/lib/tracking';
import type { Item, ItemType } from '@/lib/types';

const SEARCH_DELAY_MS = 200;
const COVER_MIN_WIDTH = 104;
const MIN_COVER_COLUMNS = 3;
const CATEGORY_COLUMNS = 2;

// The droplists choose one. Null is not an option: several are chosen in the page of filters.
type TypeFilter = ItemType | 'all' | null;
type StatusFilter = StatusChoice | 'any' | null;
type CollectionView = ItemsView | 'categories';
// What was done to several items at once, and how to undo it.
type Done = { title: string; icon: IconName; undo: () => Promise<void> };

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
const openGroup = (id: string) => router.push({ pathname: '/group/[id]', params: { id } });

const countItems = (count: number) => `${count} ${count === 1 ? 'item' : 'items'}`;

// What a droplist shows for the choices of its filter.
function onlyChoice<T, All>(choices: T[], all: All): T | All | null {
  if (choices.length === 0) return all;
  return choices.length === 1 ? choices[0] : null;
}

// Everything the user tracks, as a list, as covers or by category.
export default function CollectionScreen() {
  const db = useSQLiteContext();
  const navigation = useNavigation();
  const window = useWindowDimensions();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filters, setFilters] = useState(NO_FILTERS);
  const [sort, setSort] = useState<SortOrder>('added');
  // Null until the saved preferences are read, so the list does not change in front of the user.
  const [itemsView, setItemsView] = useState<ItemsView | null>(null);
  const [showCategories, setShowCategories] = useState(false);
  // The user came from the categories, so the back button returns to them.
  const [cameFromCategories, setCameFromCategories] = useState(false);
  // Every active item, and the ones that the search found. The filters do not read the database again.
  const [library, setLibrary] = useState<{ all: Item[]; matches: Item[] } | null>(null);
  // Chosen items, by id. Null: the user is not choosing.
  const [selection, setSelection] = useState<ReadonlyMap<string, Item> | null>(null);
  // Choosing the physical format of the chosen items or, if they are games, their platforms.
  const [isMarking, setIsMarking] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  // The Group items screen and the page of filters send a new value each time that the user finishes there.
  const params = useLocalSearchParams<{ grouped?: string; applied?: string; filters?: string; sort?: string }>();
  const [lastGrouped, setLastGrouped] = useState(params.grouped);
  if (params.grouped && params.grouped !== lastGrouped) {
    setLastGrouped(params.grouped);
    setSelection(null);
  }
  const [lastApplied, setLastApplied] = useState(params.applied);
  if (params.applied && params.applied !== lastApplied) {
    setLastApplied(params.applied);
    setFilters(parseFilters(params.filters));
    setSort(parseSort(params.sort));
    setShowCategories(false);
    setCameFromCategories(false);
  }

  useEffect(() => {
    void Promise.allSettled([getItemsView(), getSortOrder()]).then(([view, order]) => {
      setItemsView(view.status === 'fulfilled' ? view.value : 'list');
      if (order.status === 'fulfilled') setSort(order.value);
    });
  }, []);

  // Waits 200 ms after the last key press before searching.
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [search]);

  const load = useCallback(async () => {
    // The details of an item may have just changed it.
    await pendingSaves();
    const text = debouncedSearch.trim();
    const [all, found] = await Promise.all([listItems(db), text ? listItems(db, { search: text }) : null]);
    return { all, matches: found ?? all };
  }, [db, debouncedSearch]);

  // Reloads when the tab opens (for example, after scanning) and when the search changes.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      void load().then((loaded) => {
        if (active) setLibrary(loaded);
      });
      return () => {
        active = false;
      };
    }, [load]),
  );

  // Undo is only offered until the user leaves the tab.
  useFocusEffect(useCallback(() => () => setDone(null), []));

  const openCategories = useCallback(() => {
    setFilters((current) => withTypes(current, []));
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
    setFilters((current) => withTypes(current, [next]));
    setShowCategories(false);
    setCameFromCategories(true);
  }, []);

  const chooseType = (next: TypeFilter) => {
    setFilters((current) => withTypes(current, next === null || next === 'all' ? [] : [next]));
    setShowCategories(false);
    setCameFromCategories(false);
  };

  const chooseStatus = (next: StatusFilter) =>
    setFilters((current) => ({ ...current, statuses: next === null || next === 'any' ? [] : [next] }));

  const clearFilters = () => {
    setFilters(NO_FILTERS);
    setCameFromCategories(false);
  };

  const openFilters = () =>
    router.push({ pathname: '/filters', params: { filters: JSON.stringify(filters), sort, search: debouncedSearch } });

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

  const items = useMemo(() => (library ? filterItems(library.matches, library.all, filters) : []), [filters, library]);
  const entries = useMemo(() => listEntries(items, library?.all ?? [], filters, sort), [filters, items, library, sort]);
  // The ones that are shown without their manga still belong to Manga.
  const volumeIds = useMemo(() => new Set(splitVolumes(library?.all ?? []).volumes.map((item) => item.id)), [library]);
  // Swiping in the details follows what is on the screen: the search, the filters and the order.
  const openEntry = useCallback((id: string) => openItem(id, sequenceOf(entries)), [entries]);
  // Starts choosing with nothing chosen.
  const startSelection = useCallback(() => {
    setShowCategories(false);
    setDone(null);
    setSelection(new Map());
  }, []);
  // Chooses or leaves out an item, or a whole group. It also starts the mode (long press).
  const toggle = useCallback(
    (key: string) => {
      // A row only knows the id of its item, which the seasons of a series share.
      const entry = entries.find((other) => other.key === key || (other.kind === 'item' && other.item.id === key));
      if (!entry) return;
      const members = membersOf(entry);
      setDone(null);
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
  const categories = useMemo(() => buildCategories(items, volumeIds), [items, volumeIds]);

  // Everything on the screen, so a search or a filter can be chosen whole.
  const isAllChosen = isSelecting && items.length > 0 && items.every((item) => selection.has(item.id));
  const toggleAll = useCallback(() => {
    setSelection((current) => {
      const next = new Map(current);
      // In the order of the screen, which is how the question before deleting names them.
      for (const item of entries.flatMap(membersOf)) {
        if (isAllChosen) next.delete(item.id);
        else next.set(item.id, item);
      }
      return next;
    });
  }, [entries, isAllChosen]);

  // The number of items goes in the title bar, so it takes no space from the list.
  const itemCount = useMemo(() => splitVolumes(items).entries.length, [items]);
  const chosenCount = selection?.size ?? 0;
  useLayoutEffect(() => {
    navigation.setOptions({
      headerTitle: isSelecting ? (chosenCount === 0 ? 'Select items' : `${chosenCount} selected`) : undefined,
      headerRight: () =>
        isSelecting ? (
          <View style={styles.headerRight}>
            <TextButton variant="plain" label={isAllChosen ? 'None' : 'All'} onPress={toggleAll} />
            <TextButton variant="plain" label="Cancel" onPress={() => setSelection(null)} />
          </View>
        ) : itemCount ? (
          <View style={styles.headerRight}>
            <AppText variant="small" tone="muted">
              {countItems(itemCount)}
            </AppText>
            <IconButton icon="checkbox-outline" accessibilityLabel="Select items" onPress={startSelection} />
          </View>
        ) : null,
    });
  }, [navigation, itemCount, isSelecting, chosenCount, isAllChosen, toggleAll, startSelection]);

  // The categories of the whole collection, without the search and the filters.
  const usedTypes = useMemo(() => new Set(buildCategories(library?.all ?? []).map((category) => category.type)), [library]);

  const undo = async (action: Done) => {
    try {
      await action.undo();
      setDone(null);
      setLibrary(await load());
    } catch {
      Alert.alert('Not undone', 'One of the deleted items may already be in your collection again.');
    }
  };

  const doneBanner = done && (
    <View style={styles.notice}>
      <Banner
        title={done.title}
        icon={done.icon}
        iconTone="muted"
        actions={[{ label: 'Undo', onPress: () => void undo(done) }]}
        onDismiss={() => setDone(null)}
      />
    </View>
  );

  if (library && library.all.length === 0) {
    return (
      <View style={styles.screen}>
        <View style={styles.empty}>
          <AppText variant="title">Your collection is empty</AppText>
          <AppText tone="muted" style={styles.centered}>
            Scan a book or add anything you are playing, watching or reading.
          </AppText>
          <TextButton variant="primary" icon="add-outline" label="Add" onPress={openAdd} />
        </View>
        {doneBanner}
      </View>
    );
  }

  // Types without items are hidden, except the selected ones: the last item may have just been deleted.
  const typeOptions: Choice<TypeFilter>[] = [
    { value: 'all', label: 'All categories', shortLabel: 'Category' },
    ...ITEM_TYPES.filter((itemType) => filters.types.includes(itemType) || usedTypes.has(itemType)).map((itemType) => ({
      value: itemType,
      label: TYPE_PLURAL_LABEL[itemType],
    })),
  ];
  // With only one category, its name in every row says nothing.
  const showType = filters.types.length !== 1;

  const contentWidth = window.width - Spacing.lg * 2;
  const coverColumns = Math.max(
    MIN_COVER_COLUMNS,
    Math.floor((contentWidth + Spacing.sm) / (COVER_MIN_WIDTH + Spacing.sm)),
  );
  const coverWidth = Math.floor((contentWidth - Spacing.sm * (coverColumns - 1)) / coverColumns);
  const coverRow = coverWidth * 1.5 + Spacing.sm;
  const categoryWidth = Math.floor((contentWidth - Spacing.sm * (CATEGORY_COLUMNS - 1)) / CATEGORY_COLUMNS);
  const categoryRow = CATEGORY_TILE_HEIGHT + Spacing.sm;

  // As they are now: another screen may have changed one after it was chosen.
  const current = new Map(selection ? library?.all.map((item) => [item.id, item]) : []);
  const chosen = [...(selection?.values() ?? [])].map((item) => current.get(item.id) ?? item);
  const selectionOf = (entry: CollectionEntry) => ({
    onLongPress: toggle,
    selected: selection ? membersOf(entry).every((item) => selection.has(item.id)) : undefined,
  });

  const deleteChosen = async () => {
    const ids = chosen.map((item) => item.id);
    try {
      // A change that is still being saved would write the item again without its deletion.
      await pendingSaves();
      await softDeleteItems(db, ids);
      setSelection(null);
      setDone({ title: `${countItems(ids.length)} deleted`, icon: 'trash-outline', undo: () => restoreItems(db, ids) });
      setLibrary(await load());
    } catch {
      Alert.alert('Not deleted', 'The items could not be deleted. Try again.');
    }
  };

  const confirmDelete = () => {
    const { title, message } = describeDeletion(chosen, new Set(items.map((item) => item.id)), {
      isSplit: splitsGroups(filters),
      hasSeasons: items.some((item) => item.season !== undefined && selection?.has(item.id)),
    });
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void deleteChosen() },
    ]);
  };

  const markChosen = async (updates: ImportUpdate[]) => {
    setIsMarking(false);
    const save = (update: ImportUpdate[]) => applyImport(db, { add: [], update, unchanged: 0, deleted: 0 });
    try {
      await pendingSaves();
      await save(updates);
      setSelection(null);
      if (updates.length > 0) {
        const previous = updates.map(({ item }) => {
          const { platforms, physicalPlatforms, physical, owned } = item;
          return { item, patch: { platforms, physicalPlatforms, physical, owned } };
        });
        setDone({ title: `${countItems(updates.length)} changed`, icon: 'library-outline', undo: () => save(previous) });
      }
      setLibrary(await load());
    } catch {
      Alert.alert('Not saved', 'The items could not be changed. Try again.');
    }
  };

  const groupChosen = () =>
    router.push({ pathname: '/group-items', params: { ids: chosen.map((item) => item.id).join(',') } });

  const activeFilters = countActive(filters);
  // Another choice of filters or another order starts the list from the top.
  const listKey = `${JSON.stringify(filters)}-${sort}`;
  const listProps = {
    extraData: selection,
    keyboardShouldPersistTaps: 'handled',
    keyboardDismissMode: 'on-drag',
    ListEmptyComponent:
      library === null ? undefined : (
        <View style={styles.noResults}>
          <AppText tone="muted" style={styles.centered}>
            {activeFilters > 0 ? 'Nothing matches these filters.' : 'Nothing matches this search.'}
          </AppText>
          {activeFilters > 0 && <TextButton label="Clear filters" onPress={clearFilters} />}
        </View>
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
              onClear={() => setSearch('')}
            />
          </View>
          <FilterButton count={activeFilters} onPress={openFilters} onClear={clearFilters} />
        </View>
        <View style={styles.row}>
          <View style={styles.flex}>
            <Select
              compact
              label="Category"
              options={typeOptions}
              value={onlyChoice(filters.types, 'all' as const)}
              summary={filters.types.length > 1 ? `${filters.types.length} categories` : undefined}
              onChange={chooseType}
            />
          </View>
          <View style={styles.flex}>
            <Select
              compact
              label="Status"
              options={STATUS_OPTIONS}
              value={onlyChoice(filters.statuses, 'any' as const)}
              summary={filters.statuses.length > 1 ? `${filters.statuses.length} statuses` : undefined}
              onChange={chooseStatus}
            />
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
          key={`covers-${coverColumns}-${listKey}`}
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
                status={summarizeGroup(entry.group).status}
                score={summarizeGroup(entry.group).score}
                badgesFrom={entry.group.items}
                onPress={selection ? toggle : openGroup}
                {...selectionOf(entry)}
              />
            ) : (
              <CoverTile
                id={entry.item.id}
                title={entry.item.title}
                coverUrl={entry.item.coverUrl}
                width={coverWidth}
                status={entry.item.status}
                score={scoreOfItem(entry.item)}
                badgesFrom={entry.item}
                onPress={selection ? toggle : openEntry}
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
          key={`list-${listKey}`}
          data={entries}
          keyExtractor={(entry) => entry.key}
          renderItem={({ item: entry }) =>
            entry.kind === 'group' ? (
              <GroupRow
                group={entry.group}
                showType={showType}
                onPress={selection ? toggle : openGroup}
                {...selectionOf(entry)}
              />
            ) : (
              <ItemRow
                item={entry.item}
                showType={showType}
                isVolume={volumeIds.has(entry.item.id)}
                onPress={selection ? toggle : openEntry}
                {...selectionOf(entry)}
              />
            )
          }
          getItemLayout={(_, index) => ({ length: ITEM_ROW_HEIGHT, offset: ITEM_ROW_HEIGHT * index, index })}
        />
      ) : null}
      {doneBanner}
      {selection && (
        <SelectionBar
          chosen={chosen}
          onGroup={groupChosen}
          onMark={() => setIsMarking(true)}
          onDelete={confirmDelete}
        />
      )}
      {isMarking &&
        (areGames(chosen) ? (
          <CopiesDialog
            games={chosen}
            onClose={() => setIsMarking(false)}
            onSave={(before, after) => void markChosen(copyUpdates(chosen, before, after))}
          />
        ) : (
          <PhysicalDialog
            items={chosen}
            onClose={() => setIsMarking(false)}
            onSave={(before, after) => void markChosen(physicalUpdates(chosen, before, after))}
          />
        ))}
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
  notice: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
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
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
  },
});
