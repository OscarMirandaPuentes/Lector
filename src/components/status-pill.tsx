import { StyleSheet, View } from 'react-native';

import { Spacing, TouchSize } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { statusChoices, statusLabel } from '@/lib/tracking';
import type { ItemStatus, ItemType } from '@/lib/types';

import { STATUS_ICON } from './status-badge';
import { AppText } from './ui/app-text';
import { Icon } from './ui/icon';
import { Select } from './ui/select';

type StatusPillProps = {
  type: ItemType;
  status: ItemStatus | null;
  onChange: (status: ItemStatus | null) => void;
};

// Status of an item as a round button that opens the menu to change it.
export function StatusPill({ type, status, onChange }: StatusPillProps) {
  const { colors } = useTheme();
  return (
    <Select label="Status" hideLabel options={statusChoices(type)} value={status} onChange={onChange}>
      <View style={[styles.pill, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Icon name={status ? STATUS_ICON[status] : 'file-tray-full-outline'} color={colors.accent} />
        <AppText style={styles.label}>{statusLabel(status)}</AppText>
        <Icon name="chevron-down-outline" color={colors.textMuted} />
      </View>
    </Select>
  );
}

const styles = StyleSheet.create({
  pill: {
    height: TouchSize,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: TouchSize / 2,
  },
  label: {
    fontWeight: '600',
  },
});
