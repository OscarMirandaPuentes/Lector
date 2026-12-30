import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CoverTile } from '@/components/cover-tile';
import { AppText } from '@/components/ui/app-text';
import { IconButton } from '@/components/ui/icon-button';
import { Select } from '@/components/ui/select';
import { TextButton } from '@/components/ui/text-button';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { applyImport, listItems } from '@/lib/db/items';
import { pendingSaves } from '@/lib/db/save-queue';
import { ITEM_TYPES, todayDate, TYPE_PLURAL_LABEL } from '@/lib/tracking';
import type { Item, ItemType } from '@/lib/types';
import { itemsForYear, yearChoices } from '@/lib/years';

const COVER_MIN_WIDTH = 104;
const MIN_COLUMNS = 3;
const HEADER_HEIGHT = 48;
const NOTE_HEIGHT = 56;

const TYPES = [
  { value: null, label: 'All categories' },
  ...ITEM_TYPES.map((type) => ({ value: type, label: TYPE_PLURAL_LABEL[type] })),
];

type Row = { key: string } & (
  | { kind: 'header'; title: string }
  | { kind: 'note'; text: string }
  | { kind: 'covers'; items: Item[]; canChoose: boolean }
);

const openItem = (id: string) => router.push({ pathname: '/item/[id]', params: { id } });

function coverRows(name: string, items: Item[], columns: number, canChoose: boolean): Row[] {
  return Array.from({ length: Math.ceil(items.length / columns) }, (_, index) => ({
    kind: 'covers',
    key: `${name}-${index}`,
    items: items.slice(index * columns, (index + 1) * columns),
    canChoose,
  }));
}

