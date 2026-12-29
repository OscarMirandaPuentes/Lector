import { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';

import { IconSize, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { ItemCover } from './item-cover';
import { AppText } from './ui/app-text';
import { Dialog } from './ui/dialog';
import { Icon, type IconName } from './ui/icon';

export type CoverOrigin = 'camera' | 'gallery';

const OPTIONS: { origin: CoverOrigin; icon: IconName; label: string }[] = [
  { origin: 'camera', icon: 'camera-outline', label: 'Take photo' },
  { origin: 'gallery', icon: 'images-outline', label: 'Gallery' },
];

type CoverButtonProps = {
  uri: string | null;
  width: number;
  onChoose: (origin: CoverOrigin) => void;
};

// Cover that opens a dialog to change it. Without a cover, a dotted box takes its place.
export function CoverButton({ uri, width, onChoose }: CoverButtonProps) {
  const { colors } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const action = uri ? 'Change cover' : 'Add cover';

  const open = () => {
    Keyboard.dismiss();
    setIsOpen(true);
  };

  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={action}
        onPress={open}
        style={({ pressed }) => pressed && styles.pressed}>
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
              {action}
            </AppText>
          </View>
        )}
      </Pressable>
      {isOpen && (
        <Dialog title={action} onClose={() => setIsOpen(false)}>
          <View style={styles.options}>
            {OPTIONS.map(({ origin, icon, label }) => (
              <Pressable
                key={origin}
                accessibilityRole="button"
                onPress={() => {
                  setIsOpen(false);
                  onChoose(origin);
                }}
                style={({ pressed }) => [
                  styles.option,
                  { backgroundColor: colors.background, borderColor: colors.border },
                  pressed && styles.pressed,
                ]}>
                <Icon name={icon} color={colors.accent} size={IconSize.option} />
                <AppText style={styles.label}>{label}</AppText>
              </Pressable>
            ))}
          </View>
        </Dialog>
      )}
    </View>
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
  options: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  option: {
    flex: 1,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.md,
  },
  label: {
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.6,
  },
});
