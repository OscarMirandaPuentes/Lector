import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Keyboard, StyleSheet, View } from 'react-native';

import { Spacing, TouchSize } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { addFromCatalog, type AddChoices, type AddOutcome, type CatalogFailure } from '@/lib/catalog';
import { listSavedRefs } from '@/lib/db/items';
import { pendingSaves } from '@/lib/db/save-queue';
import { groupAnime } from '@/lib/import/anime-groups';
import { toIsbn13 } from '@/lib/isbn';
import {
  buildRows,
  indexSaved,
  isKnownIsbn,
  NO_RESULTS,
  savedIdOf,
  searchCatalogs,
  searchCollection,
  type ResultRow,
  type SavedIndex,
  type SearchResult,
  type SectionId,
} from '@/lib/search-all';
import { ITEM_TYPES, TYPE_LABEL, TYPE_PLURAL_LABEL } from '@/lib/tracking';
import type { Item, ItemType, NewItemInput } from '@/lib/types';
import { undoSave, type SavedVolume } from '@/lib/volumes';

import { AddPreview } from './add-preview';
import { CatalogRow } from './catalog-row';
import { ItemCover } from './item-cover';
import { ITEM_ROW_HEIGHT, ItemRow } from './item-row';
import { openItem } from './open-item';
import { SearchRow } from './search-row';
import { AppText } from './ui/app-text';
import { Banner } from './ui/banner';
import { Icon } from './ui/icon';
import { IconButton } from './ui/icon-button';
import { Select } from './ui/select';
import { TextButton } from './ui/text-button';

const CATEGORIES = [
  { value: null, label: 'All categories' },
  ...ITEM_TYPES.map((type) => ({ value: type, label: TYPE_PLURAL_LABEL[type] })),
];
const MANUAL_TYPES = ITEM_TYPES.map((type) => ({ value: type, label: TYPE_LABEL[type] }));

const HEADER_HEIGHT = 48;
// Fixed heights: let the list compute positions without measuring (getItemLayout).
const ROW_HEIGHT: Record<ResultRow['kind'], number> = {
  header: HEADER_HEIGHT,
  item: ITEM_ROW_HEIGHT,
  entry: ITEM_ROW_HEIGHT,
  more: TouchSize,
  failure: ITEM_ROW_HEIGHT,
};

function layoutOf(rows: ResultRow[]) {
  let offset = 0;
  return rows.map(({ kind }, index) => {
    const layout = { length: ROW_HEIGHT[kind], offset, index };
    offset += layout.length;
    return layout;
  });
}

const openForm = (type: ItemType, isbn?: string) =>
  router.push({ pathname: '/item/new', params: isbn ? { type, isbn } : { type } });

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

type Search = { text: string; type: ItemType | null };
type Notice = { kind: 'outcome'; outcome: AddOutcome; group?: string } | { kind: 'error' };

