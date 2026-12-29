import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { parseProgress, PROGRESS_UNIT, progressToText, progressTotalOf } from '@/lib/tracking';
import type { Item } from '@/lib/types';

import { AppText } from './ui/app-text';
import { Dialog } from './ui/dialog';
import { TextButton } from './ui/text-button';
import { TextField } from './ui/text-field';

type ProgressDialogProps = {
  item: Item;
  onSave: (progress: number | null) => void;
  onClose: () => void;
};

// Asks for an exact page, episode, chapter or number of hours.
export function ProgressDialog({ item, onSave, onClose }: ProgressDialogProps) {
  const [text, setText] = useState(progressToText(item.type, item.progress));
  const [error, setError] = useState<string | null>(null);
  const total = progressTotalOf(item);
  const unit = PROGRESS_UNIT[item.type];

  const save = () => {
    const result = parseProgress(item.type, text);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onSave(result.value);
    onClose();
  };

  return (
    <Dialog title={item.title} onClose={onClose}>
      <View style={styles.row}>
        <View style={styles.flex}>
          <TextField
            accessibilityLabel={`Progress in ${unit}`}
            autoFocus
            selectTextOnFocus
            keyboardType={item.type === 'game' ? 'decimal-pad' : 'number-pad'}
            returnKeyType="done"
            placeholder="0"
            value={text}
            onChangeText={setText}
            onSubmitEditing={save}
          />
        </View>
        <AppText tone="muted">{total === null ? unit : `of ${total} ${unit}`}</AppText>
      </View>
      {error && (
        <AppText variant="small" tone="danger">
          {error}
        </AppText>
      )}
      <TextButton variant="primary" label="Save" onPress={save} />
    </Dialog>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.sm,
  },
  flex: {
    flex: 1,
  },
});
