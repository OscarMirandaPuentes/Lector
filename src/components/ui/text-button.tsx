import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Radius, Spacing, TouchSize } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { AppText, type TextTone } from './app-text';
import { Icon, type IconName } from './icon';

type Variant = 'primary' | 'secondary' | 'plain' | 'danger';

type TextButtonProps = {
  label: string;
  onPress: () => void;
  icon?: IconName;
  variant?: Variant;
  disabled?: boolean;
  loading?: boolean;
  // Only for buttons that work as an option (see choice-chips.tsx).
  selected?: boolean;
  style?: StyleProp<ViewStyle>;
};

const textTone: Record<Variant, TextTone> = {
  primary: 'onAccent',
  secondary: 'default',
  plain: 'accent',
  danger: 'danger',
};

export function TextButton({
  label,
  onPress,
  icon,
  variant = 'secondary',
  disabled = false,
  loading = false,
  selected,
  style,
}: TextButtonProps) {
  const { colors } = useTheme();
  const color = {
    primary: colors.onAccent,
    secondary: colors.text,
    plain: colors.accent,
    danger: colors.danger,
  }[variant];

  const containerStyle: ViewStyle =
    variant === 'primary'
      ? { backgroundColor: colors.accent }
      : variant === 'plain'
        ? {}
        : { borderWidth: StyleSheet.hairlineWidth, borderColor: variant === 'danger' ? colors.danger : colors.border };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading, selected }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        variant === 'plain' && styles.plain,
        containerStyle,
        (pressed || disabled) && styles.dimmed,
        style,
      ]}>
      <View style={styles.content}>
        {loading ? (
          <ActivityIndicator color={color} />
        ) : (
          icon && <Icon name={icon} color={color} />
        )}
        <AppText tone={textTone[variant]} style={styles.label}>
          {label}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: TouchSize,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.lg,
    justifyContent: 'center',
  },
  plain: {
    paddingHorizontal: Spacing.sm,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  label: {
    fontWeight: '600',
  },
  dimmed: {
    opacity: 0.6,
  },
});
