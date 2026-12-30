import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { GroupReview } from '@/components/group-review';
import { AppText } from '@/components/ui/app-text';
import { TextButton } from '@/components/ui/text-button';
import { Spacing } from '@/constants/theme';
import { applyImport } from '@/lib/db/items';
import { planGroups, type GroupProposal } from '@/lib/import/group-proposal';
import { listSeriesItems, proposeVolumes } from '@/lib/volumes';

type State =
  | { step: 'review'; proposal: GroupProposal; notice: string | null }
  | { step: 'message'; text: string };

// Puts the volumes that are already in the collection with their manga. The user reviews the groups before saving.
export default function GroupVolumesScreen() {
  const db = useSQLiteContext();
  const [state, setState] = useState<State | null>(null);

  useEffect(() => {
    let active = true;
    listSeriesItems(db)
      .then((items): State => {
        const proposal = proposeVolumes(items);
        return proposal.groups.length > 0
          ? { step: 'review', proposal, notice: null }
          : { step: 'message', text: 'There are no loose volumes. A new one joins its manga by itself when you add it.' };
      })
      .catch((): State => ({ step: 'message', text: 'The collection could not be read.' }))
      .then((next) => {
        if (active) setState(next);
      });
    return () => {
      active = false;
    };
  }, [db]);

  const save = async (proposal: GroupProposal, rejected: ReadonlySet<string>) => {
    try {
      await applyImport(db, planGroups(proposal, rejected));
      const saved = proposal.groups.filter((group) => !rejected.has(group.id)).length;
      setState({ step: 'message', text: `Done: ${saved} ${saved === 1 ? 'group' : 'groups'}. New volumes will join them by themselves.` });
    } catch {
      setState({ step: 'review', proposal, notice: 'Nothing was saved. Try again.' });
    }
  };

  if (!state) return null;
  if (state.step === 'review') {
    return (
      <GroupReview
        groups={state.proposal.groups}
        notice={state.notice}
        hint="Tap a group to leave it out. Each volume keeps its own data, and counts under Manga."
        emptyTitle=""
        emptyHint=""
        onSave={(rejected) => save(state.proposal, rejected)}
      />
    );
  }
  return (
    <View style={styles.message}>
      <AppText tone="muted" style={styles.centered}>
        {state.text}
      </AppText>
      <TextButton variant="primary" label="Open collection" onPress={() => router.navigate('/collection')} />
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
