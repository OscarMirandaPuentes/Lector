import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { describeRow, nearbyRows, type SeasonRow } from '@/lib/seasons';
import { formatDate } from '@/lib/tracking';

import { FinishPicker } from './finish-field';
import { ScoreSelect } from './score-button';
import { AppText } from './ui/app-text';
import { IconButton } from './ui/icon-button';
import { TextButton } from './ui/text-button';

const ROW_HEIGHT = 60;

type SeasonListProps = {
  title: string;
  rows: SeasonRow[];
  onOpen: (key: string) => void;
  onMark: (key: string) => void;
  onScore: (key: string, score: number | null) => void;
  onFinish: (key: string, finishedAt: string | null) => void;
};

// The seasons of a series or of an anime, to mark each one as watched and then say when, and give it a score.
export function SeasonList({ title, rows, onOpen, onMark, onScore, onFinish }: SeasonListProps) {
  const { colors } = useTheme();
  const [showAll, setShowAll] = useState(false);
  // The season whose date is being chosen.
  const [dated, setDated] = useState<string | null>(null);
  const datedRow = rows.find((row) => row.key === dated);
  const shown = showAll ? rows : nearbyRows(rows);
  return (
    <View>
      <AppText variant="small" tone="muted">
        {title}
      </AppText>
      {shown.map((row) => (
        <View key={row.key} style={[styles.row, { borderBottomColor: colors.border }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: row.isCurrent }}
            // Its details are already open.
            disabled={row.isCurrent}
            onPress={() => onOpen(row.key)}
            style={({ pressed }) => [styles.texts, pressed && styles.pressed]}>
            {/* The seasons of an anime often differ only in the end of their title. */}
            <AppText
              tone={row.isCurrent ? 'accent' : 'default'}
              numberOfLines={1}
              ellipsizeMode="middle"
              style={styles.title}>
              {row.title}
            </AppText>
            <AppText variant="small" tone="muted" numberOfLines={1}>
              {describeRow(row)}
            </AppText>
          </Pressable>
          {row.finish && (
            <IconButton
              icon="calendar-outline"
              accessibilityLabel={`Finish date of ${row.title}: ${row.finish.finishedAt ? formatDate(row.finish.finishedAt) : 'not set'}`}
              onPress={() => setDated(row.key)}
            />
          )}
          {row.action === 'score' && (
            <ScoreSelect label={`Score of ${row.title}`} score={row.score} onChange={(score) => onScore(row.key, score)} />
          )}
          {/* The same circle as in the list of episodes. */}
          {row.action === 'mark' && (
            <IconButton
              icon="ellipse-outline"
              accessibilityLabel={`Mark ${row.title} as watched`}
              onPress={() => onMark(row.key)}
            />
          )}
        </View>
      ))}
      {shown.length < rows.length && (
        <TextButton variant="plain" label={`Show all ${rows.length}`} onPress={() => setShowAll(true)} style={styles.more} />
      )}
      {datedRow?.finish && (
        <FinishPicker
          title={`${datedRow.title} finished`}
          value={datedRow.finish}
          onChange={(finishedAt) => onFinish(datedRow.key, finishedAt)}
          onClose={() => setDated(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    height: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  texts: {
    flex: 1,
    height: ROW_HEIGHT,
    justifyContent: 'center',
    gap: 2,
  },
  title: {
    fontWeight: '600',
  },
  more: {
    alignSelf: 'flex-start',
  },
  pressed: {
    opacity: 0.6,
  },
});
