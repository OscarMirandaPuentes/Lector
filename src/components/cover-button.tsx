import { useState } from 'react';
import { Keyboard } from 'react-native';

import { CoverDialog, type CoverOrigin } from './cover-dialog';
import { IconButton } from './ui/icon-button';

type CoverButtonProps = {
  hasCover: boolean;
  // "overlay" while it is over the cover.
  tone: 'default' | 'overlay';
  onChoose: (origin: CoverOrigin) => void;
};

// Round button that opens a dialog to change the cover of an item.
export function CoverButton({ hasCover, tone, onChoose }: CoverButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const action = hasCover ? 'Change cover' : 'Add cover';

  const open = () => {
    Keyboard.dismiss();
    setIsOpen(true);
  };

  return (
    <>
      <IconButton icon="camera-outline" accessibilityLabel={action} tone={tone} onPress={open} />
      {isOpen && <CoverDialog title={action} onClose={() => setIsOpen(false)} onChoose={onChoose} />}
    </>
  );
}
