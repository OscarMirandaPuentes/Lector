import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { PlatformLogoSize, Radius, Spacing, TouchSize } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  brandOfPlatform,
  GAME_BRANDS,
  platformLabel,
  systemsOf,
  toggleBrand,
  toggleSystem,
  type GameCopies,
} from '@/lib/platforms';
import type { GameBrand } from '@/lib/types';

import { AppText } from './ui/app-text';
import { Chips } from './ui/chips';
import { Icon } from './ui/icon';

// Logos from Material Design Icons (Apache 2.0). Each one is a single shape, so it takes the color of the theme.
const LOGOS: Record<GameBrand, number> = {
  steam: require('@/assets/images/platforms/steam.svg'),
  playstation: require('@/assets/images/platforms/playstation.svg'),
  nintendo: require('@/assets/images/platforms/nintendo.svg'),
  xbox: require('@/assets/images/platforms/xbox.svg'),
};

type PlatformPickerProps = {
  value: GameCopies;
  onChange: (copies: GameCopies) => void;
};

// Where the user has the game: the logos of the brands and, below them, the systems of the marked ones.
export function PlatformPicker({ value, onChange }: PlatformPickerProps) {
  const { colors } = useTheme();
  const marked = GAME_BRANDS.filter((brand) => value.platforms.some((platform) => brandOfPlatform(platform) === brand));
  return (
    <View style={styles.wrapper}>
      <AppText variant="small" tone="muted">
        Platforms
      </AppText>
      <View style={styles.options}>
        {GAME_BRANDS.map((brand) => {
          const isMarked = marked.includes(brand);
          return (
            <Pressable
              key={brand}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: isMarked }}
              accessibilityLabel={platformLabel(brand)}
              onPress={() => onChange(toggleBrand(value, brand))}
              style={({ pressed }) => [
                styles.option,
                { backgroundColor: colors.surface, borderColor: isMarked ? colors.accent : colors.border },
                pressed && styles.pressed,
              ]}>
              <Image
                source={LOGOS[brand]}
                tintColor={isMarked ? colors.accent : colors.textMuted}
                contentFit="contain"
                style={styles.logo}
              />
              <AppText variant="small" tone={isMarked ? 'accent' : 'muted'} numberOfLines={1} style={styles.label}>
                {platformLabel(brand)}
              </AppText>
              {isMarked && <Icon name="checkmark-outline" color={colors.accent} />}
            </Pressable>
          );
        })}
      </View>
      {marked.map((brand) => {
        const systems = systemsOf(brand);
        return systems.length === 0 ? null : (
          <Chips
            key={brand}
            label={platformLabel(brand)}
            options={systems.map((system) => ({ value: system, label: platformLabel(system) }))}
            value={value.platforms}
            onToggle={(system) => onChange(toggleSystem(value, system))}
          />
        );
      })}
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
    // Little space, so "PlayStation" also fits in a dialog.
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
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
