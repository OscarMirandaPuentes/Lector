import { StyleSheet, View } from 'react-native';

import { Radius, ScoreSize } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Tracking } from '@/lib/tracking';
import type { ItemStatus } from '@/lib/types';

import { Icon, type IconName } from './ui/icon';
import { ScoreBadge } from './ui/score-badge';

export const STATUS_ICON: Record<ItemStatus, IconName> = {
  planned: 'bookmark-outline',
  in_progress: 'play-outline',
  up_to_date: 'time-outline',
  completed: 'checkmark-outline',
  paused: 'hourglass-outline',
  dropped: 'close-outline',
  skipped: 'play-skip-forward-outline',
};

type ItemMarkProps = {
  status: Tracking['status'];
  score: number | null;
  size: 'cover' | 'row';
};

// One mark per item, always in the same place: its score or, without one, the icon of its status in a neutral square.
// The Backlog and the groups with different statuses have none.
export function ItemMark({ status, score, size }: ItemMarkProps) {
  const { colors } = useTheme();
  if (score !== null) return <ScoreBadge score={score} size={size} />;
  if (status === null || status === 'mixed') return null;
  return (
    // The row or the cover already says the status in words.
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[
        styles.badge,
        { width: ScoreSize[size], height: ScoreSize[size], backgroundColor: colors.surfaceMuted, borderColor: colors.border },
      ]}>
      <Icon name={STATUS_ICON[status]} color={colors.text} />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.sm,
  },
});
