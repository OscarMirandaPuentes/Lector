import type { ReactElement } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import type { Item } from '@/lib/types';

import { AppText } from './ui/app-text';

type CoverRowProps = {
  title: string;
  items: Item[];
  // Size of each card, so the list computes positions without measuring.
  width: number;
  height: number;
  renderItem: (item: Item) => ReactElement;
};

// Title and cards that scroll sideways. An empty row takes no space.
export function CoverRow({ title, items, width, height, renderItem }: CoverRowProps) {
  if (items.length === 0) return null;
  const length = width + Spacing.md;
  return (
    <View style={styles.section}>
      <AppText variant="title" accessibilityRole="header" style={styles.title}>
        {title}
      </AppText>
      <FlatList
        horizontal
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => renderItem(item)}
        getItemLayout={(_, index) => ({ length, offset: Spacing.lg + length * index, index })}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.cards}
        style={{ height }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.md,
  },
  title: {
    paddingHorizontal: Spacing.lg,
  },
  cards: {
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
  },
});
