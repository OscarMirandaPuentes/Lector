import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { isSetAside, statusLabel, type Tracking } from '@/lib/tracking';

import { ItemCover } from './item-cover';
import { ItemMark } from './status-badge';
import { AppText } from './ui/app-text';
import { Icon } from './ui/icon';

type CoverTileProps = {
  // Id of the item or of the group.
  id: string;
  title: string;
  coverUrl: string | null;
  width: number;
  // Null for no mark.
  status: Tracking['status'];
  score: number | null;
  onPress: (id: string) => void;
  onLongPress: (id: string) => void;
  // Only while the user is choosing items.
  selected?: boolean;
};

// Only the cover, with the score or the status in its corner. Without a cover, the title takes its place.
export const CoverTile = memo(function CoverTile({
  id,
  title,
  coverUrl,
  width,
  status,
  score,
  onPress,
  onLongPress,
  selected,
}: CoverTileProps) {
  const { colors } = useTheme();
  const inWords = [
    title,
    status !== null && status !== 'mixed' && statusLabel(status),
    score !== null && `score ${score} out of 10`,
  ];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={inWords.filter(Boolean).join(', ')}
      accessibilityState={{ selected }}
      onPress={() => onPress(id)}
      onLongPress={() => onLongPress(id)}
      style={({ pressed }) => pressed && styles.pressed}>
      <ItemCover uri={coverUrl} width={width} recyclingKey={id} muted={isSetAside(status)} />
      {!coverUrl && (
        <View style={styles.title}>
          <AppText variant="small" tone="muted" numberOfLines={5} style={styles.centered}>
            {title}
          </AppText>
        </View>
      )}
      {selected && (
        <View style={[styles.selected, { borderColor: colors.accent }]}>
          <View style={[styles.check, { backgroundColor: colors.accent }]}>
            <Icon name="checkmark-outline" color={colors.onAccent} />
          </View>
        </View>
      )}
      <View style={styles.mark}>
        <ItemMark status={status} score={score} size="cover" />
      </View>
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
  selected: {
    ...StyleSheet.absoluteFill,
    alignItems: 'flex-end',
    borderWidth: 3,
    borderRadius: Radius.sm,
  },
  check: {
    padding: 2,
    borderBottomLeftRadius: Radius.sm,
  },
  mark: {
    position: 'absolute',
    right: Spacing.xs,
    bottom: Spacing.xs,
  },
  pressed: {
    opacity: 0.6,
  },
});
