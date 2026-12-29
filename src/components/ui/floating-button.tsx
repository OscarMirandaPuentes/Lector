import { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { FloatingButtonSize, IconSize, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Icon, type IconName } from './icon';

const TURN_MS = 1000;

type FloatingButtonProps = {
  icon: IconName;
  accessibilityLabel: string;
  onPress: () => void;
  // The icon turns while it works. With reduced motion in the phone settings, it stays still.
  loading?: boolean;
};

// Round button over the lower right corner of a screen. Only Home has one, to update from Steam (CLAUDE.md).
export function FloatingButton({ icon, accessibilityLabel, onPress, loading = false }: FloatingButtonProps) {
  const { colors } = useTheme();
  const angle = useSharedValue(0);

  useEffect(() => {
    if (!loading) return;
    angle.set(withRepeat(withTiming(360, { duration: TURN_MS, easing: Easing.linear }), -1));
    return () => {
      cancelAnimation(angle);
      angle.set(0);
    };
  }, [angle, loading]);

  const turning = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.get()}deg` }] }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: loading, busy: loading }}
      disabled={loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: colors.surface, borderColor: colors.border },
        pressed && styles.pressed,
      ]}>
      <Animated.View style={turning}>
        <Icon name={icon} color={colors.accent} size={IconSize.tab} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    position: 'absolute',
    right: Spacing.lg,
    bottom: Spacing.lg,
    width: FloatingButtonSize,
    height: FloatingButtonSize,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: FloatingButtonSize / 2,
  },
  pressed: {
    opacity: 0.6,
  },
});
