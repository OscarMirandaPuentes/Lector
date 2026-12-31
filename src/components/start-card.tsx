import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing, TouchSize } from '@/constants/theme';
import { badgesOf } from '@/lib/badges';
import type { Item } from '@/lib/types';

import { ItemCover } from './item-cover';
import { PlatformBadges } from './platform-badges';
import { AppText } from './ui/app-text';
import { TextButton } from './ui/text-button';

const TITLE_HEIGHT = 22;
const DETAIL_HEIGHT = 18;

// Fixed height: lets the row compute positions without measuring (getItemLayout).
export function startCardHeight(width: number): number {
  return width * 1.5 + Spacing.sm + TITLE_HEIGHT + DETAIL_HEIGHT + Spacing.sm + TouchSize;
}

type StartCardProps = {
  item: Item;
  width: number;
  detail: string;
  onOpen: (id: string) => void;
  onStart: (item: Item) => void;
};

// Something that is not in progress yet, with a button to start it.
export const StartCard = memo(function StartCard({ item, width, detail, onOpen, onStart }: StartCardProps) {
  const badges = badgesOf(item);
  return (
    <View style={{ width, height: startCardHeight(width) }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[item.title, ...badges.map((badge) => badge.spoken), detail].join(', ')}
        onPress={() => onOpen(item.id)}
        style={({ pressed }) => pressed && styles.pressed}>
        <View>
          <ItemCover uri={item.coverUrl} width={width} recyclingKey={item.id} />
          <PlatformBadges badges={badges} place="cover" />
        </View>
        <AppText numberOfLines={1} style={styles.title}>
          {item.title}
        </AppText>
        <AppText variant="small" tone="muted" numberOfLines={1} style={styles.detail}>
          {detail}
        </AppText>
      </Pressable>
      <TextButton label="Start" onPress={() => onStart(item)} />
    </View>
  );
});

const styles = StyleSheet.create({
  title: {
    height: TITLE_HEIGHT,
    marginTop: Spacing.sm,
    fontWeight: '600',
  },
  detail: {
    height: DETAIL_HEIGHT,
    marginBottom: Spacing.sm,
  },
  pressed: {
    opacity: 0.6,
  },
});
