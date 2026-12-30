import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { summarizeTracking, type Tracking } from '@/lib/tracking';

import { AppText } from './ui/app-text';
import { Icon } from './ui/icon';
import { ProgressLine } from './ui/progress-line';

type TrackingLineProps = {
  tracking: Tracking;
  achievements?: number | null;
  achievementsTotal?: number | null;
  // The mark beside the line already has the check.
  hideCheck?: boolean;
};

// Status and progress in one line: a bar while something is in progress, and a check once it is completed.
export function TrackingLine({
  tracking,
  achievements = null,
  achievementsTotal = null,
  hideCheck = false,
}: TrackingLineProps) {
  const { colors } = useTheme();
  const summary = summarizeTracking(tracking);
  const trophies = achievementsTotal ? `${achievements ?? 0}/${achievementsTotal}` : null;
  if (!summary && !trophies) return null;
  const text = [summary?.label, summary?.ratio === null ? summary.amount : null].filter(Boolean).join(' · ');
  return (
    <View
      accessible
      accessibilityLabel={[summary?.spoken, trophies && `${trophies} achievements`].filter(Boolean).join(', ')}
      style={styles.line}>
      {summary?.completed && !hideCheck && <Icon name="checkmark-outline" color={colors.accent} />}
      {text ? (
        <AppText variant="small" tone="muted" numberOfLines={1} style={styles.text}>
          {text}
        </AppText>
      ) : null}
      {summary && summary.ratio !== null && (
        <>
          <View style={styles.bar}>
            <ProgressLine ratio={summary.ratio} />
          </View>
          <AppText variant="small" tone="muted">
            {summary.amount}
          </AppText>
        </>
      )}
      {trophies && (
        <View style={styles.trophies}>
          <Icon name="trophy-outline" color={colors.textMuted} />
          <AppText variant="small" tone="muted">
            {trophies}
          </AppText>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  text: {
    flexShrink: 1,
  },
  bar: {
    flex: 1,
    flexDirection: 'row',
    maxWidth: 140,
  },
  trophies: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
});
