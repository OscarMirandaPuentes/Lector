import { Pressable, StyleSheet, View } from 'react-native';

import { CountBadgeSize, Radius, TouchSize } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { AppText } from './ui/app-text';
import { Icon } from './ui/icon';

type FilterButtonProps = {
  // How many kinds of filters are in use.
  count: number;
  onPress: () => void;
};

// Opens the page of filters. It looks like the fields beside it, and says how many filters hide something.
export function FilterButton({ count, onPress }: FilterButtonProps) {
  const { colors } = useTheme();
  const isActive = count > 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={isActive ? `Filters, ${count} in use` : 'Filters'}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: colors.surface, borderColor: isActive ? colors.accent : colors.border },
        pressed && styles.pressed,
      ]}>
      <Icon name="options-outline" color={isActive ? colors.accent : colors.text} />
      {isActive && (
        <View style={[styles.count, { backgroundColor: colors.accent }]}>
          <AppText variant="small" tone="onAccent" style={styles.number}>
            {count}
          </AppText>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: TouchSize,
    height: TouchSize,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.md,
  },
  pressed: {
    opacity: 0.6,
  },
  // Over the corner of the button.
  count: {
    position: 'absolute',
    top: -CountBadgeSize / 3,
    right: -CountBadgeSize / 3,
    minWidth: CountBadgeSize,
    height: CountBadgeSize,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: CountBadgeSize / 2,
  },
  number: {
    lineHeight: CountBadgeSize,
    fontWeight: '700',
  },
});
