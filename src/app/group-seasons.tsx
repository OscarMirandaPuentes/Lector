import { useKeepAwake } from 'expo-keep-awake';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';

import { ItemCover } from '@/components/item-cover';
import { ITEM_ROW_HEIGHT } from '@/components/item-row';
import { AppText } from '@/components/ui/app-text';
import { Icon } from '@/components/ui/icon';
import { TextButton } from '@/components/ui/text-button';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { CatalogFailure } from '@/lib/catalog';
import { applyImport, listItems } from '@/lib/db/items';
import { summarizeGroup, type ItemGroup } from '@/lib/groups';
import {
  findAnimeRoots,
  listUngroupedAnime,
  planGroups,
  proposeGroups,
  type AnimeRoot,
  type GroupProposal,
} from '@/lib/import/anime-groups';

const FAILURE_TEXT: Record<CatalogFailure, string> = {
  missing_key: 'AniList did not respond.',
  credentials: 'AniList did not respond.',
  busy: 'AniList is limiting the searches. Wait a minute and try again.',
  network: 'No connection.',
  server: 'AniList did not respond.',
};

type State =
  | { step: 'searching' }
  | { step: 'review'; proposal: GroupProposal; roots: Map<string, AnimeRoot>; notice: string | null }
  | { step: 'message'; text: string; canRetry: boolean };

function KeepAwake() {
  useKeepAwake();
  return null;
}

// Groups the seasons of the anime that is already in the collection. The user reviews the groups before saving.
export default function GroupSeasonsScreen() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const [state, setState] = useState<State>({ step: 'searching' });
  const [attempt, setAttempt] = useState(0);
  const [rejected, setRejected] = useState<ReadonlySet<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const cancelledRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    cancelledRef.current = false;
    const find = async (): Promise<State> => {
      const ids = (await listUngroupedAnime(db)).flatMap((item) => item.sourceId ?? []);
      if (ids.length === 0) {
        return { step: 'message', text: 'All the anime linked to AniList was already checked.', canRetry: false };
      }
      const { roots, failure } = await findAnimeRoots(ids, { isCancelled: () => cancelled });
      if (failure && roots.size === 0) return { step: 'message', text: FAILURE_TEXT[failure], canRetry: true };
      const proposal = proposeGroups(await listItems(db, { type: 'anime' }), roots);
      const notice = failure && `${FAILURE_TEXT[failure]} Some anime could not be checked.`;
      return { step: 'review', proposal, roots, notice };
    };
    find()
      .catch((): State => ({ step: 'message', text: 'The collection could not be read.', canRetry: true }))
      .then((next) => {
        if (!cancelled) setState(next);
      });
    return () => {
      cancelled = true;
      cancelledRef.current = true;
    };
  }, [db, attempt]);

  const retry = () => {
    setState({ step: 'searching' });
    setAttempt((value) => value + 1);
  };

  const toggle = (groupId: string) =>
    setRejected((current) => {
      const next = new Set(current);
      if (!next.delete(groupId)) next.add(groupId);
      return next;
    });

  const save = async (review: Extract<State, { step: 'review' }>) => {
    setSaving(true);
    try {
      // Built again with the current data, in case something changed during the review.
      const proposal = proposeGroups(await listItems(db, { type: 'anime' }), review.roots);
      await applyImport(db, planGroups(proposal, rejected));
      const saved = proposal.groups.filter((group) => !rejected.has(group.id)).length;
      const text = `Done: ${saved} ${saved === 1 ? 'group' : 'groups'}. New seasons will join them by themselves.`;
      if (!cancelledRef.current) setState({ step: 'message', text, canRetry: false });
    } catch {
      setState({ ...review, notice: 'Nothing was saved. Try again.' });
    } finally {
      setSaving(false);
    }
  };

  if (state.step === 'review') {
    const { groups } = state.proposal;
    const chosen = groups.filter((group) => !rejected.has(group.id)).length;
    return (
      <>
        <View style={styles.header}>
          {state.notice && <AppText tone="danger">{state.notice}</AppText>}
          <AppText>
            {groups.length === 0 ? 'No seasons to group yet.' : `${chosen} of ${groups.length} groups selected.`}
          </AppText>
          <AppText variant="small" tone="muted">
            {groups.length === 0
              ? 'Save to remember it: a new season will then join its group by itself.'
              : 'Tap a group to leave it out. Each season keeps its own status, progress, score and notes.'}
          </AppText>
          <TextButton variant="primary" label="Save" loading={saving} onPress={() => void save(state)} />
        </View>
        <FlatList
          data={groups}
          keyExtractor={(group) => group.id}
          renderItem={({ item: group }) => (
            <ProposalRow group={group} selected={!rejected.has(group.id)} onPress={() => toggle(group.id)} />
          )}
          getItemLayout={(_, index) => ({ length: ITEM_ROW_HEIGHT, offset: ITEM_ROW_HEIGHT * index, index })}
        />
      </>
    );
  }

  return (
    <View style={styles.message}>
      {state.step === 'searching' ? (
        <>
          <KeepAwake />
          <ActivityIndicator color={colors.accent} />
          <AppText tone="muted">Looking for related seasons...</AppText>
        </>
      ) : (
        <>
          <AppText tone="muted" style={styles.centered}>
            {state.text}
          </AppText>
          {state.canRetry ? (
            <TextButton label="Try again" onPress={retry} />
          ) : (
            <TextButton variant="primary" label="Open collection" onPress={() => router.navigate('/')} />
          )}
        </>
      )}
    </View>
  );
}

function ProposalRow({ group, selected, onPress }: { group: ItemGroup; selected: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  const { coverUrl, count, years } = summarizeGroup(group);
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${group.title}, ${count}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: colors.border },
        (pressed || !selected) && styles.dimmed,
      ]}>
      <ItemCover uri={coverUrl} width={48} recyclingKey={group.id} />
      <View style={styles.texts}>
        <AppText numberOfLines={1} style={styles.title}>
          {group.title}
        </AppText>
        <AppText variant="small" tone="muted" numberOfLines={1}>
          {[count, years].filter(Boolean).join(' · ')}
        </AppText>
        <AppText variant="small" tone="muted" numberOfLines={1}>
          {group.items.map((item) => item.title).join(', ')}
        </AppText>
      </View>
      <Icon
        name={selected ? 'checkmark-circle-outline' : 'ellipse-outline'}
        color={selected ? colors.accent : colors.textMuted}
      />
    </Pressable>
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
  dimmed: {
    opacity: 0.6,
  },
});
