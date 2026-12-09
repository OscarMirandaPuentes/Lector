import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Item } from '@/lib/types';

import { BookCover } from './book-cover';
import { AppText } from './ui/app-text';

const COVER_WIDTH = 48;
// Alto fijo de la fila: permite a la lista calcular posiciones sin medir (getItemLayout).
export const BOOK_ROW_HEIGHT = COVER_WIDTH * 1.5 + Spacing.md * 2;

type BookRowProps = {
  item: Item;
  onPress: (id: string) => void;
};

export const BookRow = memo(function BookRow({ item, onPress }: BookRowProps) {
  const { colors } = useTheme();
  const details = [item.creators.join(', '), item.releaseYear?.toString()].filter(Boolean).join(' · ');

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => onPress(item.id)}
      style={({ pressed }) => [styles.row, { borderBottomColor: colors.border }, pressed && styles.pressed]}>
      <BookCover uri={item.coverUrl} width={COVER_WIDTH} recyclingKey={item.id} />
      <View style={styles.texts}>
        <AppText numberOfLines={2} style={styles.title}>
          {item.title}
        </AppText>
        {details ? (
          <AppText variant="small" tone="muted" numberOfLines={1}>
            {details}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    height: BOOK_ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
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
