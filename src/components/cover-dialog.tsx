import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { IconSize, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { ItemCover } from './item-cover';
import { AppText } from './ui/app-text';
import { Dialog } from './ui/dialog';
import { Icon, type IconName } from './ui/icon';
import { TextButton } from './ui/text-button';

export type CoverOrigin = 'camera' | 'gallery';
export type CoverChoice = { id: string; title: string; coverUrl: string };

const OPTIONS: { origin: CoverOrigin | 'item'; icon: IconName; label: string }[] = [
  { origin: 'camera', icon: 'camera-outline', label: 'Take photo' },
  { origin: 'gallery', icon: 'images-outline', label: 'Gallery' },
  { origin: 'item', icon: 'albums-outline', label: 'From an item' },
];

const CHOICE_WIDTH = 80;
// Part of the screen for the covers to choose from.
const CHOICES_PART = 0.5;

type CoverDialogProps = {
  title: string;
  onClose: () => void;
  onChoose: (origin: CoverOrigin) => void;
  // Only for a group: the covers of its items.
  choices?: CoverChoice[];
  onChooseItem?: (choice: CoverChoice) => void;
  // Only for a group whose cover was chosen by the user.
  onReset?: () => void;
};

// Asks where the new cover of an item or of a group comes from.
export function CoverDialog({ title, onClose, onChoose, choices = [], onChooseItem, onReset }: CoverDialogProps) {
  const { colors } = useTheme();
  const window = useWindowDimensions();
  const [showItems, setShowItems] = useState(false);

  if (showItems) {
    return (
      <Dialog title="Choose a cover" onClose={onClose}>
        <ScrollView style={{ maxHeight: window.height * CHOICES_PART }} contentContainerStyle={styles.choices}>
          {choices.map((choice) => (
            <Pressable
              key={choice.id}
              accessibilityRole="button"
              accessibilityLabel={choice.title}
              onPress={() => {
                onClose();
                onChooseItem?.(choice);
              }}
              style={({ pressed }) => pressed && styles.pressed}>
              <ItemCover uri={choice.coverUrl} width={CHOICE_WIDTH} />
            </Pressable>
          ))}
        </ScrollView>
      </Dialog>
    );
  }

  return (
    <Dialog title={title} onClose={onClose}>
      <View style={styles.options}>
        {OPTIONS.filter(({ origin }) => origin !== 'item' || choices.length > 0).map(({ origin, icon, label }) => (
          <Pressable
            key={origin}
            accessibilityRole="button"
            onPress={() => {
              if (origin === 'item') {
                setShowItems(true);
                return;
              }
              onClose();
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
      {onReset && (
        <TextButton
          variant="plain"
          label="Use the automatic cover"
          onPress={() => {
            onClose();
            onReset();
          }}
        />
      )}
    </Dialog>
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
    gap: Spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.md,
  },
  label: {
    fontWeight: '600',
    textAlign: 'center',
  },
  choices: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  pressed: {
    opacity: 0.6,
  },
});
