import { StyleSheet, View } from 'react-native';

import { Spacing, TouchSize } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ITEM_STATUSES, STATUS_LABEL } from '@/lib/tracking';
import type { ItemStatus } from '@/lib/types';

import { AppText } from './ui/app-text';
import { Icon, type IconName } from './ui/icon';
import { Select, type Choice } from './ui/select';

const NO_STATUS = 'No status';

const STATUSES: Choice<ItemStatus | null>[] = [
  { value: null, label: NO_STATUS },
  ...ITEM_STATUSES.map((status) => ({ value: status, label: STATUS_LABEL[status] })),
];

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
    <Select label="Status" hideLabel placeholder={NO_STATUS} options={STATUSES} value={status} onChange={onChange}>
      <View style={[styles.pill, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Icon name={status ? STATUS_ICON[status] : 'help-outline'} color={status ? colors.accent : colors.textMuted} />
        <AppText style={styles.label}>{status ? STATUS_LABEL[status] : NO_STATUS}</AppText>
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
