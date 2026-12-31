import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, View } from 'react-native';

import { ItemCover } from '@/components/item-cover';
import { ITEM_ROW_HEIGHT } from '@/components/item-row';
import { openItem } from '@/components/open-item';
import { AppText } from '@/components/ui/app-text';
import { IconButton } from '@/components/ui/icon-button';
import { ProgressLine } from '@/components/ui/progress-line';
import { Select, type Choice } from '@/components/ui/select';
import { SavedField } from '@/components/ui/saved-field';
import { TextButton } from '@/components/ui/text-button';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { applyImport, getItemById, listGroup, softDeleteItem, updateItem } from '@/lib/db/items';
import { pendingSaves } from '@/lib/db/save-queue';
import { countVolumes, isSeparated, volumesLabel } from '@/lib/groups';
import { PHYSICAL_FORMATS, PHYSICAL_LABEL } from '@/lib/physical';
import { parseTotal } from '@/lib/tracking';
import type { Item, PhysicalFormat } from '@/lib/types';
import {
  coverPatches,
  groupVolumes,
  hasOwnData,
  lastFormat,
  listVolumes,
  MAX_VOLUMES,
  planVolumes,
  searchVolumeCovers,
  updateVolumesTotal,
  type VolumeRow,
} from '@/lib/volumes';

const COVER_WIDTH = 48;

const FORMATS: Choice<PhysicalFormat | null>[] = [
  { value: null, label: 'Not physical' },
  ...PHYSICAL_FORMATS.book.map((format) => ({ value: format, label: PHYSICAL_LABEL[format] })),
];

type Series = { manga: Item; books: Item[] };

