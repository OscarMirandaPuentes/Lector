import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';

import { Spacing } from '@/constants/theme';

import { ItemCover } from './item-cover';
import { Dialog } from './ui/dialog';
import { DialogOptions } from './ui/dialog-options';
import type { IconName } from './ui/icon';
import { TextButton } from './ui/text-button';

export type CoverOrigin = 'camera' | 'gallery';
export type CoverChoice = { id: string; title: string; coverUrl: string };

const ORIGINS: { origin: CoverOrigin; icon: IconName; label: string }[] = [
  { origin: 'camera', icon: 'camera-outline', label: 'Take photo' },
  { origin: 'gallery', icon: 'images-outline', label: 'Gallery' },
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
      <DialogOptions
        options={[
          ...ORIGINS.map(({ origin, icon, label }) => ({
            icon,
            label,
            onPress: () => {
              onClose();
              onChoose(origin);
            },
          })),
          ...(choices.length > 0
            ? [{ icon: 'albums-outline', label: 'From an item', onPress: () => setShowItems(true) } as const]
            : []),
        ]}
      />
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
  choices: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  pressed: {
    opacity: 0.6,
  },
});
