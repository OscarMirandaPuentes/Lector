import { router, useFocusEffect, useIsFocused } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useItemSaver } from '@/hooks/use-item-saver';
import { useTheme } from '@/hooks/use-theme';
import { deleteLocalCover, storeCoverPhoto } from '@/lib/covers';
import { getItemById, listGroup, softDeleteItem, updateItem } from '@/lib/db/items';
import { pendingSaves } from '@/lib/db/save-queue';
import { hasEpisodes } from '@/lib/episodes';
import { countVolumes, isSeparated, leavePatch, sortMembers, splitVolumes, volumesLabel } from '@/lib/groups';
import { groupAnime } from '@/lib/import/anime-groups';
import { togglePhysical } from '@/lib/physical';
import { copiesPatch } from '@/lib/platforms';
import {
  animeRows,
  dateSeason,
  getSavedSeasons,
  hasSeasons,
  loadSeasons,
  markSeason,
  rateSeason,
  seriesRows,
  type SavedSeasons,
} from '@/lib/seasons';
import {
  canScore,
  changeScore,
  changeStatus,
  FORMAT_LABEL,
  hasProgressTotal,
  parseProgress,
  parseTotal,
  PROGRESS_UNIT,
  progressToText,
  progressTotalOf,
  steamAppIdOf,
  stepProgress,
  todayDate,
  TYPE_LABEL,
  type FieldResult,
} from '@/lib/tracking';
import type { Item, ItemPatch } from '@/lib/types';
import { groupVolumes, MAX_VOLUMES } from '@/lib/volumes';

import { CoverBackdrop } from './cover-backdrop';
import { CoverButton } from './cover-button';
import type { CoverOrigin } from './cover-dialog';
import { pickCoverPhoto, takeCoverPhoto } from './cover-photo';
import { DetailBar, useDetailBarHeight, type DetailBarLook } from './detail-bar';
import { FinishField } from './finish-field';
import { GameCopyPicker } from './game-copy-picker';
import { openItem } from './open-item';
import { PhysicalPicker } from './physical-picker';
import { PlatformPicker } from './platform-picker';
import { ScoreButton } from './score-button';
import { SeasonList } from './season-list';
import { StatusPill } from './status-pill';
import { AppText } from './ui/app-text';
import { DateField } from './ui/date-field';
import { IconButton } from './ui/icon-button';
import { ListRow } from './ui/list-row';
import { SavedField } from './ui/saved-field';
import { TextButton } from './ui/text-button';

// Height of the cover behind the header: relative to the width of the screen, with a limit for wide screens.
const BACKDROP_RATIO = 1.1;
const BACKDROP_MAX_PART = 0.55;
const EMPTY_BACKDROP_RATIO = 0.4;

type ItemDetailProps = {
  id: string;
  // False for the pages beside the one on the screen, which are ready for the next swipe.
  isActive: boolean;
};