// Which volumes of a manga the user has: one row per number, with a check. Each volume is a book with its own details.
export default function VolumesScreen() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [series, setSeries] = useState<Series | null | undefined>(undefined);
  const [from, setFrom] = useState('1');
  // Null while the user has not typed it: the total of the manga.
  const [typedTo, setTypedTo] = useState<string | null>(null);
  // What the volumes added here are. Undefined while the user has not chosen it: the same as the last volume.
  const [chosenFormat, setChosenFormat] = useState<PhysicalFormat | null | undefined>(undefined);
  // What is missing to add the range.
  const [formError, setFormError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  // After a search, the volumes that still have no cover were not found.
  const [searched, setSearched] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  // The changes are saved one after the other, each one over what the previous one left.
  const queueRef = useRef<Promise<boolean>>(Promise.resolve(true));
  // Searched once while the screen is open.
  const coversRef = useRef<Promise<ReadonlyMap<number, string>> | null>(null);

  const load = useCallback(async (): Promise<Series | null> => {
    await pendingSaves();
    const found = await getItemById(db, id);
    if (!found || found.deletedAt || found.type !== 'manga') return null;
    // The loose volumes that were already in the collection.
    const manga = found.groupId === null ? (await groupVolumes(db, found)).item : found;
    const members = manga.groupId && !isSeparated(manga) ? await listGroup(db, manga.groupId) : [];
    return { manga, books: members.filter((item) => item.type === 'book') };
  }, [db, id]);

  // Resolves with false if the change could not be saved.
  const change = useCallback(
    (task: (current: Series) => Promise<unknown>): Promise<boolean> => {
      const saved = queueRef.current.then(async () => {
        const current = await load();
        if (current) await task(current);
        setSeries(await load());
      });
      queueRef.current = saved.then(
        () => true,
        () => {
          setNotice('The last change could not be saved. Try again.');
          return false;
        },
      );
      return queueRef.current;
    },
    [load],
  );

  useFocusEffect(
    useCallback(() => {
      void change(async () => {});
    }, [change]),
  );

  // Without a connection, the user can still type the total.
  useEffect(() => {
    getItemById(db, id)
      .then(async (manga) => {
        if (manga?.type === 'manga' && (await updateVolumesTotal(db, manga)) !== manga) await change(async () => {});
      })
      .catch(() => {});
  }, [db, id, change]);

  const findCovers = useCallback(async () => {
    setSearching(true);
    try {
      const current = await load();
      if (!current) return;
      coversRef.current ??= searchVolumeCovers(current.manga, current.books);
      const covers = await coversRef.current;
      await change(({ books }) =>
        applyImport(db, { add: [], update: coverPatches(books, covers), unchanged: 0, deleted: 0 }),
      );
      setSearched(true);
    } catch {
      coversRef.current = null;
      setNotice('The covers could not be searched. Check your connection and try again.');
    } finally {
      setSearching(false);
    }
  }, [change, db, load]);

  const save = useCallback(
    (numbers: number[]) => {
      setNotice(null);
      return change(({ manga, books }) => {
        const format = chosenFormat === undefined ? lastFormat(books) : chosenFormat;
        return applyImport(db, planVolumes(manga, books, numbers, format));
      });
    },
    [change, chosenFormat, db],
  );

  const add = useCallback(
    async (numbers: number[]) => {
      await save(numbers);
      await findCovers();
    },
    [findCovers, save],
  );

  const toggle = useCallback(
    ({ volume, item }: VolumeRow) => {
      if (!item) {
        if (volume !== null) void add([volume]);
        return;
      }
      const remove = () => void change(() => softDeleteItem(db, item.id));
      if (!hasOwnData(item)) {
        remove();
        return;
      }
      Alert.alert('Remove volume', `"${item.title}" will be removed from your collection, with its status and notes.`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: remove },
      ]);
    },
    [add, change, db],
  );

  const total = series?.manga.volumesTotal ?? null;
  const rows = useMemo(() => (series ? listVolumes(series.books, total) : []), [series, total]);
  // Swiping in the details goes through the volumes that the user has.
  const openVolume = useCallback((itemId: string) => openItem(itemId, rows.flatMap(({ item }) => item?.id ?? [])), [rows]);

  if (series === undefined) return null;
  if (series === null) {
    return (
      <View style={styles.missing}>
        <AppText tone="muted">This manga is no longer in your collection.</AppText>
      </View>
    );
  }

  const { manga, books } = series;
  const owned = countVolumes(books);
  const to = typedTo ?? (total === null ? '' : String(total));
  const lacksCovers = books.some((book) => book.volume !== null && !book.coverUrl);
  const format = chosenFormat === undefined ? lastFormat(books) : chosenFormat;

  // Null, with a message, if the fields are not a range.
  const readRange = (): number[] | null => {
    const [first, last] = [from, to].map((text) => (/^\d{1,3}$/.test(text.trim()) ? Number(text) : 0));
    const isValid = first >= 1 && last >= first;
    setFormError(isValid ? null : 'Type the first and the last volume.');
    return isValid ? Array.from({ length: last - first + 1 }, (_, index) => first + index) : null;
  };

  const addRange = () => {
    const numbers = readRange();
    if (numbers) void add(numbers);
  };

  // The covers come from the camera, so they are not searched.
  const photographRange = async () => {
    const numbers = readRange();
    if (!numbers) return;
    const isAdding = numbers.some((number) => books.every((book) => book.volume !== number));
    if (isAdding && format === null) {
      setFormError('Choose what the new volumes are: paperback, hardcover...');
      return;
    }
    if (!(await save(numbers))) return;
    router.push({
      pathname: '/volume-photos/[id]',
      params: { id: manga.id, from: numbers[0], to: numbers[numbers.length - 1] },
    });
  };

  const saveTotal = (text: string): string | null => {
    const result = parseTotal(text);
    if (!result.ok) return result.error;
    if ((result.value ?? 0) > MAX_VOLUMES) return `Up to ${MAX_VOLUMES}.`;
    void change(() => updateItem(db, manga.id, { volumesTotal: result.value || null }));
    return null;
  };

  return (
    <FlatList
      data={rows}
      keyExtractor={(row) => row.key}
      renderItem={({ item: row }) => <Volume row={row} onOpen={openVolume} onToggle={toggle} />}
      // The header has a variable height, so only the rows after it are predictable.
      initialNumToRender={Math.ceil(800 / ITEM_ROW_HEIGHT)}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <View style={styles.header}>
          <AppText variant="title">{manga.title}</AppText>
          <View style={styles.row}>
            {total !== null && <ProgressLine ratio={Math.min(1, owned / total)} />}
            <AppText variant="small" tone="muted">
              {volumesLabel(owned, total)}
            </AppText>
          </View>
          <View style={styles.fields}>
            <View style={styles.flex}>
              <TextField label="I have from" value={from} onChangeText={setFrom} keyboardType="number-pad" maxLength={3} />
            </View>
            <View style={styles.flex}>
              <TextField label="To" value={to} onChangeText={setTypedTo} keyboardType="number-pad" maxLength={3} />
            </View>
          </View>
          <Select
            label="New volumes are"
            options={FORMATS}
            value={format}
            onChange={(next) => {
              setFormError(null);
              setChosenFormat(next);
            }}
          />
          {formError && (
            <AppText variant="small" tone="danger">
              {formError}
            </AppText>
          )}
          <View style={styles.fields}>
            <TextButton label="Add" onPress={addRange} style={styles.flex} />
            <TextButton
              icon="camera-outline"
              label="Take photos"
              onPress={() => void photographRange()}
              style={styles.flex}
            />
          </View>
          <AppText variant="small" tone="muted">
            Take photos also adds the ones you do not have yet, and goes from one cover to the next.
          </AppText>
          <SavedField
            key={`total-${total}`}
            label="Volumes in the series"
            initialValue={total === null ? '' : String(total)}
            placeholder="Unknown, or still being published"
            keyboardType="number-pad"
            maxLength={3}
            onSave={saveTotal}
          />
          {notice && <AppText tone="danger">{notice}</AppText>}
          {searched && lacksCovers && !searching && (
            <AppText variant="small" tone="muted">
              Some covers were not found. You can take a photo of them.
            </AppText>
          )}
          {(lacksCovers || searching) && (
            <TextButton
              icon="image-outline"
              label="Find missing covers"
              loading={searching}
              onPress={() => {
                setNotice(null);
                coversRef.current = null;
                void findCovers();
              }}
            />
          )}
        </View>
      }
    />
  );
}

