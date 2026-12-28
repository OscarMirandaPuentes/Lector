import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { describeProgress, FORMAT_LABEL, scoreOf, STATUS_LABEL, TYPE_LABEL } from '@/lib/tracking';
import type { Item } from '@/lib/types';

import { ItemCover } from './item-cover';
import { AppText } from './ui/app-text';
import { ScoreBadge } from './ui/score-badge';

const COVER_WIDTH = 48;
// Fixed row height: lets the list compute positions without measuring (getItemLayout).
export const ITEM_ROW_HEIGHT = COVER_WIDTH * 1.5 + Spacing.md * 2;

type ItemRowProps = {
  item: Item;
  // The type is only useful when the list mixes several.
  showType: boolean;
  onPress: (id: string) => void;
};

function join(parts: (string | null | undefined)[]): string {
  return parts.filter(Boolean).join(' · ');
}

export const ItemRow = memo(function ItemRow({ item, showType, onPress }: ItemRowProps) {
  const { colors } = useTheme();
  const details = join([
    showType ? TYPE_LABEL[item.type] : null,
    item.format && FORMAT_LABEL[item.format],
    item.creators.join(', '),
    item.releaseYear?.toString(),
  ]);
  const tracking = join([item.status && STATUS_LABEL[item.status], describeProgress(item)]);
  const score = scoreOf(item.rating);

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => onPress(item.id)}
      style={({ pressed }) => [styles.row, { borderBottomColor: colors.border }, pressed && styles.pressed]}>
      <ItemCover uri={item.coverUrl} width={COVER_WIDTH} recyclingKey={item.id} />
      <View style={styles.texts}>
        <AppText numberOfLines={details && tracking ? 1 : 2} style={styles.title}>
          {item.title}
        </AppText>
        {details ? (
          <AppText variant="small" tone="muted" numberOfLines={1}>
            {details}
          </AppText>
        ) : null}
        {tracking ? (
          <AppText variant="small" tone="muted" numberOfLines={1}>
            {tracking}
          </AppText>
        ) : null}
      </View>
      {score !== null && <ScoreBadge score={score} size="row" />}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    height: ITEM_ROW_HEIGHT,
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
