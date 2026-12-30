import { Pressable, StyleSheet, View } from 'react-native';

import { IconSize, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { AppText } from './app-text';
import { Icon, type IconName } from './icon';

export type DialogOption = { icon: IconName; label: string; onPress: () => void };

// Two or three actions to choose from inside a Dialog, as squares with an icon.
export function DialogOptions({ options }: { options: DialogOption[] }) {
  const { colors } = useTheme();
  return (
    <View style={styles.options}>
      {options.map(({ icon, label, onPress }) => (
        <Pressable
          key={label}
          accessibilityRole="button"
          onPress={onPress}
          style={({ pressed }) => [
            styles.option,
            { backgroundColor: colors.background, borderColor: colors.border },
            pressed && styles.pressed,
          ]}>
          <Icon name={icon} color={colors.accent} size={IconSize.option} />
          <AppText style={styles.label}>{label}</AppText>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  options: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  option: {
    flex: 1,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.md,
  },
  label: {
    fontWeight: '600',
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
});
