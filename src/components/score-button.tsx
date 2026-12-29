import { StyleSheet, View } from 'react-native';

import { Radius, ScoreSize } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { changeScore, scoreOfItem, SCORES } from '@/lib/tracking';
import type { Item, ItemPatch } from '@/lib/types';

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
      {score === null ? (
        <View style={[styles.empty, { borderColor: colors.textMuted }]}>
          <Icon name="star-outline" color={colors.textMuted} />
        </View>
      ) : (
        <ScoreBadge score={score} size="status" />
      )}
    </Select>
  );
}

const styles = StyleSheet.create({
  empty: {
    width: ScoreSize.status,
    height: ScoreSize.status,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderStyle: 'dotted',
    borderRadius: Radius.sm,
  },
});