// One search for every category: first what is already in the collection, and then the catalogs.
// Tapping a result opens its preview, where the user adds it.
export function CatalogSearch() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const [type, setType] = useState<ItemType | null>(null);
  // The last search that the user sent.
  const [search, setSearch] = useState<Search | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [saved, setSaved] = useState<SavedIndex>(new Map());
  // Null while the catalogs have not answered.
  const [result, setResult] = useState<SearchResult | null>(null);
  const [expanded, setExpanded] = useState<SectionId[]>([]);
  const [previewed, setPreviewed] = useState<NewItemInput | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  // An answer that arrives after another search is ignored.
  const lastSearch = useRef<Search | null>(null);

  // What the collection has now. Something may have been added, changed or deleted in another screen.
  const readCollection = useCallback(
    async (current: Search) => {
      await pendingSaves();
      const [found, refs] = await Promise.all([searchCollection(db, current.text, current.type), listSavedRefs(db)]);
      if (lastSearch.current === current) {
        setItems(found);
        setSaved(indexSaved(refs));
      }
      return found;
    },
    [db],
  );

  useFocusEffect(
    useCallback(() => {
      if (search) readCollection(search).catch(() => {});
    }, [readCollection, search]),
  );

  // Only when the user submits or changes the category, never on each key press: the catalogs limit the requests.
  const run = async (text: string, nextType: ItemType | null) => {
    const current = { text, type: nextType };
    lastSearch.current = current;
    Keyboard.dismiss();
    setSearch(current);
    setItems([]);
    setResult(null);
    setExpanded([]);
    setNotice(null);
    const found = await readCollection(current).catch(() => []);
    const next = isKnownIsbn(text, found) ? NO_RESULTS : await searchCatalogs(text, nextType);
    if (lastSearch.current === current) setResult(next);
  };

  const searching = search !== null && result === null;
  const submit = () => {
    const text = query.trim();
    if (text && !searching) void run(text, type);
  };
  const changeType = (next: ItemType | null) => {
    setType(next);
    if (search && next !== type) void run(query.trim() || search.text, next);
  };

  const add = async (entry: NewItemInput, choices: AddChoices, openVolumes: boolean) => {
    try {
      const outcome = await addFromCatalog(db, entry, choices);
      if (outcome.kind === 'saved' && openVolumes) {
        // Without a notice: its Undo would leave the volumes without their manga.
        setPreviewed(null);
        setNotice(null);
        router.push({ pathname: '/volumes/[id]', params: { id: outcome.item.id } });
        return;
      }
      setNotice({ kind: 'outcome', outcome, group: (outcome.kind === 'saved' && outcome.group) || undefined });
      if (search) readCollection(search).catch(() => {});
      if (outcome.kind === 'saved') {
        // Without waiting: the item is already saved. If it fails, Settings > Group anime seasons finds it later.
        groupAnime(db, outcome.item)
          .then((group) => {
            if (group) setNotice((current) => (current?.kind === 'outcome' && current.outcome === outcome ? { ...current, group } : current));
          })
          .catch(() => {});
      }
    } catch {
      setNotice({ kind: 'error' });
    }
    setPreviewed(null);
  };

  const undo = async (saved: SavedVolume) => {
    await undoSave(db, saved);
    setNotice(null);
    if (search) readCollection(search).catch(() => {});
  };

  const pressEntry = useCallback(
    (entry: NewItemInput) => {
      const id = savedIdOf(entry, saved);
      if (id) openItem(id);
      else setPreviewed(entry);
    },
    [saved],
  );

  const rows = useMemo(
    () => (search ? buildRows({ items, result, saved, expanded }) : []),
    [expanded, items, result, saved, search],
  );
  const layouts = useMemo(() => layoutOf(rows), [rows]);

  const renderRow = ({ item: row }: { item: ResultRow }) => {
    switch (row.kind) {
      case 'header':
        return (
          <View style={styles.header}>
            <AppText variant="title" accessibilityRole="header">
              {row.title}
            </AppText>
          </View>
        );
      case 'item':
        return <ItemRow item={row.item} showType={search?.type === null} onPress={openItem} />;
      case 'entry':
        return <CatalogRow entry={row.entry} isSaved={row.isSaved} onAdd={pressEntry} />;
      case 'more':
        return (
          <TextButton
            variant="plain"
            label={`Show all ${row.count}`}
            onPress={() => setExpanded((current) => [...current, row.section])}
          />
        );
      case 'failure':
        return (
          <View style={[styles.failure, { borderBottomColor: colors.border }]}>
            <View style={styles.flex}>
              <AppText style={styles.strong}>{row.title}</AppText>
              <AppText variant="small" tone="muted" numberOfLines={3}>
                {failureText(row.reason, row.catalog)}
              </AppText>
            </View>
            {(row.reason === 'missing_key' || row.reason === 'credentials') && (
              <TextButton icon="key-outline" label="Add key" onPress={() => router.push('/keys')} />
            )}
          </View>
        );
    }
  };

  const scansBooks = type === null || type === 'book';
  // An ISBN that no source knows is copied to the form.
  const isbn = scansBooks && search ? toIsbn13(search.text) : null;
  return (
    <View style={styles.flex}>
      <SearchRow
        placeholder={scansBooks ? 'Search a title or ISBN' : `Search ${TYPE_PLURAL_LABEL[type].toLowerCase()}`}
        value={query}
        onChangeText={setQuery}
        onSubmit={submit}>
        {scansBooks && (
          <IconButton icon="barcode-outline" accessibilityLabel="Scan books" onPress={() => router.push('/scan')} />
        )}
      </SearchRow>
      <View style={styles.category}>
        <Select label="Category" hideLabel options={CATEGORIES} value={type} onChange={changeType} />
      </View>

      {search ? (
        <FlatList
          data={rows}
          keyExtractor={(row) => row.key}
          renderItem={renderRow}
          getItemLayout={(_, index) => layouts[index] ?? { length: 0, offset: 0, index }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          ListFooterComponent={
            <View style={styles.footer}>
              {searching && <ActivityIndicator color={colors.accent} />}
              {!searching && rows.length === 0 && <AppText tone="muted">No results.</AppText>}
              {!searching && <AddManually type={isbn ? 'book' : type} isbn={isbn ?? undefined} />}
            </View>
          }
        />
      ) : (
        <View style={styles.message}>
          <AppText tone="muted" style={styles.centered}>
            {scansBooks
              ? 'Search by title, type the ISBN of a book, or scan its barcode.'
              : 'Search by title. You check each result before adding it.'}
          </AppText>
          <AddManually type={type} />
        </View>
      )}

      {notice && (
        <View style={styles.banner}>
          <AddNotice notice={notice} onDismiss={() => setNotice(null)} onUndo={(saved) => void undo(saved)} />
        </View>
      )}
      {previewed && (
        <AddPreview
          entry={previewed}
          onClose={() => setPreviewed(null)}
          onOpen={(id) => {
            setPreviewed(null);
            openItem(id);
          }}
          onAdd={add}
        />
      )}
    </View>
  );
}

