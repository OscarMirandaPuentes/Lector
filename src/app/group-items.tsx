import { randomUUID } from 'expo-crypto';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { CheckRow } from '@/components/check-row';
import { ITEM_ROW_HEIGHT } from '@/components/item-row';
import { AppText } from '@/components/ui/app-text';
import { TextButton } from '@/components/ui/text-button';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { deleteLocalCover } from '@/lib/covers';
import { applyImport, getItemById, listItems } from '@/lib/db/items';
import { canShareGroup, unusedGroupCovers } from '@/lib/groups';
import { draftGroup, planManualGroup, suggestGroupName, type GroupDraft } from '@/lib/manual-groups';
import { FORMAT_LABEL, ITEM_TYPES } from '@/lib/tracking';
import type { Item } from '@/lib/types';

type State = { draft: GroupDraft; checked: ReadonlySet<string>; savedName: string | null };

function factsOf(item: Item): string[] {
  const facts = [item.format && FORMAT_LABEL[item.format], item.creators.join(', '), item.releaseYear?.toString()];
  const line = facts.filter(Boolean).join(' · ');
  return line ? [line] : [];
}

// Creates a group from the chosen items, or edits the group they are in. Other items with a similar title are offered.
export default function GroupItemsScreen() {
  const db = useSQLiteContext();
  // Ids of the chosen items, separated by commas. All of them can share a group.
  const { ids } = useLocalSearchParams<{ ids: string }>();
  const [state, setState] = useState<State | null | undefined>(undefined);
  // Null while the user has not written a name: the suggestion follows the checked items.
  const [typedName, setTypedName] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async (): Promise<State | null> => {
      const chosen = new Set(ids.split(','));
      const [firstId] = chosen;
      const first = await getItemById(db, firstId);
      if (!first) return null;
      const types = ITEM_TYPES.filter((type) => canShareGroup(type, first.type));
      const items = (await Promise.all(types.map((type) => listItems(db, { type })))).flat();
      const draft = draftGroup(items, chosen);
      return {
        draft,
        checked: new Set(draft.members.map((item) => item.id)),
        savedName: draft.members.find((item) => item.groupTitle)?.groupTitle ?? null,
      };
    };
    load().then(
      (next) => {
        if (active) setState(next);
      },
      () => {
        if (active) setState(null);
      },
    );
    return () => {
      active = false;
    };
  }, [db, ids]);

  const rows = useMemo(() => (state ? [...state.draft.members, ...state.draft.similar] : []), [state]);

  if (state === undefined) return null;
  if (state === null || rows.length === 0) {
    return (
      <View style={styles.missing}>
        <AppText tone="muted">These items are no longer in your collection.</AppText>
      </View>
    );
  }

  const { draft, checked, savedName } = state;
  const inside = rows.filter((item) => checked.has(item.id));
  const name = typedName ?? savedName ?? suggestGroupName(inside.map((item) => item.title));
  const { groupId, plan } = planManualGroup(draft, checked, name.trim(), 'manual:preview');
  const undoes = groupId === null && plan.update.length > 0;

  const toggle = (id: string) => {
    const next = new Set(checked);
    if (!next.delete(id)) next.add(id);
    setState({ ...state, checked: next });
  };

  const save = async () => {
    setSaving(true);
    setError(false);
    try {
      const result = planManualGroup(draft, checked, name.trim(), `manual:${randomUUID()}`);
      await applyImport(db, result.plan);
      unusedGroupCovers(draft.members, result.plan.update).forEach(deleteLocalCover);
      // Closes the screen of the previous group, if it was open, and ends the choice in the Collection.
      router.dismissTo({ pathname: '/collection', params: { grouped: String(Date.now()) } });
      if (result.groupId) router.push({ pathname: '/group/[id]', params: { id: result.groupId } });
    } catch {
      setError(true);
      setSaving(false);
    }
  };

  return (
    <FlatList
      data={rows}
      keyExtractor={(item) => item.id}
      keyboardShouldPersistTaps="handled"
      initialNumToRender={Math.ceil(800 / ITEM_ROW_HEIGHT)}
      renderItem={({ item }) => (
        <CheckRow
          id={item.id}
          title={item.title}
          coverUrl={item.coverUrl}
          details={factsOf(item)}
          selected={checked.has(item.id)}
          onPress={() => toggle(item.id)}
        />
      )}
      ListHeaderComponent={
        <View style={styles.header}>
          <TextField label="Group name" value={name} onChangeText={setTypedName} autoCorrect={false} />
          <AppText variant="small" tone="muted">
            {undoes
              ? 'A group needs two items, so this one will be undone. The items stay in your collection.'
              : `${inside.length} in the group.${draft.similar.length > 0 ? ' The others have a similar name: tap them to add them.' : ''}`}
          </AppText>
          {error && <AppText tone="danger">Nothing was saved. Try again.</AppText>}
          <TextButton
            variant={undoes ? 'danger' : 'primary'}
            label={undoes ? 'Undo group' : 'Save group'}
            loading={saving}
            disabled={undoes ? false : inside.length < 2 || !name.trim()}
            onPress={() => void save()}
          />
        </View>
      }
    />
  );
}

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
});
