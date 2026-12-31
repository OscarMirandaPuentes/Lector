import { memo } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Spacing, TouchSize } from '@/constants/theme';
import { badgesOf } from '@/lib/badges';
import { actionLabel, describeCurrent, type QuickAction } from '@/lib/home';
import { TYPE_LABEL } from '@/lib/tracking';
import type { Item } from '@/lib/types';

import { CoverBackdrop } from './cover-backdrop';
import { PlatformBadges } from './platform-badges';
import { TrophyCount } from './trophy-count';
import { AppText } from './ui/app-text';
import { ProgressLine } from './ui/progress-line';
import { TextButton } from './ui/text-button';

// Height of the cover: relative to the width of the screen, with a limit so the rows below can be seen.
const COVER_RATIO = 0.9;
const COVER_MAX_PART = 0.42;
const EMPTY_RATIO = 0.25;

type HeroCardProps = {
  item: Item;
  onOpen: (id: string) => void;
  onAction: (id: string, action: QuickAction) => void;
};

// The last thing the user changed, at the top of Home: its faded cover, how much is done and the button to update it.
export const HeroCard = memo(function HeroCard({ item, onOpen, onAction }: HeroCardProps) {
  const window = useWindowDimensions();
  const { action, ratio, amount, inWords, canType } = describeCurrent(item);
  const badges = badgesOf(item);
  const coverHeight = Math.round(
    Math.min(window.width * (item.coverUrl ? COVER_RATIO : EMPTY_RATIO), window.height * COVER_MAX_PART),
  );
  return (
    <View>
      <CoverBackdrop uri={item.coverUrl} width={window.width} height={coverHeight} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[item.title, ...badges.map((badge) => badge.spoken), inWords].join(', ')}
        onPress={() => onOpen(item.id)}
        style={({ pressed }) => [styles.texts, { paddingTop: coverHeight - Spacing.xxl }, pressed && styles.pressed]}>
        <AppText variant="heading" numberOfLines={2}>
          {item.title}
        </AppText>
        <View style={styles.details}>
          <PlatformBadges badges={badges} place="row" />
          <AppText variant="small" tone="muted" numberOfLines={1} style={styles.detail}>
            {[TYPE_LABEL[item.type], ...item.creators].join(' · ')}
          </AppText>
        </View>
      </Pressable>
      {ratio !== null && (
        <View style={styles.bar}>
          <ProgressLine ratio={ratio} />
        </View>
      )}
      <View style={styles.row}>
        {/* A movie has nothing to count, and its type is already above. */}
        {item.type === 'movie' ? (
          <View style={styles.amount} />
        ) : (
          <Pressable
            accessibilityRole={canType ? 'button' : undefined}
            accessibilityLabel={canType ? `Change progress, ${inWords}` : inWords}
            disabled={!canType}
            onPress={() => onAction(item.id, 'type')}
            style={({ pressed }) => [styles.amount, pressed && styles.pressed]}>
            <AppText>{amount}</AppText>
          </Pressable>
        )}
        <TrophyCount item={item} />
        {action && (
          <TextButton variant="primary" label={actionLabel(item, action)} onPress={() => onAction(item.id, action)} />
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  texts: {
    gap: Spacing.xs,
    paddingHorizontal: Spacing.lg,
  },
  details: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  detail: {
    flexShrink: 1,
  },
  bar: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
  },
  amount: {
    flex: 1,
    minHeight: TouchSize,
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
});
