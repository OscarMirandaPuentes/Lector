import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Radius, Spacing, TouchSize } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { quickActionOf, type QuickAction } from '@/lib/home';
import { formatProgress, progressTotalOf, summarizeTracking, TYPE_LABEL } from '@/lib/tracking';
import type { Item } from '@/lib/types';

import { ItemCover } from './item-cover';
import { AppText } from './ui/app-text';
import { Icon } from './ui/icon';
import { ProgressLine } from './ui/progress-line';

const TITLE_HEIGHT = 22;
const BAR_HEIGHT = 4;

// Fixed height: lets the list compute positions without measuring (getItemLayout).
export function currentCardHeight(width: number): number {
  return width * 1.5 + Spacing.sm + TITLE_HEIGHT + Spacing.xs + BAR_HEIGHT + TouchSize;
}

type CurrentCardProps = {
  item: Item;
  width: number;
  onOpen: (id: string) => void;
  onAction: (id: string, action: QuickAction) => void;
};

// Something in progress: a large cover, how much is done and one button to update it.
export const CurrentCard = memo(function CurrentCard({ item, width, onOpen, onAction }: CurrentCardProps) {
  const { colors } = useTheme();
  const action = quickActionOf(item);
  const total = progressTotalOf(item);
  const summary = summarizeTracking({
    type: item.type,
    status: item.status,
    progress: item.progress,
    progressTotal: total,
  });
  const inWords = item.type === 'movie' ? TYPE_LABEL.movie : formatProgress(item.type, item.progress ?? 0, total);
  // With a bar, the numbers are enough: "6/12".
  const amount = summary?.ratio == null ? inWords : summary.amount;
  // The hours of a Steam game come from Steam, and a movie has nothing to count.
  const canType = action !== null && item.type !== 'movie';

  return (
    <View style={{ width, height: currentCardHeight(width) }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${item.title}, ${inWords}`}
        onPress={() => onOpen(item.id)}
        style={({ pressed }) => pressed && styles.pressed}>
        <ItemCover uri={item.coverUrl} width={width} recyclingKey={item.id} />
        <AppText numberOfLines={1} style={styles.title}>
          {item.title}
        </AppText>
      </Pressable>
      <View style={styles.bar}>{summary?.ratio != null && <ProgressLine ratio={summary.ratio} />}</View>
      <View style={styles.row}>
        <Pressable
          accessibilityRole={canType ? 'button' : undefined}
          accessibilityLabel={canType ? `Change progress, ${inWords}` : inWords}
          disabled={!canType}
          onPress={() => onAction(item.id, 'type')}
          style={({ pressed }) => [styles.amount, pressed && styles.pressed]}>
          <AppText variant="small" tone="muted" numberOfLines={1}>
            {amount}
          </AppText>
        </Pressable>
        {item.achievementsTotal ? (
          <View
            accessible
            accessibilityLabel={`${item.achievements ?? 0} of ${item.achievementsTotal} achievements`}
            style={styles.trophies}>
            <Icon name="trophy-outline" color={colors.textMuted} />
            <AppText variant="small" tone="muted">{`${item.achievements ?? 0}/${item.achievementsTotal}`}</AppText>
          </View>
        ) : null}
        {action && <ActionButton item={item} action={action} onPress={() => onAction(item.id, action)} />}
      </View>
    </View>
  );
});

function ActionButton({ item, action, onPress }: { item: Item; action: QuickAction; onPress: () => void }) {
  const { colors } = useTheme();
  const isComplete = action === 'complete';
  const label = { step: 'Add one', type: 'Change progress', complete: 'Mark as completed' }[action];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${item.title}`}
      hitSlop={{ top: Spacing.xs, bottom: Spacing.xs }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        isComplete
          ? { backgroundColor: colors.accent, borderColor: colors.accent }
          : { backgroundColor: colors.surface, borderColor: colors.border },
        pressed && styles.pressed,
      ]}>
      {action === 'step' ? (
        <AppText tone="accent" style={styles.actionText}>
          {item.type === 'game' ? '+1 h' : '+1'}
        </AppText>
      ) : (
        <Icon
          name={isComplete ? 'checkmark-outline' : 'create-outline'}
          color={isComplete ? colors.onAccent : colors.accent}
        />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  title: {
    height: TITLE_HEIGHT,
    marginTop: Spacing.sm,
    fontWeight: '600',
  },
  bar: {
    height: BAR_HEIGHT,
    flexDirection: 'row',
    marginTop: Spacing.xs,
  },
  row: {
    height: TouchSize,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  amount: {
    flex: 1,
    height: TouchSize,
    justifyContent: 'center',
  },
  trophies: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  // A little lower than the touch area, which hitSlop completes.
  action: {
    minWidth: TouchSize + Spacing.sm,
    height: TouchSize - Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.md,
  },
  actionText: {
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.6,
  },
});
