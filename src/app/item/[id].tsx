import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';

import { AchievementsLink } from '@/components/achievements-link';
import { takeCoverPhoto } from '@/components/cover-photo';
import { ItemCover } from '@/components/item-cover';
import { PlatformPicker } from '@/components/platform-picker';
import { ScoreButton } from '@/components/score-button';
import { AppText } from '@/components/ui/app-text';
import { IconButton } from '@/components/ui/icon-button';
import { ListRow } from '@/components/ui/list-row';
import { SavedField } from '@/components/ui/saved-field';
import { Select, type Choice } from '@/components/ui/select';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { deleteLocalCover, isLocalCover, storeCoverPhoto } from '@/lib/covers';
import { getItemById, listGroup, softDeleteItem, updateItem } from '@/lib/db/items';
import { isSeparated, leavePatch } from '@/lib/groups';
import { groupAnime } from '@/lib/import/anime-groups';
import { togglePlatform } from '@/lib/platforms';
import {
  canScore,
  changeStatus,
  FORMAT_LABEL,
  hasProgressTotal,
  ITEM_STATUSES,
  parseDate,
  parseProgress,
  parseTotal,
  PROGRESS_UNIT,
  progressToText,
  progressTotalOf,
  STATUS_LABEL,
  steamAppIdOf,
  stepProgress,
  todayDate,
  TYPE_LABEL,
  type FieldResult,
} from '@/lib/tracking';
import type { Item, ItemCondition, ItemPatch, ItemSource, ItemStatus } from '@/lib/types';

const SOURCE_LABEL: Record<ItemSource, string> = {
  google_books: 'Google Books',
  open_library: 'Open Library',
  igdb: 'IGDB',
  anilist: 'AniList',
  tmdb: 'TMDB',
  steam: 'Steam',
  psn: 'PlayStation',
  playnite: 'Playnite',
  manual: 'Manual entry',
};

const CONDITIONS: Choice<ItemCondition | null>[] = [
  { value: null, label: 'Not set' },
  { value: 'new', label: 'New' },
  { value: 'used', label: 'Used' },
];

const STATUSES: Choice<ItemStatus | null>[] = [
  { value: null, label: 'No status' },
  ...ITEM_STATUSES.map((status) => ({ value: status, label: STATUS_LABEL[status] })),
];

