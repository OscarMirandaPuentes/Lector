import { StyleSheet, View } from 'react-native';

import { BadgeHeight, FontSize, IconSize, Radius, ScoreSize, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Badge } from '@/lib/badges';

import { AppText } from './ui/app-text';
import { Icon } from './ui/icon';

const MAX_BADGES = 3;

type PlatformBadgesProps = {
  badges: Badge[];
  // cover: over a cover, one above the other in its lower left corner. row: in a line of small text.
  place: 'cover' | 'row';
};

// Where the user has a game. A digital copy is an outline; a physical one is solid and has a box.
export function PlatformBadges({ badges, place }: PlatformBadgesProps) {
  if (badges.length === 0) return null;
  // The last place says how many are left.
  const shown = badges.length > MAX_BADGES ? badges.slice(0, MAX_BADGES - 1) : badges;
  const hidden = badges.length - shown.length;
  const isCover = place === 'cover';
  return (
    <View
      // The cover and the row already say them in words.
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      pointerEvents="none"
      style={isCover ? styles.overCover : styles.inRow}>
      {shown.map((badge) => (
        <BadgeBox key={badge.label} label={badge.label} isPhysical={badge.isPhysical} isCover={isCover} />
      ))}
      {hidden > 0 && <BadgeBox label={`+${hidden}`} isPhysical={false} isCover={isCover} />}
    </View>
  );
}

function BadgeBox({ label, isPhysical, isCover }: { label: string; isPhysical: boolean; isCover: boolean }) {
  const { colors } = useTheme();
  // In a row there is no picture behind, so the solid one takes the color of the text.
  const solid = isCover ? colors.coverSolid : colors.text;
  const onSolid = isCover ? colors.onCoverSolid : colors.background;
  const outline = isCover ? colors.onOverlay : colors.textMuted;
  const color = isPhysical ? onSolid : outline;
  return (
    <View
      style={[
        styles.badge,
        isPhysical
          ? // The edge keeps it visible over a white cover.
            { backgroundColor: solid, borderColor: isCover ? colors.coverOverlay : solid }
          : { backgroundColor: isCover ? colors.coverOverlay : undefined, borderColor: outline },
      ]}>
      {isPhysical && <Icon name="cube-outline" color={color} size={IconSize.badge} />}
      <AppText numberOfLines={1} style={[styles.label, { color }]}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  // It leaves the lower right corner to the score or the status.
  overCover: {
    position: 'absolute',
    left: Spacing.xs,
    right: ScoreSize.cover + Spacing.xs * 2,
    bottom: Spacing.xs,
    alignItems: 'flex-start',
    gap: 2,
  },
  inRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  badge: {
    maxWidth: '100%',
    height: BadgeHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: Spacing.xs,
    borderWidth: 1,
    borderRadius: Radius.sm / 2,
  },
  label: {
    flexShrink: 1,
    fontSize: FontSize.badge,
    lineHeight: BadgeHeight - 2,
    fontWeight: '700',
  },
});
