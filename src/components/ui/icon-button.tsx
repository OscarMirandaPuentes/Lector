import { Pressable, StyleSheet } from 'react-native';

import { TouchSize } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Icon, type IconName } from './icon';

type IconButtonProps = {
  icon: IconName;
  // Obligatorio: los botones que solo tienen icono llevan accessibilityLabel (CLAUDE.md).
  accessibilityLabel: string;
  onPress: () => void;
  // "overlay" se usa sobre la cámara: fondo oscuro translúcido e icono claro.
  tone?: 'default' | 'overlay';
  selected?: boolean;
};

export function IconButton({ icon, accessibilityLabel, onPress, tone = 'default', selected }: IconButtonProps) {
  const { colors } = useTheme();
  const isOverlay = tone === 'overlay';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={selected === undefined ? undefined : { selected }}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.base,
        isOverlay && { backgroundColor: colors.overlay },
        pressed && styles.pressed,
      ]}>
      <Icon name={icon} color={isOverlay ? colors.onOverlay : colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    width: TouchSize,
    height: TouchSize,
    borderRadius: TouchSize / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
});