type VolumeProps = { row: VolumeRow; onOpen: (id: string) => void; onToggle: (row: VolumeRow) => void };

const Volume = memo(function Volume({ row, onOpen, onToggle }: VolumeProps) {
  const { colors } = useTheme();
  const { volume, item } = row;
  const name = volume === null ? 'Volume without a number' : `Volume ${volume}`;
  return (
    <View style={[styles.volume, { borderBottomColor: colors.border }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={item ? `${name}, ${item.title}, in your collection` : `${name}, not in your collection`}
        accessibilityHint={item ? 'Opens its details' : 'Adds it to your collection'}
        onPress={() => (item ? onOpen(item.id) : onToggle(row))}
        style={({ pressed }) => [styles.content, (pressed || !item) && styles.dimmed]}>
        <ItemCover uri={item?.coverUrl ?? null} width={COVER_WIDTH} recyclingKey={row.key} />
        <View style={styles.flex}>
          <AppText style={styles.strong}>{name}</AppText>
          {item && (
            <AppText variant="small" tone="muted" numberOfLines={2}>
              {item.title}
            </AppText>
          )}
        </View>
      </Pressable>
      <IconButton
        icon={item ? 'checkmark-circle-outline' : 'ellipse-outline'}
        accessibilityLabel={item ? `Remove ${name.toLowerCase()}` : `I have ${name.toLowerCase()}`}
        selected={item !== null}
        onPress={() => onToggle(row)}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  missing: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  fields: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.sm,
  },
  flex: {
    flex: 1,
  },
  volume: {
    height: ITEM_ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingLeft: Spacing.lg,
    paddingRight: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  content: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  strong: {
    fontWeight: '600',
  },
  dimmed: {
    opacity: 0.6,
  },
});
