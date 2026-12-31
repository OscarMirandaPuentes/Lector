import { StyleSheet, View } from 'react-native';

import { Radius, ScoreSize } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { changeScore, scoreOf, scoreOfItem, SCORES, seasonsAverage } from '@/lib/tracking';
import type { Item, ItemPatch } from '@/lib/types';

import { Icon } from './ui/icon';
import { ScoreBadge } from './ui/score-badge';
import { Select } from './ui/select';

type ScoreSelectProps = {
  label: string;
  // The score to show.
  score: number | null;
  // The one that the user chose, if the score comes from somewhere else.
  chosen?: number | null;
  // The option that takes the score away.
  emptyLabel?: string;
  onChange: (score: number | null) => void;
};

// Score square that opens the menu to rate. It is dotted without a score.
export function ScoreSelect({ label, score, chosen = score, emptyLabel = 'No score', onChange }: ScoreSelectProps) {
  const { colors } = useTheme();
  return (
    <Select
      label={label}
      hideLabel
      options={[...SCORES.map((value) => ({ value, label: String(value) })), { value: null, label: emptyLabel }]}
      value={chosen}
      onChange={onChange}>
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

type ScoreButtonProps = {
  item: Item;
  onChange: (patch: ItemPatch) => void;
};

// Score of an item. Only for items that can be scored (canScore). A series without its own shows the average of its seasons.
export function ScoreButton({ item, onChange }: ScoreButtonProps) {
  const average = scoreOf(seasonsAverage(item));
  return (
    <ScoreSelect
      label="My score"
      score={scoreOfItem(item)}
      chosen={scoreOf(item.rating)}
      emptyLabel={average === null ? undefined : `Average (${average})`}
      onChange={(next) => onChange(changeScore(item, next))}
    />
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
