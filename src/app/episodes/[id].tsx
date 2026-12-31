import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Icon } from '@/components/ui/icon';
import { ProgressLine } from '@/components/ui/progress-line';
import { TextButton } from '@/components/ui/text-button';
import { Spacing } from '@/constants/theme';
import { useItemSaver } from '@/hooks/use-item-saver';
import { useTheme } from '@/hooks/use-theme';
import type { CatalogFailure } from '@/lib/catalog';
import { getEpisodesText, getItemById } from '@/lib/db/items';
import { pendingSaves } from '@/lib/db/save-queue';
import { listEpisodes, loadEpisodes, readEpisodes, toggleEpisode, watchedOf, type Episode, type SavedEpisodes } from '@/lib/episodes';
import type { Item } from '@/lib/types';

const ROW_HEIGHT = 56;
const HEADER_HEIGHT = 48;
// Watched episodes that stay in sight over the next one when the screen opens.
const SHOWN_BEFORE = 2;

const FAILURE_TEXT: Record<CatalogFailure, string> = {
  missing_key: 'TMDB needs a free key to give the titles.',
  credentials: 'TMDB rejected the key, so there are no titles.',
  busy: 'Too many requests. Open this screen again in a minute to see the titles.',
  network: 'No connection, so the titles could not be updated.',
  server: 'The catalog did not respond, so the titles could not be updated.',
};

type Row = { kind: 'season'; key: string; season: number } | { kind: 'episode'; key: string; place: number; episode: Episode };

function buildRows(episodes: Episode[]): Row[] {
  const hasSeasons = new Set(episodes.map((episode) => episode.season)).size > 1;
  return episodes.flatMap((episode, index): Row[] => {
    const { season } = episode;
    const row: Row = { kind: 'episode', key: String(index + 1), place: index + 1, episode };
    const isFirst = hasSeasons && season !== null && season !== episodes[index - 1]?.season;
    return isFirst ? [{ kind: 'season', key: `season-${season}`, season }, row] : [row];
  });
}

function layoutOf(rows: Row[]) {
  let offset = 0;
  return rows.map(({ kind }, index) => {
    const layout = { length: kind === 'season' ? HEADER_HEIGHT : ROW_HEIGHT, offset, index };
    offset += layout.length;
    return layout;
  });
}

type Loaded = { item: Item; saved: SavedEpisodes | null };

// Every episode of an anime or a series, with a check on the ones already watched.
export default function EpisodesScreen() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  // season: the one that the user tapped in the details.
  const { id, season } = useLocalSearchParams<{ id: string; season?: string }>();
  const [data, setData] = useState<Loaded | null | undefined>(undefined);
  const [failure, setFailure] = useState<CatalogFailure | null>(null);
  const [searching, setSearching] = useState(true);
  const saveItem = useItemSaver();

  // The saved list is shown at once, and the one of the catalog replaces it if it is newer.
  useEffect(() => {
    let active = true;
    const load = async () => {
      await pendingSaves();
      const item = await getItemById(db, id);
      if (!active) return;
      if (!item || item.deletedAt) {
        setData(null);
        return;
      }
      const saved = readEpisodes(await getEpisodesText(db, id));
      if (active) setData({ item, saved });
      const result = await loadEpisodes(db, item);
      if (!active) return;
      setData((current) => (current ? { ...current, saved: result.saved } : current));
      setFailure(result.failure);
    };
    load()
      .catch(() => {
        if (active) setFailure('server');
      })
      .finally(() => {
        if (active) setSearching(false);
      });
    return () => {
      active = false;
    };
  }, [db, id]);

  const episodes = useMemo(() => (data ? listEpisodes(data.item, data.saved) : []), [data]);
  const rows = useMemo(() => buildRows(episodes), [episodes]);
  const layouts = useMemo(() => layoutOf(rows), [rows]);

  const toggle = useCallback(
    (place: number) => {
      if (!data) return;
      const patch = toggleEpisode(data.item, place, episodes.length);
      setData({ ...data, item: { ...data.item, ...patch } });
      saveItem(data.item.id, patch);
    },
    [data, episodes.length, saveItem],
  );

  if (data === undefined) return null;
  if (data === null || episodes.length === 0) {
    return (
      <View style={styles.message}>
        {data && searching ? (
          <ActivityIndicator color={colors.accent} />
        ) : (
          <AppText tone="muted" style={styles.centered}>
            {data === null
              ? 'This item is no longer in your collection.'
              : 'The number of episodes is not known. Type it as the total in the details.'}
          </AppText>
        )}
      </View>
    );
  }

  const watched = watchedOf(data.item, episodes.length);
  const next = rows.findIndex((row) => row.kind === 'episode' && row.place > watched);
  const chosen = season ? rows.findIndex((row) => row.kind === 'season' && row.season === Number(season)) : -1;
  return (
    <>
      <View style={styles.header}>
        <AppText variant="title">{data.item.title}</AppText>
        <View style={styles.progress}>
          <ProgressLine ratio={watched / episodes.length} />
          <AppText variant="small" tone="muted">
            {`${watched}/${episodes.length} watched`}
          </AppText>
          {searching && <ActivityIndicator size="small" color={colors.accent} />}
        </View>
        {failure && (
          <AppText variant="small" tone="muted">
            {FAILURE_TEXT[failure]}
          </AppText>
        )}
        {(failure === 'missing_key' || failure === 'credentials') && (
          <TextButton icon="key-outline" label="Service keys" onPress={() => router.push('/keys')} />
        )}
      </View>
      <FlatList
        data={rows}
        extraData={watched}
        keyExtractor={(row) => row.key}
        renderItem={({ item: row }) =>
          row.kind === 'season' ? (
            <View style={styles.season}>
              <AppText variant="title" accessibilityRole="header">{`Season ${row.season}`}</AppText>
            </View>
          ) : (
            <EpisodeRow place={row.place} episode={row.episode} watched={row.place <= watched} onPress={toggle} />
          )
        }
        getItemLayout={(_, index) => layouts[index] ?? { length: 0, offset: 0, index }}
        initialScrollIndex={chosen >= 0 ? chosen : Math.max(0, next - SHOWN_BEFORE)}
      />
    </>
  );
}

type EpisodeRowProps = { place: number; episode: Episode; watched: boolean; onPress: (place: number) => void };

const EpisodeRow = memo(function EpisodeRow({ place, episode, watched, onPress }: EpisodeRowProps) {
  const { colors } = useTheme();
  const { number, title } = episode;
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: watched }}
      accessibilityLabel={[`Episode ${number}`, title].filter(Boolean).join(', ')}
      onPress={() => onPress(place)}
      style={({ pressed }) => [styles.row, { borderBottomColor: colors.border }, pressed && styles.pressed]}>
      <AppText tone="muted" style={styles.number}>
        {number}
      </AppText>
      <AppText numberOfLines={2} tone={watched ? 'muted' : 'default'} style={styles.title}>
        {title ?? `Episode ${number}`}
      </AppText>
      <Icon
        name={watched ? 'checkmark-circle-outline' : 'ellipse-outline'}
        color={watched ? colors.accent : colors.textMuted}
      />
    </Pressable>
  );
});

const styles = StyleSheet.create({
  header: {
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  progress: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  message: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
  },
  centered: {
    textAlign: 'center',
  },
  season: {
    height: HEADER_HEIGHT,
    justifyContent: 'flex-end',
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xs,
  },
  row: {
    height: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  // Room for four digits, so the titles line up.
  number: {
    minWidth: 40,
  },
  title: {
    flex: 1,
  },
  pressed: {
    opacity: 0.6,
  },
});
