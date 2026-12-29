import { StyleSheet, View } from 'react-native';

import { Radius, ScoreSize, type ThemeColors } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { scoreLevel, type ScoreLevel } from '@/lib/tracking';

import { AppText } from './app-text';

const LEVEL_COLOR: Record<ScoreLevel, keyof ThemeColors> = {
  high: 'scoreHigh',
  mid: 'scoreMid',
  low: 'scoreLow',
};

const VARIANT = { cover: 'body', row: 'title', status: 'heading', detail: 'heading' } as const;

type ScoreBadgeProps = {
  // 1 to 10.
  score: number;
  size: keyof typeof ScoreSize;
};

// Colored square with the score, in the style of Metacritic.
export function ScoreBadge({ score, size }: ScoreBadgeProps) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`Score ${score} out of 10`}
      style={[
        styles.badge,
        {
          width: ScoreSize[size],
          height: ScoreSize[size],
          backgroundColor: colors[LEVEL_COLOR[scoreLevel(score)]],
        },
      ]}>
      <AppText variant={VARIANT[size]} tone="onScore" style={styles.number}>
        {score}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  number: {
    fontWeight: '700',
  },
});
