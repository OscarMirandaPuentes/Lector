import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { formatProgress, STATUS_LABEL } from '@/lib/tracking';
import type { Item } from '@/lib/types';

import { ItemCover } from './item-cover';
import { AppText } from './ui/app-text';
import { TextButton } from './ui/text-button';

type RecentGameRowProps = {
  item: Item;
  onOpen: (id: string) => void;
  onStart: (id: string) => void;
};

// A game played recently that is not in progress yet.
export function RecentGameRow({ item, onOpen, onStart }: RecentGameRowProps) {
  const details = [formatProgress('game', item.progress ?? 0, null), item.status && STATUS_LABEL[item.status]];
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        onPress={() => onOpen(item.id)}
        style={({ pressed }) => [styles.game, pressed && styles.pressed]}>
        <ItemCover uri={item.coverUrl} width={48} />
        <View style={styles.texts}>
          <AppText numberOfLines={2} style={styles.title}>
            {item.title}
          </AppText>
          <AppText variant="small" tone="muted">
            {details.filter(Boolean).join(' · ')}
          </AppText>
        </View>
      </Pressable>
      <TextButton label="Start" onPress={() => onStart(item.id)} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  game: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  texts: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.6,
  },
});
