import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useMemo, useState } from 'react';
import { Alert, FlatList, StyleSheet, View } from 'react-native';

import { CoverDialog, type CoverChoice, type CoverOrigin } from '@/components/cover-dialog';
import { pickCoverPhoto, takeCoverPhoto } from '@/components/cover-photo';
import { ItemCover } from '@/components/item-cover';
import { ITEM_ROW_HEIGHT, ItemRow } from '@/components/item-row';
import { openItem } from '@/components/open-item';
import { OrderRow } from '@/components/order-row';
import { TrackingLine } from '@/components/tracking-line';
import { AppText } from '@/components/ui/app-text';
import { ListRow } from '@/components/ui/list-row';
import { ScoreBadge } from '@/components/ui/score-badge';
import { TextButton } from '@/components/ui/text-button';
import { Spacing } from '@/constants/theme';
import { useItemSaver } from '@/hooks/use-item-saver';
import { deleteLocalCover, isLocalCover, storeCoverPhoto } from '@/lib/covers';
import { applyImport, listGroup } from '@/lib/db/items';
import { pendingSaves } from '@/lib/db/save-queue';
import {
  clearOrder,
  coverUpdates,
  groupType,
  moveMember,
  splitVolumes,
  summarizeGroup,
  toGroup,
  type ItemGroup,
} from '@/lib/groups';
import type { ImportUpdate } from '@/lib/import/plan';
import { TYPE_LABEL } from '@/lib/tracking';
import { describeMissing } from '@/lib/volumes';

