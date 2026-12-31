import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { PlatformLogoSize, Radius, Spacing, TouchSize } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { GAME_PLATFORMS, PLATFORM_LABEL } from '@/lib/platforms';
import type { GamePlatform } from '@/lib/types';

import { AppText } from './ui/app-text';
import { Icon } from './ui/icon';

// Logos from Material Design Icons (Apache 2.0). Each one is a single shape, so it takes the color of the theme.
const LOGOS: Record<GamePlatform, number> = {
  steam: require('@/assets/images/platforms/steam.svg'),
  playstation: require('@/assets/images/platforms/playstation.svg'),
  nintendo: require('@/assets/images/platforms/nintendo.svg'),
  xbox: require('@/assets/images/platforms/xbox.svg'),
};

type PlatformPickerProps = {
  value: GamePlatform[];
  onToggle: (platform: GamePlatform) => void;
};

// Logos of the platforms, to mark the ones where the user bought the game.
export function PlatformPicker({ value, onToggle }: PlatformPickerProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrapper}>
      <AppText variant="small" tone="muted">
        Platforms
      </AppText>
      <View style={styles.options}>
        {GAME_PLATFORMS.map((platform) => {
          const marked = value.includes(platform);
          return (
            <Pressable
              key={platform}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: marked }}
              accessibilityLabel={PLATFORM_LABEL[platform]}
              onPress={() => onToggle(platform)}
              style={({ pressed }) => [
                styles.option,
                { backgroundColor: colors.surface, borderColor: marked ? colors.accent : colors.border },
                pressed && styles.pressed,
              ]}>
              <Image
                source={LOGOS[platform]}
                tintColor={marked ? colors.accent : colors.textMuted}
                contentFit="contain"
                style={styles.logo}
              />
              <AppText variant="small" tone={marked ? 'accent' : 'muted'} numberOfLines={1} style={styles.label}>
                {PLATFORM_LABEL[platform]}
              </AppText>
              {marked && <Icon name="checkmark-outline" color={colors.accent} />}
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
  // Two per line: a third one does not fit beside them.
  option: {
    flexBasis: '40%',
    flexGrow: 1,
    minHeight: TouchSize,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderWidth: 1,
    borderRadius: Radius.md,
  },
  pressed: {
    opacity: 0.6,
  },
  logo: {
    width: PlatformLogoSize,
    height: PlatformLogoSize,
  },
  label: {
    flex: 1,
  },
});
