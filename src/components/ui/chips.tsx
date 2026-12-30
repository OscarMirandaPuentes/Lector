import { Pressable, StyleSheet, View } from 'react-native';

import { ChipHeight, Spacing, TouchSize } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { AppText } from './app-text';
import type { Choice } from './select';

type ChipsProps<T> = {
  // Shown above the options.
  label: string;
  options: Choice<T>[];
  value: readonly T[];
  onToggle: (value: T) => void;
};

// Options to choose several at once. For only one, use Select.
export function Chips<T extends string | number>({ label, options, value, onToggle }: ChipsProps<T>) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrapper}>
      <AppText variant="small" tone="muted">
        {label}
      </AppText>
      <View style={styles.options}>
        {options.map((option) => {
          const chosen = value.includes(option.value);
          return (
            <Pressable
              key={option.value}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: chosen }}
              accessibilityLabel={`${label}: ${option.label}`}
              onPress={() => onToggle(option.value)}
              hitSlop={(TouchSize - ChipHeight) / 2}
              style={({ pressed }) => [
                styles.chip,
                chosen
                  ? { backgroundColor: colors.accent, borderColor: colors.accent }
                  : { backgroundColor: colors.surface, borderColor: colors.border },
                pressed && styles.pressed,
              ]}>
              <AppText variant="small" tone={chosen ? 'onAccent' : 'default'}>
                {option.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: Spacing.sm,
  },
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  chip: {
    minHeight: ChipHeight,
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: ChipHeight / 2,
  },
  pressed: {
    opacity: 0.6,
  },
});
