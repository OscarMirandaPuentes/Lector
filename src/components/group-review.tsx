import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { summarizeGroup, type ItemGroup } from '@/lib/groups';

import { CheckRow } from './check-row';
import { ITEM_ROW_HEIGHT } from './item-row';
import { AppText } from './ui/app-text';
import { TextButton } from './ui/text-button';

type GroupReviewProps = {
  groups: ItemGroup[];
  // Something that went wrong, over the list.
  notice: string | null;
  // What the choice means, and the texts when there is nothing to choose.
  hint: string;
  emptyTitle: string;
  emptyHint: string;
  // Receives the ids of the groups that the user left out.
  onSave: (rejected: ReadonlySet<string>) => Promise<void>;
};

// List of the groups that the app found, for the user to leave some out before saving them.
export function GroupReview({ groups, notice, hint, emptyTitle, emptyHint, onSave }: GroupReviewProps) {
  const [rejected, setRejected] = useState<ReadonlySet<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const chosen = groups.filter((group) => !rejected.has(group.id)).length;

  const toggle = (groupId: string) =>
    setRejected((current) => {
      const next = new Set(current);
      if (!next.delete(groupId)) next.add(groupId);
      return next;
    });

  const save = async () => {
    setSaving(true);
    try {
      await onSave(rejected);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <View style={styles.header}>
        {notice && <AppText tone="danger">{notice}</AppText>}
        <AppText>{groups.length === 0 ? emptyTitle : `${chosen} of ${groups.length} groups selected.`}</AppText>
        <AppText variant="small" tone="muted">
          {groups.length === 0 ? emptyHint : hint}
        </AppText>
        <TextButton variant="primary" label="Save" loading={saving} onPress={() => void save()} />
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

function ProposalRow({ group, selected, onPress }: { group: ItemGroup; selected: boolean; onPress: () => void }) {
  const { coverUrl, count, years } = summarizeGroup(group);
  return (
    <CheckRow
      id={group.id}
      title={group.title}
      coverUrl={coverUrl}
      details={[[count, years].filter(Boolean).join(' · '), group.items.map((item) => item.title).join(', ')]}
      selected={selected}
      onPress={onPress}
    />
  );
}

const styles = StyleSheet.create({
  header: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
});
