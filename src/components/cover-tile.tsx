import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { ItemCover } from './item-cover';
import { AppText } from './ui/app-text';
import { Icon } from './ui/icon';
import { ScoreBadge } from './ui/score-badge';

type CoverTileProps = {
  // Id of the item or of the group.
  id: string;
  title: string;
  coverUrl: string | null;
  width: number;
  score: number | null;
  onPress: (id: string) => void;
  onLongPress: (id: string) => void;
  // Only while the user is choosing items to group.
  selected?: boolean;
  disabled?: boolean;
};

// Only the cover, with the score in its corner. Without a cover, the title takes its place.
export const CoverTile = memo(function CoverTile({
  id,
  title,
  coverUrl,
  width,
  score,
  onPress,
  onLongPress,
  selected,
  disabled = false,
}: CoverTileProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={score === null ? title : `${title}, score ${score} out of 10`}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={() => onPress(id)}
      onLongPress={() => onLongPress(id)}
      style={({ pressed }) => (pressed || disabled) && styles.dimmed}>
      <ItemCover uri={coverUrl} width={width} recyclingKey={id} />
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
      {score !== null && (
        <View style={styles.score}>
          <ScoreBadge score={score} size="cover" />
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
  score: {
    position: 'absolute',
    right: Spacing.xs,
    bottom: Spacing.xs,
  },
  dimmed: {
    opacity: 0.6,
  },
});
