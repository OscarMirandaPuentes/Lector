import { StyleSheet, View } from 'react-native';

import { Spacing, TouchSize } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { STATUS_CHOICES, statusLabel } from '@/lib/tracking';
import type { ItemStatus } from '@/lib/types';

import { AppText } from './ui/app-text';
import { Icon, type IconName } from './ui/icon';
import { Select } from './ui/select';

const STATUS_ICON: Record<ItemStatus, IconName> = {
  planned: 'bookmark-outline',
  in_progress: 'play-outline',
  completed: 'checkmark-outline',
  paused: 'pause-outline',
  dropped: 'close-outline',
};

type StatusPillProps = {
  status: ItemStatus | null;
  onChange: (status: ItemStatus | null) => void;
};

// Status of an item as a round button that opens the menu to change it.
export function StatusPill({ status, onChange }: StatusPillProps) {
  const { colors } = useTheme();
  return (
    <Select label="Status" hideLabel options={STATUS_CHOICES} value={status} onChange={onChange}>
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