// Details of an item, with everything that the user can change. The screen is src/app/item/[id].tsx.
export function ItemDetail({ id, isActive }: ItemDetailProps) {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const window = useWindowDimensions();
  const isFocused = useIsFocused();
  const barHeight = useDetailBarHeight();
  const [item, setItem] = useState<Item | null | undefined>(undefined);
  // Items of its group, including this one.
  const [group, setGroup] = useState<Item[]>([]);
  const groupSize = group.length;
  const [seasons, setSeasons] = useState<SavedSeasons | null>(null);
  // The title went under the bar, so the bar shows it.
  const [isScrolled, setIsScrolled] = useState(false);
  const isLoaded = useRef(false);
  const saveItem = useItemSaver();

  useFocusEffect(
    useCallback(() => {
      // The pages beside the one on the screen read their item only once. It is read again when its page comes to the
      // screen, because the list of seasons of another page may have changed it.
      if (!isActive && isLoaded.current) return;
      let active = true;
      // Another screen may have just changed it, such as the one of its episodes.
      void pendingSaves()
        .then(() => getItemById(db, id))
        .then(async (found) => {
          const members = found?.groupId ? await listGroup(db, found.groupId) : [];
          if (!active) return;
          isLoaded.current = true;
          setItem(found && !found.deletedAt ? found : null);
          setGroup(members);
        });
      return () => {
        active = false;
      };
    }, [db, id, isActive]),
  );

  const seriesId = item && hasSeasons(item) ? item.sourceId : null;
  useEffect(() => {
    if (seriesId === null) return;
    let active = true;
    const show = (loaded: SavedSeasons | null) => {
      if (active) setSeasons(loaded);
    };
    // The saved seasons are shown at once. TMDB is only asked for the page on the screen.
    void getSavedSeasons(db, id)
      .then(async (saved) => {
        show(saved);
        if (active && isActive) show(await loadSeasons(db, { id, sourceId: seriesId }));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [db, id, seriesId, isActive]);

  if (item === undefined) return null;
  if (item === null) {
    return (
      <View style={styles.screen}>
        <View style={styles.missing}>
          <AppText tone="muted">This item is no longer in your collection.</AppText>
        </View>
        <DetailBar title="" look="solid" />
      </View>
    );
  }

  // Shows the change at once and saves it in the background.
  const save = (patch: ItemPatch) => {
    if (Object.keys(patch).length === 0) return;
    setItem((current) => (current ? { ...current, ...patch } : current));
    saveItem(item.id, patch);
  };

  // Saves a text field if it is valid; otherwise returns the message to show under it.
  const saveParsed = <T,>(result: FieldResult<T>, toPatch: (value: T | null) => ItemPatch): string | null => {
    if (!result.ok) return result.error;
    save(toPatch(result.value));
    return null;
  };

  // For items without a cover (manual, or no image in the source) or with the wrong cover.
  const changeCover = async (origin: CoverOrigin) => {
    try {
      const result = await (origin === 'camera' ? takeCoverPhoto() : pickCoverPhoto());
      if (result.status === 'denied') {
        Alert.alert('No camera permission', 'Allow camera access in the phone settings.');
        return;
      }
      if (result.status !== 'taken') return;
      const previous = item.coverUrl;
      await pendingSaves();
      const updated = await updateItem(db, item.id, { coverUrl: await storeCoverPhoto(result.uri) });
      if (updated) {
        setItem(updated);
        deleteLocalCover(previous);
      }
    } catch {
      Alert.alert('Cover', 'Could not save the photo.');
    }
  };

  const isAnime = item.type === 'anime';
  // With the last changes of this item. The group was read when the screen opened.
  const members = group.map((member) => (member.id === item.id ? item : member));

  // Changes another season of the anime from its row.
  const saveMember = (memberId: string, toPatch: (member: Item) => ItemPatch) => {
    const member = members.find((other) => other.id === memberId);
    if (!member) return;
    const patch = toPatch(member);
    if (memberId === item.id) {
      save(patch);
    } else if (Object.keys(patch).length > 0) {
      setGroup((current) => current.map((other) => (other.id === memberId ? { ...other, ...patch } : other)));
      saveItem(memberId, patch);
    }
  };

  const separate = () => {
    save(leavePatch(item));
    setGroup([]);
  };

  // Undoes "Separate from group": looks for its seasons or its volumes again.
  const joinGroup = async () => {
    const previous: ItemPatch = { groupId: item.groupId, groupTitle: item.groupTitle };
    try {
      await pendingSaves();
      const free = await updateItem(db, item.id, { groupId: null, groupTitle: null });
      if (!free) return;
      const title = isAnime ? await groupAnime(db, free) : (await groupVolumes(db, free)).group;
      const updated = await getItemById(db, item.id);
      if (!updated) return;
      setItem(updated);
      setGroup(updated.groupId ? await listGroup(db, updated.groupId) : []);
      if (!title) {
        const [some, one] = isAnime ? ['seasons', 'season'] : ['volumes', 'volume'];
        Alert.alert(`No other ${some}`, `A new ${one} will join this one when you add it.`);
      }
    } catch {
      await updateItem(db, item.id, previous);
      Alert.alert('Not grouped', isAnime ? 'AniList did not respond. Try again later.' : 'Try again.');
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
  const volumes = item.type === 'manga' ? countVolumes(splitVolumes(group).volumes) : 0;
  const saveVolume = (text: string): string | null => {
    const result = parseTotal(text);
    if (result.ok && (result.value ?? 0) > MAX_VOLUMES) return `Up to ${MAX_VOLUMES}.`;
    return saveParsed(result, (volume) => ({ volume }));
  };
  const hasCover = item.coverUrl !== null;
  const backdropHeight = Math.round(
    Math.min(window.width * (hasCover ? BACKDROP_RATIO : EMPTY_BACKDROP_RATIO), window.height * BACKDROP_MAX_PART),
  );
  // The text starts where the cover has almost faded out.
  const headerTop = Math.max(barHeight, backdropHeight - Spacing.xxl);
  const barLook: DetailBarLook = isScrolled ? 'solid' : hasCover ? 'cover' : 'plain';

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      {/* The first tap outside a field closes the keyboard, which saves the field before anything else happens. */}
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: headerTop }]}
        scrollEventThrottle={16}
        onScroll={({ nativeEvent }) => setIsScrolled(nativeEvent.contentOffset.y > headerTop - barHeight + Spacing.lg)}>
        <CoverBackdrop uri={item.coverUrl} width={window.width} height={backdropHeight} />
        <View style={styles.top}>
          <AppText variant="heading" accessibilityRole="header" style={styles.centered}>
            {item.title}
          </AppText>
          {item.subtitle ? (
            <AppText tone="muted" style={styles.centered}>
              {item.subtitle}
            </AppText>
          ) : null}
          {item.creators.length > 0 && <AppText style={styles.centered}>{item.creators.join(', ')}</AppText>}
          <AppText variant="small" tone="muted" style={styles.centered}>
            {facts.join(' · ')}
          </AppText>
          {item.barcode ? (
            <AppText variant="small" tone="muted">
              ISBN {item.barcode}
            </AppText>
          ) : null}
          <View style={styles.tracking}>
            <StatusPill
              type={item.type}
              status={item.status}
              onChange={(status) => save(changeStatus(item, status, todayDate(), seasons?.released))}
            />
            {canScore(item.status) && <ScoreButton item={item} onChange={save} />}
          </View>
        </View>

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

        {item.type === 'book' && groupSize > 1 && (
          <SavedField
            key={`volume-${item.volume}`}
            label="Volume"
            initialValue={item.volume === null ? '' : String(item.volume)}
            placeholder="Number in its series"
            keyboardType="number-pad"
            maxLength={3}
            onSave={saveVolume}
          />
        )}

        {seriesId !== null && seasons && seasons.seasons.length > 0 && (
          <SeasonList
            title="Seasons"
            rows={seriesRows(item, seasons)}
            onOpen={(season) => router.push({ pathname: '/episodes/[id]', params: { id: item.id, season } })}
            onMark={(season) => save(markSeason(item, seasons, Number(season)))}
            onScore={(season, score) => save(rateSeason(item, Number(season), score))}
            onFinish={(season, finishedAt) => save(dateSeason(item, Number(season), finishedAt))}
          />
        )}
        {isAnime && groupSize > 1 && (
          <SeasonList
            title={members.every((member) => member.format === 'tv') ? 'Seasons' : 'Seasons and more'}
            rows={animeRows(members, item.id, todayDate())}
            onOpen={(memberId) => openItem(memberId, sortMembers(members).map((member) => member.id))}
            onMark={(memberId) => saveMember(memberId, (member) => changeStatus(member, 'completed', todayDate()))}
            onScore={(memberId, score) => saveMember(memberId, (member) => changeScore(member, score))}
            onFinish={(memberId, finishedAt) => saveMember(memberId, () => ({ finishedAt }))}
          />
        )}

        {hasEpisodes(item) && (
          <TextButton
            icon="list-outline"
            label="Episodes"
            onPress={() => router.push({ pathname: '/episodes/[id]', params: { id: item.id } })}
          />
        )}

        {steamAppIdOf(item) !== null && (
          <TextButton
            icon="trophy-outline"
            label="Achievements"
            onPress={() => router.push({ pathname: '/achievements/[id]', params: { id: item.id } })}
          />
        )}

        {item.type === 'game' && (
          <PlatformPicker value={item} onChange={(copies) => save(copiesPatch(copies))} />
        )}

        <View style={styles.row}>
          <View style={styles.flex}>
            <DateField
              label="Started"
              value={item.startedAt}
              maximum={item.finishedAt}
              onChange={(startedAt) => save({ startedAt })}
            />
          </View>
          <View style={styles.flex}>
            <FinishField item={item} onChange={(finishedAt) => save({ finishedAt })} />
          </View>
        </View>

        {/* The physical copies of a manga are its volumes. */}
        {item.type === 'manga' ? (
          <View style={styles.section}>
            <AppText variant="small" tone="muted">
              Physical copy
            </AppText>
            <TextButton
              icon="library-outline"
              label={volumes > 0 || item.volumesTotal ? `I have ${volumesLabel(volumes, item.volumesTotal)}` : 'Volumes I have'}
              onPress={() => router.push({ pathname: '/volumes/[id]', params: { id: item.id } })}
            />
          </View>
        ) : item.type === 'game' ? (
          <GameCopyPicker value={item} onChange={(copies) => save(copiesPatch(copies))} />
        ) : (
          <PhysicalPicker type={item.type} value={item.physical} onToggle={(format) => save(togglePhysical(item, format))} />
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

        <View style={[styles.actions, { borderTopColor: colors.border }]}>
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
              label={isAnime ? 'Group with its seasons' : 'Group with its volumes'}
              onPress={() => void joinGroup()}
              showChevron={false}
            />
          )}
          <ListRow icon="trash-outline" label="Delete from collection" tone="danger" onPress={confirmDelete} />
        </View>
      </ScrollView>
      <DetailBar
        title={item.title}
        look={barLook}
        right={
          <CoverButton
            hasCover={hasCover}
            tone={barLook === 'cover' ? 'overlay' : 'default'}
            onChoose={(origin) => void changeCover(origin)}
          />
        }
      />
      {/* Light text over the dark top of the cover. Only here: another page or screen may be the visible one. */}
      {isActive && isFocused && <StatusBar style={barLook === 'cover' ? 'light' : 'auto'} />}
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
    alignItems: 'center',
    gap: Spacing.xs,
  },
  centered: {
    textAlign: 'center',
  },
  tracking: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingTop: Spacing.md,
  },
  section: {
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
