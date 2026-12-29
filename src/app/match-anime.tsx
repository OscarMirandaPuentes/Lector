import { useKeepAwake } from 'expo-keep-awake';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CatalogRow } from '@/components/catalog-row';
import { ItemCover } from '@/components/item-cover';
import { ITEM_ROW_HEIGHT } from '@/components/item-row';
import { AppText } from '@/components/ui/app-text';
import { Icon } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/icon-button';
import { TextButton } from '@/components/ui/text-button';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { searchCatalog, type CatalogFailure } from '@/lib/catalog';
import { applyImport, listItems } from '@/lib/db/items';
import { findAnimeMatches, planMatches, type AnimeMatch } from '@/lib/import/anilist-match';
import { FORMAT_LABEL } from '@/lib/tracking';
import type { Item, NewItemInput } from '@/lib/types';

const FAILURE_TEXT: Record<CatalogFailure, string> = {
  missing_key: 'AniList did not respond.',
  credentials: 'AniList did not respond.',
  busy: 'AniList is limiting the searches. Wait a minute and continue.',
  network: 'No connection.',
  server: 'AniList did not respond.',
};

type State =
  | { step: 'start' }
  | { step: 'searching'; done: number; total: number }
  | { step: 'review'; matches: AnimeMatch[]; notice: string | null }
  | { step: 'done'; updated: number; left: number; repeated: number }
  | { step: 'failed'; text: string };

const rowLayout = (_: unknown, index: number) => ({
  length: ITEM_ROW_HEIGHT,
  offset: ITEM_ROW_HEIGHT * index,
  index,
});

function KeepAwake() {
  useKeepAwake();
  return null;
}

// Links the anime that has no source with AniList. The user reviews every match before it is saved.
export default function MatchAnimeScreen() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const [pending, setPending] = useState<Item[] | null>(null);
  const [state, setState] = useState<State>({ step: 'start' });
  const [choosing, setChoosing] = useState<AnimeMatch | null>(null);
  const [saving, setSaving] = useState(false);
  const cancelledRef = useRef(false);

  const loadPending = useCallback(
    async () => (await listItems(db, { type: 'anime' })).filter((item) => item.source === 'manual'),
    [db],
  );

  useEffect(() => {
    cancelledRef.current = false;
    loadPending()
      .then(setPending)
      .catch(() => setState({ step: 'failed', text: 'The collection could not be read.' }));
    return () => {
      cancelledRef.current = true;
    };
  }, [loadPending]);

  // "previous" keeps what was already found when continuing after a failure.
  const search = async (previous: AnimeMatch[] = []) => {
    const known = new Set(previous.map(({ item }) => item.id));
    const items = (pending ?? []).filter((item) => !known.has(item.id));
    setState({ step: 'searching', done: 0, total: items.length });
    const { matches, failure } = await findAnimeMatches(items, {
      onProgress: (done) => {
        if (!cancelledRef.current) setState({ step: 'searching', done, total: items.length });
      },
      isCancelled: () => cancelledRef.current,
    });
    if (cancelledRef.current) return;
    const all = [...previous, ...matches];
    // What needs a decision goes first.
    const sorted = [...all.filter((match) => !match.choice), ...all.filter((match) => match.choice)];
    if (failure && sorted.length === 0) setState({ step: 'failed', text: FAILURE_TEXT[failure] });
    else setState({ step: 'review', matches: sorted, notice: failure && FAILURE_TEXT[failure] });
  };

  // The row keeps its place in the list, so the user does not lose track of it.
  const choose = (itemId: string, choice: NewItemInput | null) => {
    setChoosing(null);
    setState((current) =>
      current.step === 'review'
        ? {
            ...current,
            matches: current.matches.map((match) => (match.item.id === itemId ? { ...match, choice } : match)),
          }
        : current,
    );
  };

  const save = async (matches: AnimeMatch[]) => {
    setSaving(true);
    try {
      const { plan, repeated } = planMatches(await listItems(db, { type: 'anime' }), matches);
      await applyImport(db, plan);
      const left = await loadPending();
      setPending(left);
      setState({ step: 'done', updated: plan.update.length, left: left.length, repeated });
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      setState({ step: 'review', matches, notice: `Nothing was saved. ${reason}` });
    } finally {
      setSaving(false);
    }
  };

  if (!pending && state.step !== 'failed') return null;

  if (state.step === 'review') {
    const { matches, notice } = state;
    const chosen = matches.filter((match) => match.choice).length;
    const isPartial = matches.length < (pending?.length ?? 0);
    return (
      <>
        <View style={styles.header}>
          {notice && <AppText tone="danger">{notice}</AppText>}
          <AppText>{`${chosen} of ${matches.length} matched.`}</AppText>
          <AppText variant="small" tone="muted">
            Tap a row to choose or change its match. Rows without a match stay as they are. Your status, progress,
            rating and notes will not change.
          </AppText>
          <TextButton
            variant="primary"
            label={`Save ${chosen} matches`}
            loading={saving}
            disabled={chosen === 0}
            onPress={() => void save(matches)}
          />
          {isPartial && <TextButton label="Continue searching" onPress={() => void search(matches)} />}
        </View>
        <FlatList
          data={matches}
          keyExtractor={({ item }) => item.id}
          renderItem={({ item: match }) => <MatchRow match={match} onPress={() => setChoosing(match)} />}
          getItemLayout={rowLayout}
        />
        {choosing && (
          <ChooseMatch
            match={choosing}
            onChoose={(choice) => choose(choosing.item.id, choice)}
            onClose={() => setChoosing(null)}
          />
        )}
      </>
    );
  }

  return (
    <View style={styles.message}>
      {state.step === 'start' && (
        <>
          <AppText tone="muted" style={styles.centered}>
            {pending?.length
              ? `${pending.length} anime are not linked to AniList. Linking them adds the studio, year, description and missing episode counts. AniList limits the searches, so this can take several minutes. Keep this screen open.`
              : 'All your anime is linked to AniList.'}
          </AppText>
          {pending?.length ? (
            <TextButton variant="primary" label="Find matches" onPress={() => void search()} />
          ) : (
            <TextButton label="Back" onPress={() => router.back()} />
          )}
        </>
      )}
      {state.step === 'searching' && (
        <>
          <KeepAwake />
          <ActivityIndicator color={colors.accent} />
          <AppText tone="muted">{`${state.done} of ${state.total}`}</AppText>
        </>
      )}
      {state.step === 'failed' && (
        <>
          <AppText tone="muted" style={styles.centered}>
            {state.text}
          </AppText>
          {pending && <TextButton label="Try again" onPress={() => void search()} />}
        </>
      )}
      {state.step === 'done' && (
        <>
          <AppText style={styles.centered}>
            {[
              `Done: ${state.updated} anime linked, ${state.left} left without a match.`,
              state.repeated > 0
                ? `${state.repeated} not saved because another item already uses that AniList entry.`
                : null,
            ]
              .filter(Boolean)
              .join('\n')}
          </AppText>
          <TextButton variant="primary" label="Group seasons" onPress={() => router.replace('/group-seasons')} />
          <TextButton label="Open collection" onPress={() => router.navigate('/collection')} />
        </>
      )}
    </View>
  );
}

