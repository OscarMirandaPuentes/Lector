import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { STEAM_FAMILY } from '@/lib/platforms';
import { FORMAT_LABEL, formatTotal, progressToText } from '@/lib/tracking';
import type { NewItemInput } from '@/lib/types';

import { ItemCover } from './item-cover';
import { ITEM_ROW_HEIGHT } from './item-row';
import { AppText } from './ui/app-text';
import { Icon } from './ui/icon';

const ACTION_ICON = { Add: 'add-outline', Choose: 'chevron-forward-outline' } as const;

type CatalogRowProps = {
  entry: NewItemInput;
  // Without it, the row only shows the entry (review of an import).
  onAdd?: (entry: NewItemInput) => void;
  // "Choose" is used when the entry is linked to an item that already exists.
  action?: 'Add' | 'Choose';
  // Already in the collection: tapping it opens its details.
  isSaved?: boolean;
};

// Search result. Same height as the collection rows.
export const CatalogRow = memo(function CatalogRow({ entry, onAdd, action = 'Add', isSaved = false }: CatalogRowProps) {
  const { colors } = useTheme();
  const details = [
    entry.platform === STEAM_FAMILY ? STEAM_FAMILY : null,
    entry.releaseYear?.toString(),
    entry.format && FORMAT_LABEL[entry.format],
    entry.type === 'game' && entry.progress ? `${progressToText('game', entry.progress)} h` : null,
    formatTotal(entry),
    entry.creators?.join(', '),
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Pressable
      accessibilityRole={onAdd ? 'button' : undefined}
      accessibilityLabel={onAdd ? (isSaved ? `${entry.title}, in your collection` : `${action} ${entry.title}`) : undefined}
      disabled={!onAdd}
      onPress={() => onAdd?.(entry)}
      style={({ pressed }) => [styles.row, { borderBottomColor: colors.border }, pressed && styles.pressed]}>
      <ItemCover uri={entry.coverUrl ?? null} width={48} recyclingKey={`${entry.type}-${entry.source}-${entry.sourceId}`} />
      <View style={styles.texts}>
        <AppText numberOfLines={entry.subtitle ? 1 : 2} style={styles.title}>
          {entry.title}
        </AppText>
        {entry.subtitle ? (
          <AppText variant="small" tone="muted" numberOfLines={1}>
            {entry.subtitle}
          </AppText>
        ) : null}
        {details ? (
          <AppText variant="small" tone="muted" numberOfLines={1}>
            {details}
          </AppText>
        ) : null}
      </View>
      {onAdd && <Icon name={isSaved ? 'checkmark-circle-outline' : ACTION_ICON[action]} color={colors.accent} />}
    </Pressable>
  );
});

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
  pressed: {
    opacity: 0.6,
  },
});
