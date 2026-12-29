import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { ItemCover } from './item-cover';
import { ITEM_ROW_HEIGHT } from './item-row';
import { AppText } from './ui/app-text';
import { Icon } from './ui/icon';

type CheckRowProps = {
  id: string;
  title: string;
  coverUrl: string | null;
  // Up to two lines of small text.
  details: string[];
  selected: boolean;
  onPress: () => void;
};

// Row to choose items or groups before saving. Same height as the rows of the Collection.
export function CheckRow({ id, title, coverUrl, details, selected, onPress }: CheckRowProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={[title, details[0]].filter(Boolean).join(', ')}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: colors.border },
        (pressed || !selected) && styles.dimmed,
      ]}>
      <ItemCover uri={coverUrl} width={48} recyclingKey={id} />
      <View style={styles.texts}>
        <AppText numberOfLines={details.length > 1 ? 1 : 2} style={styles.title}>
          {title}
        </AppText>
        {details.map((line, index) => (
          <AppText key={index} variant="small" tone="muted" numberOfLines={1}>
            {line}
          </AppText>
        ))}
      </View>
      <Icon
        name={selected ? 'checkmark-circle-outline' : 'ellipse-outline'}
        color={selected ? colors.accent : colors.textMuted}
      />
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
  dimmed: {
    opacity: 0.6,
  },
});
