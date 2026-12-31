import { Pressable, StyleSheet, View } from 'react-native';

import { CountBadgeSize, Radius, Spacing, TouchSize } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { AppText } from './ui/app-text';
import { Icon } from './ui/icon';

type FilterButtonProps = {
  // How many kinds of filters are in use.
  count: number;
  onPress: () => void;
  onClear: () => void;
};

// Opens the page of filters. It looks like the fields beside it, and says how many filters hide something. While there
// are any, its second half removes them.
export function FilterButton({ count, onPress, onClear }: FilterButtonProps) {
  const { colors } = useTheme();
  const isActive = count > 0;
  const pressedStyle = ({ pressed }: { pressed: boolean }) => [styles.half, pressed && styles.pressed];
  return (
    <View style={[styles.button, { backgroundColor: colors.surface, borderColor: isActive ? colors.accent : colors.border }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={isActive ? `Filters, ${count} in use` : 'Filters'}
        onPress={onPress}
        style={pressedStyle}>
        <Icon name="options-outline" color={isActive ? colors.accent : colors.text} />
      </Pressable>
      {isActive && (
        <>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <Pressable accessibilityRole="button" accessibilityLabel="Clear filters" onPress={onClear} style={pressedStyle}>
            <Icon name="close-outline" color={colors.accent} />
          </Pressable>
          <View pointerEvents="none" style={[styles.count, { backgroundColor: colors.accent }]}>
            <AppText variant="small" tone="onAccent" style={styles.number}>
              {count}
            </AppText>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    height: TouchSize,
    flexDirection: 'row',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.md,
  },
  half: {
    width: TouchSize,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    width: StyleSheet.hairlineWidth,
    marginVertical: Spacing.sm,
  },
  pressed: {
    opacity: 0.6,
  },
  // Over the corner of the half that opens the page.
  count: {
    position: 'absolute',
    top: -CountBadgeSize / 3,
    left: -CountBadgeSize / 3,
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
