import type { Item } from '@/lib/types';

import { STATUS_ICON } from './status-badge';
import { AppText } from './ui/app-text';
import { Dialog } from './ui/dialog';
import { DialogOptions } from './ui/dialog-options';

// A series at its last episode has either ended or is waiting for another season.
export type FinishStatus = 'completed' | 'up_to_date';

type FinishDialogProps = {
  item: Item;
  onChoose: (status: FinishStatus) => void;
  onClose: () => void;
};

// Asks what the last episode of a series means, because the app does not know.
export function FinishDialog({ item, onChoose, onClose }: FinishDialogProps) {
  const choose = (status: FinishStatus) => () => {
    onClose();
    onChoose(status);
  };
  return (
    <Dialog title={item.title} onClose={onClose}>
      <AppText tone="muted">Has it ended, or are more episodes coming?</AppText>
      <DialogOptions
        options={[
          { icon: STATUS_ICON.completed, label: 'Completed', onPress: choose('completed') },
          { icon: STATUS_ICON.up_to_date, label: 'Up to date', onPress: choose('up_to_date') },
        ]}
      />
    </Dialog>
  );
}