export default function ItemScreen() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [item, setItem] = useState<Item | null | undefined>(undefined);
  // Items of its group, including this one.
  const [groupSize, setGroupSize] = useState(0);
  // Saves run one after the other, so two quick changes never overwrite each other.
  const saveQueue = useRef<Promise<unknown>>(Promise.resolve());

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void getItemById(db, id).then(async (found) => {
        const size = found?.groupId ? (await listGroup(db, found.groupId)).length : 0;
        if (!active) return;
        setItem(found && !found.deletedAt ? found : null);
        setGroupSize(size);
      });
      return () => {
        active = false;
      };
    }, [db, id]),
  );

  if (item === undefined) return null;
  if (item === null) {
    return (
      <View style={styles.missing}>
        <AppText tone="muted">This item is no longer in your collection.</AppText>
      </View>
    );
  }

  // Shows the change at once and saves it in the background.
  const save = (patch: ItemPatch) => {
    if (Object.keys(patch).length === 0) return;
    setItem((current) => (current ? { ...current, ...patch } : current));
    saveQueue.current = saveQueue.current
      .then(() => updateItem(db, item.id, patch))
      .catch(() => Alert.alert('Not saved', 'The last change could not be saved.'));
  };

  // Saves a text field if it is valid; otherwise returns the message to show under it.
  const saveParsed = <T,>(result: FieldResult<T>, toPatch: (value: T | null) => ItemPatch): string | null => {
    if (!result.ok) return result.error;
    save(toPatch(result.value));
    return null;
  };

  // For items without a cover (manual, or no image in the source) or with the wrong cover.
  const changeCover = async () => {
    try {
      const result = await takeCoverPhoto();
      if (result.status === 'denied') {
        Alert.alert('No camera permission', 'Allow camera access in the phone settings.');
        return;
      }
      if (result.status !== 'taken') return;
      const previous = item.coverUrl;
      const updated = await updateItem(db, item.id, { coverUrl: await storeCoverPhoto(result.uri) });
      if (updated) {
        setItem(updated);
        deleteLocalCover(previous);
      }
    } catch {
      Alert.alert('Cover', 'Could not save the photo.');
    }
  };

  const separate = () => {
    save(leavePatch(item));
    setGroupSize(0);
  };

  // Undoes "Separate from group": looks for its seasons again.
  const joinGroup = async () => {
    const previous: ItemPatch = { groupId: item.groupId, groupTitle: item.groupTitle };
    try {
      await saveQueue.current;
      const free = await updateItem(db, item.id, { groupId: null, groupTitle: null });
      if (!free) return;
      const title = await groupAnime(db, free);
      const updated = await getItemById(db, item.id);
      if (!updated) return;
      setItem(updated);
      setGroupSize(updated.groupId ? (await listGroup(db, updated.groupId)).length : 0);
      if (!title) Alert.alert('No other seasons', 'A new season will join this one when you add it.');
    } catch {
      await updateItem(db, item.id, previous);
      Alert.alert('Not grouped', 'AniList did not respond. Try again later.');
    }
  };

  const confirmDelete = () => {
    Alert.alert('Delete item', `"${item.title}" will be removed from your collection.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await softDeleteItem(db, item.id);
          router.back();
        },
      },
    ]);
  };

  const facts = [
    TYPE_LABEL[item.type],
    item.format && FORMAT_LABEL[item.format],
    item.publisher,
    item.releaseYear?.toString(),
    item.pageCount ? `${item.pageCount} pages` : null,
    item.language?.toUpperCase(),
  ].filter(Boolean);
  const unit = PROGRESS_UNIT[item.type];
  const total = progressTotalOf(item);
  const isPhysical = item.type === 'book' || item.type === 'game';

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      {/* The first tap outside a field closes the keyboard, which saves the field before anything else happens. */}
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.top}>
          <ItemCover uri={item.coverUrl} width={112} />
          <View style={styles.topTexts}>
            <AppText variant="title">{item.title}</AppText>
            {item.subtitle ? <AppText tone="muted">{item.subtitle}</AppText> : null}
            {item.creators.length > 0 && <AppText>{item.creators.join(', ')}</AppText>}
            <AppText variant="small" tone="muted">
              {facts.join(' · ')}
            </AppText>
            {item.barcode ? (
              <AppText variant="small" tone="muted">
                ISBN {item.barcode}
              </AppText>
            ) : null}
            {canScore(item.status) && (
              <View style={styles.score}>
                <ScoreButton item={item} onChange={save} />
              </View>
            )}
          </View>
        </View>

        <Select
          label="Status"
          options={STATUSES}
          value={item.status}
          onChange={(status) => save(changeStatus(item, status, todayDate()))}
        />

        {unit !== null && (
          <View style={styles.section}>
            <AppText variant="small" tone="muted">
              Progress ({unit})
            </AppText>
            <View style={styles.row}>
              <IconButton
                icon="remove-outline"
                accessibilityLabel="Decrease progress"
                onPress={() => save({ progress: stepProgress(item, -1) })}
              />
              <View style={styles.flex}>
                <SavedField
                  key={`progress-${item.progress}`}
                  accessibilityLabel="Progress"
                  initialValue={progressToText(item.type, item.progress)}
                  placeholder="0"
                  keyboardType="decimal-pad"
                  onSave={(text) => saveParsed(parseProgress(item.type, text), (progress) => ({ progress }))}
                />
              </View>
              {hasProgressTotal(item.type) && (
                <>
                  <AppText tone="muted">of</AppText>
                  <View style={styles.flex}>
                    <SavedField
                      key={`total-${total}`}
                      accessibilityLabel="Total"
                      initialValue={total === null ? '' : String(total)}
                      placeholder="Total"
                      keyboardType="number-pad"
                      onSave={(text) => saveParsed(parseTotal(text), (progressTotal) => ({ progressTotal }))}
                    />
                  </View>
                </>
              )}
              <IconButton
                icon="add-outline"
                accessibilityLabel="Increase progress"
                onPress={() => save({ progress: stepProgress(item, 1) })}
              />
            </View>
          </View>
        )}

        {steamAppIdOf(item) !== null && (
          <AchievementsLink
            achievements={item.achievements}
            total={item.achievementsTotal}
            onPress={() => router.push({ pathname: '/achievements/[id]', params: { id: item.id } })}
          />
        )}

        {item.type === 'game' && (
          <>
            <PlatformPicker value={item.platforms} onToggle={(platform) => save(togglePlatform(item, platform))} />
            <SavedField
              key={`platform-${item.platform}`}
              label="Other platform"
              initialValue={item.platform ?? ''}
              placeholder="Xbox, Epic Games..."
              onSave={(text) => {
                save({ platform: text.trim() || null });
                return null;
              }}
            />
          </>
        )}

        <View style={[styles.row, styles.alignTop]}>
          <View style={styles.flex}>
            <SavedField
              key={`started-${item.startedAt}`}
              label="Started"
              initialValue={item.startedAt ?? ''}
              placeholder="YYYY-MM-DD"
              maxLength={10}
              onSave={(text) => saveParsed(parseDate(text), (startedAt) => ({ startedAt }))}
            />
          </View>
          <View style={styles.flex}>
            <SavedField
              key={`finished-${item.finishedAt}`}
              label="Finished"
              initialValue={item.finishedAt ?? ''}
              placeholder="YYYY-MM-DD"
              maxLength={10}
              onSave={(text) => saveParsed(parseDate(text), (finishedAt) => ({ finishedAt }))}
            />
          </View>
        </View>

        {isPhysical && item.owned && (
          <Select
            label="Condition"
            options={CONDITIONS}
            value={item.condition}
            onChange={(condition) => save({ condition })}
          />
        )}

        <View style={styles.section}>
          <AppText variant="small" tone="muted">
            Notes
          </AppText>
          <SavedField
            key={`notes-${item.notes}`}
            accessibilityLabel="Notes"
            initialValue={item.notes ?? ''}
            placeholder="Your thoughts, edition, where it is stored..."
            multiline
            style={styles.notes}
            onSave={(text) => {
              save({ notes: text.trim() || null });
              return null;
            }}
          />
        </View>

        {item.description ? (
          <View style={styles.section}>
            <AppText variant="small" tone="muted">
              Description
            </AppText>
            <AppText>{item.description}</AppText>
          </View>
        ) : null}

        <AppText variant="small" tone="muted">
          Data: {SOURCE_LABEL[item.source]}
        </AppText>

        <View style={[styles.actions, { borderTopColor: colors.border }]}>
          {/* A marked platform already says it. */}
          {item.platforms.length === 0 && (
            <ListRow
              icon="checkmark-circle-outline"
              label="I own it"
              detail={item.owned ? 'Yes' : 'No'}
              onPress={() => save({ owned: !item.owned })}
              showChevron={false}
            />
          )}
          {item.groupId && groupSize > 1 && (
            <>
              <ListRow
                icon="layers-outline"
                label="See the whole group"
                detail={String(groupSize)}
                onPress={() => router.push({ pathname: '/group/[id]', params: { id: item.groupId ?? '' } })}
              />
              <ListRow icon="remove-circle-outline" label="Separate from group" onPress={separate} showChevron={false} />
            </>
          )}
          {groupSize < 2 && (
            <ListRow
              icon="albums-outline"
              label="Group with other items"
              onPress={() => router.push({ pathname: '/group-items', params: { ids: item.id } })}
            />
          )}
          {isSeparated(item) && (
            <ListRow
              icon="layers-outline"
              label="Group with its seasons"
              onPress={() => void joinGroup()}
              showChevron={false}
            />
          )}
          <ListRow
            icon="camera-outline"
            label={isLocalCover(item.coverUrl) ? 'Change cover photo' : 'Take cover photo'}
            onPress={() => void changeCover()}
            showChevron={false}
          />
          <ListRow icon="trash-outline" label="Delete from collection" tone="danger" onPress={confirmDelete} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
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
  missing: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  top: {
    flexDirection: 'row',
    gap: Spacing.lg,
  },
  topTexts: {
    flex: 1,
    gap: Spacing.xs,
  },
  section: {
    gap: Spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  alignTop: {
    alignItems: 'flex-start',
  },
  flex: {
    flex: 1,
  },
  score: {
    alignItems: 'flex-start',
    paddingTop: Spacing.sm,
  },
  notes: {
    minHeight: 88,
    paddingTop: Spacing.md,
    textAlignVertical: 'top',
  },
  actions: {
    borderTopWidth: StyleSheet.hairlineWidth,
    marginHorizontal: -Spacing.lg,
  },
});
