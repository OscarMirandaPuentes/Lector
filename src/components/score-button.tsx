import { StyleSheet, View } from 'react-native';

import { Radius, ScoreSize, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { changeScore, SCORE_LEVEL_LABEL, scoreLevel, scoreOfItem, SCORES } from '@/lib/tracking';
import type { Item, ItemPatch } from '@/lib/types';

import { AppText } from './ui/app-text';
import { Icon } from './ui/icon';
import { ScoreBadge } from './ui/score-badge';
import { Select, type Choice } from './ui/select';

const OPTIONS: Choice<number | null>[] = [
  ...SCORES.map((score) => ({ value: score, label: String(score) })),
  { value: null, label: 'No score' },
];

type ScoreButtonProps = {
  item: Item;
  onChange: (patch: ItemPatch) => void;
};

// Score square that opens the menu to rate. Only for items that can be scored (canScore).
export function ScoreButton({ item, onChange }: ScoreButtonProps) {
  const { colors } = useTheme();
  const score = scoreOfItem(item);
  return (
    <Select
      label="My score"
      hideLabel
      placeholder="No score"
      options={OPTIONS}
      value={score}
      onChange={(next) => onChange(changeScore(item, next))}>
      <View style={styles.row}>
        {score === null ? (
          <View style={[styles.empty, { borderColor: colors.textMuted }]}>
            <Icon name="star-outline" color={colors.textMuted} />
          </View>
        ) : (
          <ScoreBadge score={score} size="detail" />
        )}
        <AppText tone={score === null ? 'muted' : 'default'} style={styles.text}>
          {score === null ? 'Rate it' : SCORE_LEVEL_LABEL[scoreLevel(score)]}
        </AppText>
      </View>
    </Select>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  empty: {
    width: ScoreSize.detail,
    height: ScoreSize.detail,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderStyle: 'dotted',
    borderRadius: Radius.sm,
  },
  text: {
    fontWeight: '600',
  },
});
