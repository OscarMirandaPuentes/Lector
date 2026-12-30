import { PHYSICAL_FORMATS, PHYSICAL_LABEL } from '@/lib/physical';
import type { ItemType, PhysicalFormat } from '@/lib/types';

import { Chips } from './ui/chips';

type PhysicalPickerProps = {
  type: ItemType;
  value: PhysicalFormat[];
  onToggle: (format: PhysicalFormat) => void;
};

// Formats of the copies on the shelf. Nothing for a type that has none, such as manga.
export function PhysicalPicker({ type, value, onToggle }: PhysicalPickerProps) {
  const formats = PHYSICAL_FORMATS[type];
  if (formats.length === 0) return null;
  return (
    <Chips
      label="Physical copy"
      options={formats.map((format) => ({ value: format, label: PHYSICAL_LABEL[format] }))}
      value={value}
      onToggle={onToggle}
    />
  );
}
