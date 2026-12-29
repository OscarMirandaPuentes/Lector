import { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';

import { IconSize, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { AppText } from './ui/app-text';
import { Dialog } from './ui/dialog';
import { Icon, type IconName } from './ui/icon';
import { IconButton } from './ui/icon-button';

export type CoverOrigin = 'camera' | 'gallery';

const OPTIONS: { origin: CoverOrigin; icon: IconName; label: string }[] = [
  { origin: 'camera', icon: 'camera-outline', label: 'Take photo' },
  { origin: 'gallery', icon: 'images-outline', label: 'Gallery' },
];

type CoverButtonProps = {
  hasCover: boolean;
  // "overlay" while it is over the cover.
  tone: 'default' | 'overlay';
  onChoose: (origin: CoverOrigin) => void;
};

// Round button that opens a dialog to change the cover of an item.
export function CoverButton({ hasCover, tone, onChoose }: CoverButtonProps) {
  const { colors } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const action = hasCover ? 'Change cover' : 'Add cover';

  const open = () => {
    Keyboard.dismiss();
    setIsOpen(true);
  };

  return (
    <>
      <IconButton icon="camera-outline" accessibilityLabel={action} tone={tone} onPress={open} />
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
    </>
  );
}

const styles = StyleSheet.create({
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
