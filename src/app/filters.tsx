import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/app-text';
import { Chips } from '@/components/ui/chips';
import { Select } from '@/components/ui/select';
import { TextButton } from '@/components/ui/text-button';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { listItems } from '@/lib/db/items';
import { saveSortOrder } from '@/lib/db/preferences';
import {
  canFilterPlatforms,
  countActive,
  filterItems,
  listDecades,
  listFinishYears,
  listMissing,
  listPhysical,
  listPlatforms,
  NO_FILTERS,
  parseFilters,
  parseSort,
  SCORE_CHOICES,
  showsCopies,
  SORT_CHOICES,
  toggleChoice,
  withTypes,
  type CollectionFilters,
} from '@/lib/filters';
import { splitVolumes } from '@/lib/groups';
import { ITEM_TYPES, STATUS_CHOICES, TYPE_PLURAL_LABEL } from '@/lib/tracking';
import type { Item } from '@/lib/types';

const STATUSES = STATUS_CHOICES.map(({ value, label }) => ({ value: value ?? ('none' as const), label }));

// All the filters of the Collection and its order. Nothing changes there until the user taps Show.
export default function FiltersScreen() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ filters?: string; sort?: string; search?: string }>();
  const { search } = params;
  const [filters, setFilters] = useState(() => parseFilters(params.filters));
  const [sort, setSort] = useState(() => parseSort(params.sort));
  // "matches" are the ones that the search of the Collection found.
  const [items, setItems] = useState<{ all: Item[]; matches: Item[] } | null>(null);

  useEffect(() => {
    let active = true;
    void Promise.all([listItems(db), search ? listItems(db, { search }) : null]).then(([all, found]) => {
      if (active) setItems({ all, matches: found ?? all });
    });
    return () => {
      active = false;
    };
  }, [db, search]);

  const count = useMemo(
    () => (items ? splitVolumes(filterItems(items.matches, items.all, filters)).entries.length : null),
    [filters, items],
  );
  // Only what would find something. The books inside a manga are not a category of their own.
  const { types, decades, years } = useMemo(() => {
    const entries = splitVolumes(items?.all ?? []).entries;
    return {
      types: ITEM_TYPES.filter((type) => entries.some((item) => item.type === type)),
      decades: listDecades(entries),
      years: listFinishYears(entries),
    };
  }, [items]);

  // Here the volumes count: they are the physical copies of a manga.
  const physical = useMemo(() => listPhysical(items?.all ?? [], filters), [filters, items]);

  const platforms = useMemo(() => listPlatforms(items?.all ?? [], filters), [filters, items]);
  const missing = listMissing(filters.types).filter(({ value }) => value !== 'system' || types.includes('game'));

  const change = (patch: Partial<CollectionFilters>) => setFilters((current) => ({ ...current, ...patch }));

  const show = () => {
    // Without the saved preference, the app only opens with the usual order next time.
    saveSortOrder(sort).catch(() => {});
    router.dismissTo({
      pathname: '/collection',
      params: { filters: JSON.stringify(filters), sort, applied: String(Date.now()) },
    });
  };

  if (count === null) return null;
  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <TextButton
              variant="plain"
              label="Clear"
              disabled={countActive(filters) === 0}
              onPress={() => setFilters(NO_FILTERS)}
            />
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <Select label="Sort by" options={SORT_CHOICES} value={sort} onChange={setSort} />
        <Chips
          label="Category"
          options={types.map((type) => ({ value: type, label: TYPE_PLURAL_LABEL[type] }))}
          value={filters.types}
          onToggle={(type) => setFilters((current) => withTypes(current, toggleChoice(current.types, type)))}
        />
        <Chips
          label="Status"
          options={STATUSES}
          value={filters.statuses}
          onToggle={(status) => change({ statuses: toggleChoice(filters.statuses, status) })}
        />
        <Chips
          label="Score"
          options={SCORE_CHOICES}
          value={filters.scores}
          onToggle={(score) => change({ scores: toggleChoice(filters.scores, score) })}
        />
        {types.includes('game') && canFilterPlatforms(filters.types) && (
          <Chips
            label="Platform of the games"
            options={platforms}
            value={filters.platforms}
            onToggle={(platform) => change({ platforms: toggleChoice(filters.platforms, platform) })}
          />
        )}
        {physical.length > 0 && (
          <View style={styles.section}>
            <Chips
              label="Physical copy"
              options={physical}
              value={filters.physical}
              onToggle={(format) => change({ physical: toggleChoice(filters.physical, format) })}
            />
            {showsCopies(filters) && (
              <AppText variant="small" tone="muted">
                Each copy is shown on its own, such as the volumes of a manga.
              </AppText>
            )}
          </View>
        )}
        {decades.length > 0 && (
          <Chips
            label="Released"
            options={decades.map((decade) => ({ value: decade, label: `${decade}s` }))}
            value={filters.decades}
            onToggle={(decade) => change({ decades: toggleChoice(filters.decades, decade) })}
          />
        )}
        {years.length > 0 && (
          <View style={styles.section}>
            <Select
              label="Finished in"
              options={[{ value: null, label: 'Any year' }, ...years.map((year) => ({ value: year, label: String(year) }))]}
              value={filters.finished}
              onChange={(finished) => change({ finished })}
            />
            {filters.finished !== null && (
              <AppText variant="small" tone="muted">
                Each season is shown on its own. To date one, use the calendar beside it in the details of its series.
              </AppText>
            )}
          </View>
        )}
        <Chips
          label="Missing data"
          options={missing}
          value={filters.missing}
          onToggle={(choice) => change({ missing: toggleChoice(filters.missing, choice) })}
        />
      </ScrollView>
      <View
        style={[
          styles.bar,
          { backgroundColor: colors.surface, borderTopColor: colors.border, paddingBottom: insets.bottom + Spacing.sm },
        ]}>
        <TextButton variant="primary" label={`Show ${count} ${count === 1 ? 'item' : 'items'}`} onPress={show} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: Spacing.lg,
    gap: Spacing.xl,
  },
  section: {
    gap: Spacing.sm,
  },
  bar: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
