import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { Spacing } from '@/constants/theme';
import { commonCopies, copyUpdates, type GameCopies } from '@/lib/platforms';
import type { Item } from '@/lib/types';

import { GameCopyPicker } from './game-copy-picker';
import { PlatformPicker } from './platform-picker';
import { AppText } from './ui/app-text';
import { Dialog } from './ui/dialog';
import { TextButton } from './ui/text-button';

type CopiesDialogProps = {
  games: Item[];
  onClose: () => void;
  // "before" is what all the games had, and "after" what the user left.
  onSave: (before: GameCopies, after: GameCopies) => void;
};

// Marks the platforms of several games at once, and where they are physical. What is marked is what all of them have.
export function CopiesDialog({ games, onClose, onSave }: CopiesDialogProps) {
  const [before] = useState(() => commonCopies(games));
  const [after, setAfter] = useState(before);
  const isMixed = games.some(
    (game) =>
      game.platforms.length > before.platforms.length || game.physicalPlatforms.length > before.physicalPlatforms.length,
  );
  return (
    <Dialog title={`Platforms of ${games.length} ${games.length === 1 ? 'game' : 'games'}`} onClose={onClose}>
      <ScrollView contentContainerStyle={styles.content}>
        <PlatformPicker value={after} onChange={setAfter} />
        {after.platforms.length > 0 && <GameCopyPicker value={after} onChange={setAfter} />}
        {isMixed && (
          <AppText variant="small" tone="muted">
            Some of them also have other platforms, and they keep them.
          </AppText>
        )}
      </ScrollView>
      <TextButton
        variant="primary"
        label="Save"
        disabled={copyUpdates(games, before, after).length === 0}
        onPress={() => onSave(before, after)}
      />
    </Dialog>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: Spacing.md,
  },
});
