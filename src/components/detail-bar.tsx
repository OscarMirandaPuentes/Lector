import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Spacing, TouchSize } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { AppText } from './ui/app-text';
import { IconButton } from './ui/icon-button';

// Space that the bar takes at the top of the screen, with the status bar of the phone.
export function useDetailBarHeight(): number {
  return useSafeAreaInsets().top + TouchSize + Spacing.sm * 2;
}

// cover: only round buttons over a shade. plain: the same without a cover behind. solid: with the title.
export type DetailBarLook = 'cover' | 'plain' | 'solid';

type DetailBarProps = {
  title: string;
  look: DetailBarLook;
  right?: ReactNode;
};

// Title bar of the detail screen, over the content. It replaces the native one, which cannot change with the scroll.
export function DetailBar({ title, look, right }: DetailBarProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const height = useDetailBarHeight();
  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.bar,
        { height, paddingTop: insets.top },
        look === 'solid' && { backgroundColor: colors.surface },
        look === 'cover' && {
          experimental_backgroundImage: `linear-gradient(to bottom, ${colors.overlay}, ${colors.overlayClear})`,
        },
      ]}>
      <IconButton
        icon="arrow-back-outline"
        accessibilityLabel="Back"
        tone={look === 'cover' ? 'overlay' : 'default'}
        onPress={() => router.back()}
      />
      <View pointerEvents="none" style={styles.title}>
        {look === 'solid' && (
          <AppText variant="title" numberOfLines={1}>
            {title}
          </AppText>
        )}
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  title: {
    flex: 1,
  },
});
