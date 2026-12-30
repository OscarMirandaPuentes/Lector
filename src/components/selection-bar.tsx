import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { canGroup } from '@/lib/selection';
import type { Item } from '@/lib/types';

import { AppText } from './ui/app-text';
import { TextButton } from './ui/text-button';

type SelectionBarProps = {
  chosen: Item[];
  onGroup: () => void;
  onDelete: () => void;
};

// What to do with the chosen items, at the bottom of the Collection.
export function SelectionBar({ chosen, onGroup, onDelete }: SelectionBarProps) {
  const { colors } = useTheme();
  const isEmpty = chosen.length === 0;
  const groupable = canGroup(chosen);
  return (
    <View style={[styles.bar, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
      {!groupable && (
        <AppText variant="small" tone="muted">
          {isEmpty ? 'Tap the items to choose them.' : 'Only items of the same category can be grouped.'}
        </AppText>
      )}
      <View style={styles.actions}>
        <TextButton label="Group" disabled={!groupable} onPress={onGroup} style={styles.action} />
        <TextButton variant="danger" label="Delete" disabled={isEmpty} onPress={onDelete} style={styles.action} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  action: {
    flex: 1,
  },
});
