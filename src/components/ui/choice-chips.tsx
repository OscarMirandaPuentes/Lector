import { ScrollView, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';

import { TextButton } from './text-button';

export type Choice<T> = { value: T; label: string };

type ChoiceChipsProps<T> = {
  options: Choice<T>[];
  value: T | null;
  // Also called when the selected option is tapped, so the screen decides whether that clears it.
  onChange: (value: T) => void;
  // "scroll" keeps a single row that moves sideways; "wrap" uses as many rows as needed.
  layout?: 'scroll' | 'wrap';
};

// Row of options where at most one is selected. Used for filters and short lists of choices.
export function ChoiceChips<T extends string>({ options, value, onChange, layout = 'wrap' }: ChoiceChipsProps<T>) {
  const chips = options.map((option) => (
    <TextButton
      key={option.value}
      label={option.label}
      variant={option.value === value ? 'primary' : 'secondary'}
      selected={option.value === value}
      onPress={() => onChange(option.value)}
    />
  ));

  if (layout === 'wrap') return <View style={[styles.row, styles.wrap]}>{chips}</View>;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={styles.scroll}
      contentContainerStyle={[styles.row, styles.scrollContent]}>
      {chips}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  wrap: {
    flexWrap: 'wrap',
  },
  scroll: {
    flexGrow: 0,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
  },
});
