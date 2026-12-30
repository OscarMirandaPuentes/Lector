import { useKeepAwake } from 'expo-keep-awake';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { GroupReview } from '@/components/group-review';
import { AppText } from '@/components/ui/app-text';
import { TextButton } from '@/components/ui/text-button';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { CatalogFailure } from '@/lib/catalog';
import { applyImport, listItems } from '@/lib/db/items';
import {
  findAnimeRoots,
  listUngroupedAnime,
  proposeGroups,
  type AnimeRoot,
} from '@/lib/import/anime-groups';
import { planGroups, type GroupProposal } from '@/lib/import/group-proposal';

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

  const save = async (review: Extract<State, { step: 'review' }>, rejected: ReadonlySet<string>) => {
    try {
      // Built again with the current data, in case something changed during the review.
      const proposal = proposeGroups(await listItems(db, { type: 'anime' }), review.roots);
      await applyImport(db, planGroups(proposal, rejected));
      const saved = proposal.groups.filter((group) => !rejected.has(group.id)).length;
      const text = `Done: ${saved} ${saved === 1 ? 'group' : 'groups'}. New seasons will join them by themselves.`;
      if (!cancelledRef.current) setState({ step: 'message', text, canRetry: false });
    } catch {
      setState({ ...review, notice: 'Nothing was saved. Try again.' });
    }
  };

  if (state.step === 'review') {
    return (
      <GroupReview
        groups={state.proposal.groups}
        notice={state.notice}
        hint="Tap a group to leave it out. Each season keeps its own status, progress, score and notes."
        emptyTitle="No seasons to group yet."
        emptyHint="Save to remember it: a new season will then join its group by itself."
        onSave={(rejected) => save(state, rejected)}
      />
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
            <TextButton variant="primary" label="Open collection" onPress={() => router.navigate('/collection')} />
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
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
});
