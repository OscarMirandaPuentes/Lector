import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';

import { ItemCover } from './item-cover';
import { AppText } from './ui/app-text';

type CoverTileProps = {
  // Id of the item or of the group.
  id: string;
  title: string;
  coverUrl: string | null;
  width: number;
  onPress: (id: string) => void;
};

// Only the cover. Without one, the title takes its place.
export const CoverTile = memo(function CoverTile({ id, title, coverUrl, width, onPress }: CoverTileProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={() => onPress(id)}
      style={({ pressed }) => pressed && styles.pressed}>
      <ItemCover uri={coverUrl} width={width} recyclingKey={id} />
      {!coverUrl && (
        <View style={styles.title}>
          <AppText variant="small" tone="muted" numberOfLines={5} style={styles.centered}>
            {title}
          </AppText>
        </View>
      )}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  title: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
    padding: Spacing.sm,
  },
  centered: {
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
});
