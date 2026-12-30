import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { sharedFormats } from '@/lib/physical';
import { canGroup, describeLimits } from '@/lib/selection';
import type { Item } from '@/lib/types';

import { AppText } from './ui/app-text';
import { TextButton } from './ui/text-button';

type SelectionBarProps = {
  chosen: Item[];
  onGroup: () => void;
  onPhysical: () => void;
  onDelete: () => void;
};

// What to do with the chosen items, at the bottom of the Collection.
export function SelectionBar({ chosen, onGroup, onPhysical, onDelete }: SelectionBarProps) {
  const { colors } = useTheme();
  const limits = describeLimits(chosen);
  return (
    <View style={[styles.bar, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
      {limits && (
        <AppText variant="small" tone="muted">
          {limits}
        </AppText>
      )}
      <View style={styles.actions}>
        <TextButton label="Group" disabled={!canGroup(chosen)} onPress={onGroup} style={styles.action} />
        <TextButton
          label="Physical"
          disabled={sharedFormats(chosen).length === 0}
          onPress={onPhysical}
          style={styles.action}
        />
        <TextButton
          variant="danger"
          label="Delete"
          disabled={chosen.length === 0}
          onPress={onDelete}
          style={styles.action}
        />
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
    paddingHorizontal: Spacing.sm,
  },
});