// All the items of a group, such as the seasons of an anime or the volumes of a manga. Each one is tracked in its own detail screen.
export default function GroupScreen() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [group, setGroup] = useState<ItemGroup | null | undefined>(undefined);
  // The rows show their place in the group, to change it, instead of opening the item.
  const [isArranging, setIsArranging] = useState(false);
  const [isChoosingCover, setIsChoosingCover] = useState(false);
  const saveItem = useItemSaver();

  const load = useCallback(async () => {
    await pendingSaves();
    const items = await listGroup(db, id);
    return items.length > 0 ? toGroup(id, items) : null;
  }, [db, id]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void load().then((loaded) => {
        if (active) setGroup(loaded);
      });
      return () => {
        active = false;
      };
    }, [load]),
  );

  const items = group?.items;
  const positions = useMemo(
    () => (items ?? []).map((_, index) => ({ value: index + 1, label: String(index + 1) })),
    [items],
  );

  // Swiping in the details goes through the whole group.
  const openMember = useCallback((memberId: string) => openItem(memberId, items?.map((item) => item.id)), [items]);

  // Shows the new order at once and saves it in the background.
  const saveOrder = useCallback(
    (updates: ImportUpdate[]) => {
      const patches = new Map(updates.map(({ item, patch }) => [item.id, patch]));
      setGroup((current) =>
        current ? toGroup(current.id, current.items.map((item) => ({ ...item, ...patches.get(item.id) }))) : current,
      );
      for (const { item, patch } of updates) saveItem(item.id, patch);
    },
    [saveItem],
  );
  const move = useCallback(
    (from: number, to: number) => {
      if (items && from !== to) saveOrder(moveMember(items, from - 1, to - 1));
    },
    [items, saveOrder],
  );

  if (group === undefined) return null;
  if (group === null) {
    return (
      <View style={styles.missing}>
        <AppText tone="muted">This group is no longer in your collection.</AppText>
      </View>
    );
  }

  const saveCover = async (coverUrl: string | null) => {
    const previous = group.coverUrl;
    await pendingSaves();
    await applyImport(db, { add: [], update: coverUpdates(group.items, coverUrl), unchanged: 0, deleted: 0 });
    if (previous !== coverUrl) deleteLocalCover(previous);
    setGroup(await load());
  };

  const showCoverError = () => Alert.alert('Cover', 'Could not save the cover.');

  const chooseCover = async (origin: CoverOrigin) => {
    try {
      const result = await (origin === 'camera' ? takeCoverPhoto() : pickCoverPhoto());
      if (result.status === 'denied') {
        Alert.alert('No camera permission', 'Allow camera access in the phone settings.');
        return;
      }
      if (result.status === 'taken') await saveCover(await storeCoverPhoto(result.uri));
    } catch {
      showCoverError();
    }
  };

  // A photo is copied: the item deletes its own file when its cover changes.
  const copyItemCover = async ({ coverUrl }: CoverChoice) => {
    try {
      await saveCover(isLocalCover(coverUrl) ? await storeCoverPhoto(coverUrl) : coverUrl);
    } catch {
      showCoverError();
    }
  };

  const { coverUrl, count, years, status, progress, progressTotal, score } = summarizeGroup(group);
  const isArranged = group.items.some((item) => item.groupOrder !== null);
  const type = groupType(group.items);
  const manga = group.items.find((item) => item.type === 'manga');
  const missing = manga ? describeMissing(splitVolumes(group.items).volumes, manga.volumesTotal) : null;
  return (
    <>
      <FlatList
        data={group.items}
        extraData={isArranging}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) =>
          isArranging ? (
            <OrderRow
              title={item.title}
              detail={item.releaseYear?.toString() ?? null}
              coverUrl={item.coverUrl}
              position={index + 1}
              positions={positions}
              onMove={move}
            />
          ) : (
            <ItemRow item={item} showType={false} onPress={openMember} />
          )
        }
        // The header has a variable height, so only the rows after it are predictable.
        initialNumToRender={Math.ceil(800 / ITEM_ROW_HEIGHT)}
        ListHeaderComponent={
          <>
            <View style={styles.top}>
              <ItemCover uri={coverUrl} width={112} />
              <View style={styles.texts}>
                <AppText variant="title">{group.title}</AppText>
                <AppText variant="small" tone="muted">
                  {[TYPE_LABEL[type], count, years].filter(Boolean).join(' · ')}
                </AppText>
                <TrackingLine tracking={{ type, status, progress, progressTotal }} />
                {missing && (
                  <AppText variant="small" tone="muted">
                    Missing: {missing}
                  </AppText>
                )}
                {score !== null && (
                  <View style={styles.score}>
                    <ScoreBadge score={score} size="detail" />
                    {/* The score of a manga is its own. */}
                    {!manga && <AppText tone="muted">Average</AppText>}
                  </View>
                )}
              </View>
            </View>
            {isArranging ? (
              <View style={styles.arranging}>
                <AppText variant="small" tone="muted">
                  Tap the number of an item and choose its new place.
                </AppText>
                <View style={styles.buttons}>
                  <TextButton
                    label="Sort automatically"
                    disabled={!isArranged}
                    onPress={() => saveOrder(clearOrder(group.items))}
                    style={styles.button}
                  />
                  <TextButton
                    variant="primary"
                    label="Done"
                    onPress={() => setIsArranging(false)}
                    style={styles.button}
                  />
                </View>
              </View>
            ) : (
              <>
                {manga && (
                  <ListRow
                    icon="library-outline"
                    label="Volumes I have"
                    onPress={() => router.push({ pathname: '/volumes/[id]', params: { id: manga.id } })}
                  />
                )}
                <ListRow
                  icon="create-outline"
                  label="Edit group"
                  onPress={() => router.push({ pathname: '/group-items', params: { ids: group.items[0].id } })}
                />
                <ListRow
                  icon="swap-vertical-outline"
                  label="Change order"
                  onPress={() => setIsArranging(true)}
                  showChevron={false}
                />
                <ListRow
                  icon="image-outline"
                  label="Change cover"
                  onPress={() => setIsChoosingCover(true)}
                  showChevron={false}
                />
              </>
            )}
          </>
        }
      />
      {isChoosingCover && (
        <CoverDialog
          title="Cover of the group"
          onClose={() => setIsChoosingCover(false)}
          onChoose={(origin) => void chooseCover(origin)}
          choices={group.items.flatMap(({ id: itemId, title, coverUrl: uri }) =>
            uri ? [{ id: itemId, title, coverUrl: uri }] : [],
          )}
          onChooseItem={(choice) => void copyItemCover(choice)}
          onReset={group.coverUrl ? () => void saveCover(null).catch(showCoverError) : undefined}
        />
      )}
    </>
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
  arranging: {
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.lg,
  },
  buttons: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  button: {
    flex: 1,
  },
});
