import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { CatalogRow } from '@/components/catalog-row';
import { ITEM_ROW_HEIGHT } from '@/components/item-row';
import { AppText } from '@/components/ui/app-text';
import { TextButton } from '@/components/ui/text-button';
import { Spacing } from '@/constants/theme';
import { applyImport } from '@/lib/db/items';
import type { ImportPlan } from '@/lib/import/plan';
import { needsKeys, STEAM_FAILURE_TEXT } from '@/lib/import/steam-account';
import { prepareSteamImport } from '@/lib/import/steam-import';

type State =
  | { step: 'start' }
  | { step: 'failed'; text: string; needsKeys: boolean }
  | { step: 'review'; plan: ImportPlan; achievementsComplete: boolean }
  | { step: 'done'; added: number; updated: number };

function games(count: number): string {
  return `${count} ${count === 1 ? 'game' : 'games'}`;
}

function summaryOf(plan: ImportPlan): string {
  return [
    `${games(plan.add.length)} to add.`,
    `${games(plan.update.length)} to update with hours, achievements, the Steam mark or a missing cover.`,
    `${games(plan.unchanged)} already up to date.`,
    plan.deleted > 0 ? `${games(plan.deleted)} that you deleted will not be added again.` : null,
  ]
    .filter(Boolean)
    .join('\n');
}

// Checks the Steam library, shows what would change and saves it only after the user confirms.
export default function ImportSteamScreen() {
  const db = useSQLiteContext();
  const [state, setState] = useState<State>({ step: 'start' });
  const [busy, setBusy] = useState(false);

  const run = async (task: () => Promise<State>) => {
    setBusy(true);
    try {
      setState(await task());
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      setState({ step: 'failed', text: `Nothing was imported. ${reason}`, needsKeys: false });
    } finally {
      setBusy(false);
    }
  };

  const check = () =>
    run(async () => {
      const result = await prepareSteamImport(db);
      if (result.ok) return { step: 'review', plan: result.plan, achievementsComplete: result.achievementsComplete };
      return { step: 'failed', text: STEAM_FAILURE_TEXT[result.reason], needsKeys: needsKeys(result.reason) };
    });

  const save = (plan: ImportPlan) =>
    run(async () => {
      await applyImport(db, plan);
      return { step: 'done', added: plan.add.length, updated: plan.update.length };
    });

  if (state.step === 'review') {
    const { plan } = state;
    const hasChanges = plan.add.length + plan.update.length > 0;
    return (
      <FlatList
        data={plan.add}
        keyExtractor={(entry) => entry.sourceId ?? entry.title}
        renderItem={({ item }) => <CatalogRow entry={item} />}
        initialNumToRender={Math.ceil(800 / ITEM_ROW_HEIGHT)}
        ListHeaderComponent={
          <View style={styles.header}>
            <AppText>{summaryOf(plan)}</AppText>
            {!state.achievementsComplete && (
              <AppText tone="danger">Steam did not send all the achievements. You can import the rest later.</AppText>
            )}
            <AppText variant="small" tone="muted">
              Your status, ratings and notes will not change.
            </AppText>
            {hasChanges ? (
              <TextButton variant="primary" label="Import" loading={busy} onPress={() => void save(plan)} />
            ) : (
              <TextButton label="Back" onPress={() => router.back()} />
            )}
          </View>
        }
      />
    );
  }

  return (
    <View style={styles.message}>
      {state.step === 'start' && (
        <AppText tone="muted" style={styles.centered}>
          Finds the games you do not have in Lector yet, also the ones you played through your Steam family, and updates the
          hours and achievements of the rest. You can review the changes before saving.
        </AppText>
      )}
      {state.step === 'failed' && (
        <AppText tone="muted" style={styles.centered}>
          {state.text}
        </AppText>
      )}
      {state.step === 'done' ? (
        <>
          <AppText style={styles.centered}>
            {`Done: ${games(state.added)} added and ${games(state.updated)} updated.`}
          </AppText>
          <TextButton variant="primary" label="Open collection" onPress={() => router.navigate('/collection')} />
        </>
      ) : (
        <TextButton variant="primary" label="Check Steam library" loading={busy} onPress={() => void check()} />
      )}
      {state.step === 'failed' && state.needsKeys && (
        <TextButton icon="key-outline" label="Service keys" onPress={() => router.push('/keys')} />
      )}
    </View>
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
});
