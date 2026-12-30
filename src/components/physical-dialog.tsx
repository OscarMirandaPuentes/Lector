import { useState } from 'react';

import { commonFormats, PHYSICAL_LABEL, sharedFormats, toggledFormat, withFormats } from '@/lib/physical';
import type { Item, PhysicalFormat } from '@/lib/types';

import { AppText } from './ui/app-text';
import { Chips } from './ui/chips';
import { Dialog } from './ui/dialog';
import { TextButton } from './ui/text-button';

type PhysicalDialogProps = {
  items: Item[];
  onClose: () => void;
  // "before" are the formats that all the items had, and "after" the ones that the user left.
  onSave: (before: PhysicalFormat[], after: PhysicalFormat[]) => void;
};

// Marks the format of several items at once. A chosen format is one that all of them have.
export function PhysicalDialog({ items, onClose, onSave }: PhysicalDialogProps) {
  const [before] = useState(() => commonFormats(items));
  const [after, setAfter] = useState(before);
  const marked = withFormats(items);
  const isMixed = marked.some((item) => item.physical.some((format) => !before.includes(format)));
  const isSame = before.length === after.length && before.every((format) => after.includes(format));
  return (
    <Dialog title="Physical copy" onClose={onClose}>
      <Chips
        label={`Format of ${marked.length} ${marked.length === 1 ? 'item' : 'items'}`}
        options={sharedFormats(items).map((format) => ({ value: format, label: PHYSICAL_LABEL[format] }))}
        value={after}
        onToggle={(format) => setAfter((current) => toggledFormat(marked[0].type, current, format))}
      />
      {isMixed && (
        <AppText variant="small" tone="muted">
          Some of them already have another format, and they keep it.
        </AppText>
      )}
      <TextButton variant="primary" label="Save" disabled={isSame} onPress={() => onSave(before, after)} />
    </Dialog>
  );
}
