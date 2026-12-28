import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Category } from '@/lib/categories';
import { TYPE_PLURAL_LABEL } from '@/lib/tracking';
import type { ItemType } from '@/lib/types';

import { AppText } from './ui/app-text';

export const CATEGORY_TILE_HEIGHT = 128;

type CategoryTileProps = {
  category: Category;
  width: number;
  onPress: (type: ItemType) => void;
};

// A category with its name and number of items over some of its covers.
export function CategoryTile({ category, width, onPress }: CategoryTileProps) {
  const { colors } = useTheme();
  const { type, count, covers } = category;
  const label = TYPE_PLURAL_LABEL[type];
  const hasCovers = covers.length > 0;
  const tone = hasCovers ? 'onOverlay' : 'default';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${count} ${count === 1 ? 'item' : 'items'}`}
      onPress={() => onPress(type)}
      style={({ pressed }) => [
        styles.tile,
        { width, backgroundColor: colors.surfaceMuted },
        pressed && styles.pressed,
      ]}>
      <View style={styles.covers}>
        {covers.map((uri) => (
          <Image key={uri} source={{ uri }} cachePolicy="disk" contentFit="cover" transition={0} style={styles.cover} />
        ))}
      </View>
      <View style={[styles.texts, hasCovers && { backgroundColor: colors.coverOverlay }]}>
        <AppText variant="title" tone={tone}>
          {label}
        </AppText>
        <AppText variant="small" tone={tone}>
          {count}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    height: CATEGORY_TILE_HEIGHT,
    borderRadius: Radius.md,
    overflow: 'hidden',
  },
  covers: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
  },
  cover: {
    flex: 1,
  },
  texts: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
});