function MatchRow({ match, onPress }: { match: AnimeMatch; onPress: () => void }) {
  const { colors } = useTheme();
  const { item, choice, candidates } = match;
  const details = choice
    ? [choice.releaseYear, choice.format && FORMAT_LABEL[choice.format], choice.progressTotal && `${choice.progressTotal} episodes`]
        .filter(Boolean)
        .join(' · ')
    : null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.title}, ${choice ? `matched with ${choice.title}` : 'no match'}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { borderBottomColor: colors.border }, pressed && styles.pressed]}>
      <ItemCover uri={choice?.coverUrl ?? item.coverUrl} width={48} recyclingKey={`${item.id}-${choice?.sourceId}`} />
      <View style={styles.texts}>
        <AppText numberOfLines={1} style={styles.title}>
          {item.title}
        </AppText>
        <AppText variant="small" tone="muted" numberOfLines={1}>
          {choice?.title ?? (candidates.length > 0 ? 'Tap to choose' : 'Not found. Tap to search')}
        </AppText>
        {details ? (
          <AppText variant="small" tone="muted" numberOfLines={1}>
            {details}
          </AppText>
        ) : null}
      </View>
      <Icon
        name={choice ? 'checkmark-circle-outline' : 'help-circle-outline'}
        color={choice ? colors.accent : colors.textMuted}
      />
    </Pressable>
  );
}

type ChooseMatchProps = {
  match: AnimeMatch;
  onChoose: (choice: NewItemInput | null) => void;
  onClose: () => void;
};

// A modal, so the back button returns to the review instead of leaving it and losing the matches.
function ChooseMatch({ match, onChoose, onClose }: ChooseMatchProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState(match.item.title);
  const [entries, setEntries] = useState(match.candidates);
  const [message, setMessage] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);

  const search = async () => {
    const text = query.trim();
    if (!text || searching) return;
    setSearching(true);
    const result = await searchCatalog('anime', text);
    setSearching(false);
    setEntries(result.ok ? result.entries : []);
    setMessage(result.ok ? null : FAILURE_TEXT[result.reason]);
  };

  return (
    <Modal animationType="slide" onRequestClose={onClose}>
      <View
        style={[
          styles.modal,
          { backgroundColor: colors.background, paddingTop: insets.top, paddingBottom: insets.bottom },
        ]}>
        <View style={styles.searchRow}>
          <IconButton icon="arrow-back-outline" accessibilityLabel="Back" onPress={onClose} />
          <View style={styles.texts}>
            <TextField
              placeholder="Search AniList"
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={() => void search()}
              returnKeyType="search"
              autoCorrect={false}
            />
          </View>
          <IconButton icon="search-outline" accessibilityLabel="Search AniList" onPress={() => void search()} />
        </View>
        {searching ? (
          <View style={styles.message}>
            <ActivityIndicator color={colors.accent} />
          </View>
        ) : (
          <FlatList
            data={entries}
            keyExtractor={(entry) => String(entry.sourceId)}
            renderItem={({ item }) => <CatalogRow entry={item} onAdd={onChoose} action="Choose" />}
            getItemLayout={rowLayout}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <AppText tone="muted" style={styles.empty}>
                {message ?? 'No results. Try a shorter title.'}
              </AppText>
            }
          />
        )}
        {match.choice && <TextButton variant="plain" label="Remove match" onPress={() => onChoose(null)} />}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  message: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.lg,
    paddingHorizontal: Spacing.xl,
  },
  centered: {
    textAlign: 'center',
  },
  empty: {
    textAlign: 'center',
    padding: Spacing.lg,
  },
  row: {
    height: ITEM_ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  texts: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.6,
  },
  modal: {
    flex: 1,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
});
