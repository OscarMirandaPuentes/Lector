import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Item } from '@/lib/types';

import { AppText } from './ui/app-text';
import { Icon } from './ui/icon';

// Steam achievements of a game in progress. Nothing for the rest.
export function TrophyCount({ item }: { item: Item }) {
  const { colors } = useTheme();
  if (!item.achievementsTotal) return null;
  return (
    <View
      accessible
      accessibilityLabel={`${item.achievements ?? 0} of ${item.achievementsTotal} achievements`}
      style={styles.trophies}>
      <Icon name="trophy-outline" color={colors.textMuted} />
      <AppText variant="small" tone="muted">{`${item.achievements ?? 0}/${item.achievementsTotal}`}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  trophies: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
});
