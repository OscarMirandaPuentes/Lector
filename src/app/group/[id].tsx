import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { ItemCover } from '@/components/item-cover';
import { ITEM_ROW_HEIGHT, ItemRow } from '@/components/item-row';
import { TrackingLine } from '@/components/tracking-line';
import { AppText } from '@/components/ui/app-text';
import { ListRow } from '@/components/ui/list-row';
import { ScoreBadge } from '@/components/ui/score-badge';
import { Spacing } from '@/constants/theme';
import { listGroup } from '@/lib/db/items';
import { summarizeGroup, toGroup, type ItemGroup } from '@/lib/groups';
import { TYPE_LABEL } from '@/lib/tracking';

const openItem = (id: string) => router.push({ pathname: '/item/[id]', params: { id } });

// All the items of a group, such as the seasons of an anime. Each one is tracked in its own detail screen.
export default function GroupScreen() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [group, setGroup] = useState<ItemGroup | null | undefined>(undefined);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void listGroup(db, id).then((items) => {
        if (active) setGroup(items.length > 0 ? toGroup(id, items) : null);
      });
      return () => {
        active = false;
      };
    }, [db, id]),
  );

  if (group === undefined) return null;
  if (group === null) {
    return (
      <View style={styles.missing}>
        <AppText tone="muted">This group is no longer in your collection.</AppText>
      </View>
    );
  }

  const { coverUrl, count, years, status, progress, progressTotal, score } = summarizeGroup(group);
  return (
    <FlatList
      data={group.items}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => <ItemRow item={item} showType={false} onPress={openItem} />}
      // The header has a variable height, so only the rows after it are predictable.
      initialNumToRender={Math.ceil(800 / ITEM_ROW_HEIGHT)}
      ListHeaderComponent={
        <>
          <View style={styles.top}>
            <ItemCover uri={coverUrl} width={112} />
            <View style={styles.texts}>
              <AppText variant="title">{group.title}</AppText>
              <AppText variant="small" tone="muted">
                {[TYPE_LABEL[group.items[0].type], count, years].filter(Boolean).join(' · ')}
              </AppText>
              <TrackingLine tracking={{ type: group.items[0].type, status, progress, progressTotal }} />
              {score !== null && (
                <View style={styles.score}>
                  <ScoreBadge score={score} size="detail" />
                  <AppText tone="muted">Average</AppText>
                </View>
              )}
            </View>
          </View>
          <ListRow
            icon="create-outline"
            label="Edit group"
            onPress={() => router.push({ pathname: '/group-items', params: { ids: group.items[0].id } })}
          />
        </>
      }
    />
  );
}

const styles = StyleSheet.create({
  missing: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  top: {
    flexDirection: 'row',
    gap: Spacing.lg,
    padding: Spacing.lg,
  },
  texts: {
    flex: 1,
    gap: Spacing.xs,
  },
  score: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingTop: Spacing.sm,
  },
});
