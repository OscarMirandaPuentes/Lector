import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { ItemCover } from './item-cover';
import { ITEM_ROW_HEIGHT } from './item-row';
import { AppText } from './ui/app-text';
import { Select, type Choice } from './ui/select';

const COVER_WIDTH = 48;
// Fits a number of three digits and the arrow of the droplist.
const POSITION_WIDTH = 76;

type OrderRowProps = {
  title: string;
  detail: string | null;
  coverUrl: string | null;
  // Places start at 1.
  position: number;
  positions: Choice<number>[];
  onMove: (from: number, to: number) => void;
};

// Item of a group while the user arranges it: its place is a droplist. Same height as the rows of the Collection.
export const OrderRow = memo(function OrderRow({ title, detail, coverUrl, position, positions, onMove }: OrderRowProps) {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, { borderBottomColor: colors.border }]}>
      <ItemCover uri={coverUrl} width={COVER_WIDTH} recyclingKey={title} />
      <View style={styles.texts}>
        <AppText numberOfLines={2} style={styles.title}>
          {title}
        </AppText>
        {detail && (
          <AppText variant="small" tone="muted" numberOfLines={1}>
            {detail}
          </AppText>
        )}
      </View>
      <View style={styles.position}>
        <Select
          compact
          label={`Position of ${title}`}
          options={positions}
          value={position}
          onChange={(next) => onMove(position, next)}
        />
      </View>
    </View>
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
  position: {
    width: POSITION_WIDTH,
  },
});
