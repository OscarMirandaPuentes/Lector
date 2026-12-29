import { StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { ItemCover } from './item-cover';
import { AppText } from './ui/app-text';
import { Icon } from './ui/icon';
import { Select, type Choice } from './ui/select';

export type CoverOrigin = 'camera' | 'gallery';

const OPTIONS: Choice<CoverOrigin | null>[] = [
  { value: 'camera', label: 'Take photo' },
  { value: 'gallery', label: 'Choose from gallery' },
];

type CoverButtonProps = {
  uri: string | null;
  width: number;
  onChoose: (origin: CoverOrigin) => void;
};

// Cover that opens the menu to change it, like the score square. Without a cover, a dotted box takes its place.
export function CoverButton({ uri, width, onChoose }: CoverButtonProps) {
  const { colors } = useTheme();
  return (
    <Select
      label="Cover"
      hideLabel
      placeholder={uri ? 'Change it' : 'Add one'}
      options={OPTIONS}
      value={null}
      onChange={(origin) => origin && onChoose(origin)}>
      {uri ? (
        <>
          <ItemCover uri={uri} width={width} />
          <View style={[styles.badge, { backgroundColor: colors.coverOverlay }]}>
            <Icon name="camera-outline" color={colors.onOverlay} />
          </View>
        </>
      ) : (
        <View style={[styles.empty, { width, height: width * 1.5, borderColor: colors.textMuted }]}>
          <Icon name="camera-outline" color={colors.textMuted} />
          <AppText variant="small" tone="muted">
            Add cover
          </AppText>
        </View>
      )}
    </Select>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    right: Spacing.xs,
    bottom: Spacing.xs,
    padding: Spacing.xs,
    borderRadius: Radius.sm,
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    borderWidth: 2,
    borderStyle: 'dotted',
    borderRadius: Radius.sm,
  },
});
