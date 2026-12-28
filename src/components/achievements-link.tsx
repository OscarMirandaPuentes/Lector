import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing, TouchSize } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { AppText } from './ui/app-text';
import { Icon } from './ui/icon';
import { ProgressLine } from './ui/progress-line';

type AchievementsLinkProps = {
  achievements: number | null;
  // Null before the first Steam import.
  total: number | null;
  onPress: () => void;
};

// Total of Steam achievements of a game; opens the full list.
export function AchievementsLink({ achievements, total, onPress }: AchievementsLinkProps) {
  const { colors } = useTheme();
  const count = total ? `${achievements ?? 0}/${total}` : null;
  return (
    <View>
      <AppText variant="small" tone="muted">
        Achievements
      </AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={count ? `Achievements, ${count}` : 'See achievements'}
        onPress={onPress}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        <Icon name="trophy-outline" color={colors.text} />
        {count && total ? (
          <>
            <ProgressLine ratio={Math.min(1, (achievements ?? 0) / total)} />
            <AppText>{count}</AppText>
          </>
        ) : (
          <AppText style={styles.flex}>See the list</AppText>
        )}
        <Icon name="chevron-forward-outline" color={colors.textMuted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: TouchSize,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  flex: {
    flex: 1,
  },
  pressed: {
    opacity: 0.6,
  },
});
