import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

const HEIGHT = 4;

// Thin progress bar. The text next to it gives the numbers, so it is hidden from the screen reader.
export function ProgressLine({ ratio }: { ratio: number }) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.track, { backgroundColor: colors.border }]}>
      <View style={[styles.fill, { width: `${ratio * 100}%`, backgroundColor: colors.accent }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flex: 1,
    height: HEIGHT,
    borderRadius: HEIGHT / 2,
    overflow: 'hidden',
  },
  fill: {
    height: HEIGHT,
    borderRadius: HEIGHT / 2,
  },
});
