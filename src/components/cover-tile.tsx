import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { badgesOf, sharedBadges } from '@/lib/badges';
import type { ListedItem } from '@/lib/groups';
import { isSetAside, statusLabel, type Tracking } from '@/lib/tracking';

import { ItemCover } from './item-cover';
import { PlatformBadges } from './platform-badges';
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
  // What the badges are about: an item, or all the ones of a group. Without it there are none.
  badgesFrom?: ListedItem | ListedItem[];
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
  badgesFrom,
  onPress,
  onLongPress,
  selected,
}: CoverTileProps) {
  const { colors } = useTheme();
  const badges = !badgesFrom ? [] : Array.isArray(badgesFrom) ? sharedBadges(badgesFrom) : badgesOf(badgesFrom);
  const inWords = [
    title,
    ...badges.map((badge) => badge.spoken),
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
      <PlatformBadges badges={badges} place="cover" />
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
