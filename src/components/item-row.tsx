import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { badgesOf, sharedBadges, type Badge } from '@/lib/badges';
import { groupType, summarizeGroup, type ItemGroup, type ListedItem } from '@/lib/groups';
import { physicalLabel } from '@/lib/physical';
import {
  FORMAT_LABEL,
  isSetAside,
  progressTotalOf,
  scoreOfItem,
  summarizeTracking,
  TYPE_LABEL,
  type Tracking,
} from '@/lib/tracking';

import { ItemCover } from './item-cover';
import { PlatformBadges } from './platform-badges';
import { ItemMark } from './status-badge';
import { TrackingLine } from './tracking-line';
import { AppText } from './ui/app-text';
import { Icon } from './ui/icon';

const COVER_WIDTH = 48;
// Fixed row height: lets the list compute positions without measuring (getItemLayout).
export const ITEM_ROW_HEIGHT = COVER_WIDTH * 1.5 + Spacing.md * 2;

function join(parts: (string | null | undefined)[]): string {
  return parts.filter(Boolean).join(' · ');
}

type RowSelection = {
  onLongPress?: (id: string) => void;
  // Only while the user is choosing items: a check takes the place of the mark.
  selected?: boolean;
};

type ItemRowProps = {
  item: ListedItem;
  // The type is only useful when the list mixes several.
  showType: boolean;
  // A volume that is shown without its manga: it is stored as a book, and the user sees it as manga.
  isVolume?: boolean;
  onPress: (id: string) => void;
} & RowSelection;

export const ItemRow = memo(function ItemRow({ item, showType, isVolume = false, onPress, ...selection }: ItemRowProps) {
  return (
    <Row
      id={item.id}
      title={item.title}
      coverUrl={item.coverUrl}
      badges={badgesOf(item)}
      details={join([
        showType ? TYPE_LABEL[isVolume ? 'manga' : item.type] : null,
        item.format && FORMAT_LABEL[item.format],
        // The badges of a game already say it.
        item.type === 'game' ? null : physicalLabel(item.physical),
        item.creators.join(', '),
        item.releaseYear?.toString(),
      ])}
      tracking={
        // The status is the one of its manga, so an empty one is not the Backlog.
        isVolume && item.status === null
          ? null
          : { type: item.type, status: item.status, progress: item.progress, progressTotal: progressTotalOf(item) }
      }
      achievements={item.achievements}
      achievementsTotal={item.achievementsTotal}
      score={scoreOfItem(item)}
      onPress={() => onPress(item.id)}
      {...selection}
    />
  );
});

type GroupRowProps = {
  group: ItemGroup;
  showType: boolean;
  onPress: (groupId: string) => void;
} & RowSelection;

// One row for all the seasons of a group, or for a manga with its volumes.
export const GroupRow = memo(function GroupRow({ group, showType, onPress, ...selection }: GroupRowProps) {
  const { coverUrl, count, years, status, progress, progressTotal, score } = summarizeGroup(group);
  const type = groupType(group.items);
  return (
    <Row
      id={group.id}
      title={group.title}
      coverUrl={coverUrl}
      badges={sharedBadges(group.items)}
      details={join([showType ? TYPE_LABEL[type] : null, count, years])}
      tracking={{ type, status, progress, progressTotal }}
      score={score}
      onPress={() => onPress(group.id)}
      {...selection}
    />
  );
});

type RowProps = {
  id: string;
  title: string;
  coverUrl: string | null;
  badges: Badge[];
  details: string;
  tracking: Tracking | null;
  achievements?: number | null;
  achievementsTotal?: number | null;
  score: number | null;
  onPress: () => void;
} & RowSelection;

function Row({
  id,
  title,
  coverUrl,
  badges,
  details,
  tracking,
  achievements,
  achievementsTotal,
  score,
  onPress,
  onLongPress,
  selected,
}: RowProps) {
  const { colors } = useTheme();
  const status = tracking?.status ?? null;
  const hasDetails = details !== '' || badges.length > 0;
  const hasTracking = (tracking && summarizeTracking(tracking) !== null) || Boolean(achievementsTotal);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      onLongPress={onLongPress && (() => onLongPress(id))}
      style={({ pressed }) => [styles.row, { borderBottomColor: colors.border }, pressed && styles.pressed]}>
      <ItemCover uri={coverUrl} width={COVER_WIDTH} recyclingKey={id} muted={isSetAside(status)} />
      <View style={styles.texts}>
        <AppText numberOfLines={hasDetails && hasTracking ? 1 : 2} style={styles.title}>
          {title}
        </AppText>
        {hasDetails && (
          <View style={styles.details}>
            <PlatformBadges badges={badges} place="row" />
            <AppText
              variant="small"
              tone="muted"
              numberOfLines={1}
              accessibilityLabel={join([...badges.map((badge) => badge.spoken), details])}
              style={styles.detail}>
              {details}
            </AppText>
          </View>
        )}
        {tracking && (
          <TrackingLine
            tracking={tracking}
            achievements={achievements}
            achievementsTotal={achievementsTotal}
            hideCheck={selected === undefined && score === null}
          />
        )}
      </View>
      {selected === undefined ? (
        <ItemMark status={status} score={score} size="row" />
      ) : (
        <Icon
          name={selected ? 'checkmark-circle-outline' : 'ellipse-outline'}
          color={selected ? colors.accent : colors.textMuted}
        />
      )}
    </Pressable>
  );
}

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
  details: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  detail: {
    flexShrink: 1,
  },
  pressed: {
    opacity: 0.6,
  },
});