// The form is different for each category, so it asks for one if none is chosen.
function AddManually({ type, isbn }: { type: ItemType | null; isbn?: string }) {
  const { colors } = useTheme();
  if (type) {
    return (
      <TextButton variant="plain" icon="create-outline" label="Add manually" onPress={() => openForm(type, isbn)} />
    );
  }
  return (
    <Select<ItemType | null>
      label="Add manually"
      hideLabel
      options={MANUAL_TYPES}
      value={null}
      onChange={(next) => next && openForm(next)}>
      <View style={styles.manual}>
        <Icon name="create-outline" color={colors.accent} />
        <AppText tone="accent" style={styles.strong}>
          Add manually
        </AppText>
        <Icon name="chevron-down-outline" color={colors.accent} />
      </View>
    </Select>
  );
}

type AddNoticeProps = {
  notice: Notice;
  onDismiss: () => void;
  onUndo: (saved: SavedVolume) => void;
};

function AddNotice({ notice, onDismiss, onUndo }: AddNoticeProps) {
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
  const { item } = outcome;
  const view = { label: 'View', onPress: () => openItem(item.id) };
  if (outcome.kind === 'duplicate') {
    return (
      <Banner
        title="Already in your collection"
        message={item.title}
        icon="checkmark-circle-outline"
        actions={[view]}
        onDismiss={onDismiss}
      />
    );
  }
  return (
    <Banner
      title={item.title}
      message={notice.group ? `Saved in the group ${notice.group}` : 'Saved'}
      leading={<ItemCover uri={item.coverUrl} width={36} />}
      actions={[{ label: 'Undo', onPress: () => onUndo(outcome) }, view]}
      onDismiss={onDismiss}
    />
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  strong: {
    fontWeight: '600',
  },
  category: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
  },
  header: {
    height: HEADER_HEIGHT,
    justifyContent: 'flex-end',
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xs,
  },
  failure: {
    height: ITEM_ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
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
  footer: {
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
  },
  manual: {
    minHeight: TouchSize,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.sm,
  },
  banner: {
    position: 'absolute',
    left: Spacing.md,
    right: Spacing.md,
    bottom: Spacing.md,
  },
});