// Gives a year to many completed items at once: the user chooses the year and taps what they finished in it.
export default function YearsScreen() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<Item[] | null>(null);
  const [year, setYear] = useState(() => todayDate().slice(0, 4));
  const [type, setType] = useState<ItemType | null>(null);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  // The last ones that were saved, to undo them.
  const [last, setLast] = useState<{ year: string; items: Item[] } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    await pendingSaves();
    return listItems(db);
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void load().then((list) => {
        if (active) setItems(list);
      });
      return () => {
        active = false;
      };
    }, [load]),
  );

  const { inYear, candidates, undated } = useMemo(() => itemsForYear(items ?? [], Number(year), type), [items, type, year]);

  const contentWidth = window.width - Spacing.lg * 2;
  const columns = Math.max(MIN_COLUMNS, Math.floor((contentWidth + Spacing.sm) / (COVER_MIN_WIDTH + Spacing.sm)));
  const coverWidth = Math.floor((contentWidth - Spacing.sm * (columns - 1)) / columns);
  const coverHeight = coverWidth * 1.5 + Spacing.sm;

  const rows = useMemo((): Row[] => {
    const hidden = undated - candidates.length;
    return [
      ...(inYear.length > 0
        ? [{ kind: 'header', key: 'year', title: `In ${year}` } as const, ...coverRows('year', inYear, columns, false)]
        : []),
      { kind: 'header', key: 'undated', title: 'Without a year' },
      ...coverRows('undated', candidates, columns, true),
      ...(candidates.length === 0
        ? [{ kind: 'note', key: 'none', text: undated === 0 ? 'Everything completed has a year.' : `Nothing could be from ${year}.` } as const]
        : []),
      ...(hidden > 0
        ? [{ kind: 'note', key: 'hidden', text: `${hidden} more started or came out after ${year}.` } as const]
        : []),
    ];
  }, [candidates, columns, inYear, undated, year]);
  const layouts = useMemo(() => {
    let offset = 0;
    return rows.map(({ kind }, index) => {
      const layout = { length: { header: HEADER_HEIGHT, note: NOTE_HEIGHT, covers: coverHeight }[kind], offset, index };
      offset += layout.length;
      return layout;
    });
  }, [coverHeight, rows]);

  const toggle = useCallback((id: string) => {
    setLast(null);
    setSelected((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }, []);

  // What was chosen for one year or category may not be on the screen in another one.
  const chooseYear = (next: string) => {
    setYear(next);
    setSelected(new Set());
    setLast(null);
  };
  const chooseType = (next: ItemType | null) => {
    setType(next);
    setSelected(new Set());
    setLast(null);
  };

  const save = async (chosen: Item[], finishedAt: string | null) => {
    setSaving(true);
    setError(false);
    try {
      const update = chosen.map((item) => ({ item, patch: { finishedAt } }));
      await applyImport(db, { add: [], update, unchanged: 0, deleted: 0 });
      setItems(await load());
      setSelected(new Set());
      setLast(finishedAt === null ? null : { year: finishedAt, items: chosen });
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  };

  if (items === null) return null;

  const years = yearChoices(todayDate());
  const place = years.indexOf(year);
  const chosen = candidates.filter((item) => selected.has(item.id));
  const status = error
    ? 'Nothing was saved. Try again.'
    : chosen.length > 0
      ? `${chosen.length} selected`
      : last
        ? `${last.items.length} set to ${last.year}. ${undated} left.`
        : `${undated} without a year. Tap the ones you finished in ${year}.`;

  return (
    <View style={styles.flex}>
      <View style={styles.header}>
        <View style={styles.row}>
          {/* The years go from the latest to the oldest. */}
          <IconButton
            icon="chevron-back-outline"
            accessibilityLabel="Previous year"
            onPress={() => place < years.length - 1 && chooseYear(years[place + 1])}
          />
          <View style={styles.flex}>
            <Select
              label="Year"
              hideLabel
              options={years.map((value) => ({ value, label: value }))}
              value={year}
              onChange={chooseYear}
            />
          </View>
          <IconButton
            icon="chevron-forward-outline"
            accessibilityLabel="Next year"
            onPress={() => place > 0 && chooseYear(years[place - 1])}
          />
        </View>
        <Select label="Category" hideLabel options={TYPES} value={type} onChange={chooseType} />
      </View>
      <FlatList
        // The key starts each year from the top.
        key={`${year}-${type}-${columns}`}
        data={rows}
        extraData={selected}
        keyExtractor={(row) => row.key}
        renderItem={({ item: row }) => {
          if (row.kind === 'header') {
            return (
              <View style={styles.title}>
                <AppText variant="title" accessibilityRole="header">
                  {row.title}
                </AppText>
              </View>
            );
          }
          if (row.kind === 'note') {
            return (
              <View style={styles.note}>
                <AppText variant="small" tone="muted" numberOfLines={2}>
                  {row.text}
                </AppText>
              </View>
            );
          }
          return (
            <View style={styles.covers}>
              {row.items.map((item) => (
                <CoverTile
                  key={item.id}
                  id={item.id}
                  title={item.title}
                  coverUrl={item.coverUrl}
                  width={coverWidth}
                  // Everything here is completed, so a mark would say nothing.
                  status={null}
                  score={null}
                  onPress={row.canChoose ? toggle : openItem}
                  onLongPress={openItem}
                  selected={row.canChoose ? selected.has(item.id) : undefined}
                />
              ))}
            </View>
          );
        }}
        getItemLayout={(_, index) => layouts[index] ?? { length: 0, offset: 0, index }}
      />
      <View
        style={[
          styles.bar,
          { backgroundColor: colors.surface, borderTopColor: colors.border, paddingBottom: insets.bottom + Spacing.sm },
        ]}>
        <AppText variant="small" tone={error ? 'danger' : 'muted'} accessibilityLiveRegion="polite" style={styles.flex}>
          {status}
        </AppText>
        {chosen.length === 0 && last ? (
          <TextButton label="Undo" loading={saving} onPress={() => void save(last.items, null)} />
        ) : (
          <TextButton
            variant="primary"
            label={`Set ${year}`}
            disabled={chosen.length === 0}
            loading={saving}
            onPress={() => void save(chosen, year)}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  header: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  title: {
    height: HEADER_HEIGHT,
    justifyContent: 'flex-end',
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
  },
  note: {
    height: NOTE_HEIGHT,
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
  },
  // The bottom margin is part of the row height given to getItemLayout.
  covers: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
    paddingHorizontal: Spacing.lg,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
