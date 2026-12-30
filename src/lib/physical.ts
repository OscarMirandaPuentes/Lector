// Physical copies: the format of what the user has on the shelf. An empty list means that it is not physical.
// Pure functions, tested in physical.test.ts.

import type { ImportUpdate } from '@/lib/import/plan';
import type { Item, ItemPatch, ItemType, PhysicalFormat } from '@/lib/types';

const VIDEO: PhysicalFormat[] = ['dvd', 'bluray', '4k'];

// In the order in which they are shown and stored. A manga has none of its own: its volumes are the physical copies.
export const PHYSICAL_FORMATS: Record<ItemType, PhysicalFormat[]> = {
  book: ['print', 'paperback', 'hardcover'],
  game: ['disc', 'cartridge'],
  anime: VIDEO,
  manga: [],
  series: VIDEO,
  movie: VIDEO,
};

export const PHYSICAL_LABEL: Record<PhysicalFormat, string> = {
  // A scanned book: the barcode does not say which cover it has.
  print: 'Printed',
  paperback: 'Paperback',
  hardcover: 'Hardcover',
  disc: 'Disc',
  cartridge: 'Cartridge',
  dvd: 'DVD',
  bluray: 'Blu-ray',
  '4k': '4K',
};

// Reads a list from outside: drops duplicates and what the type cannot have. "Printed" adds nothing to a known cover.
export function cleanPhysical(type: ItemType, values: unknown[]): PhysicalFormat[] {
  const formats = PHYSICAL_FORMATS[type].filter((format) => values.includes(format));
  return formats.length > 1 ? formats.filter((format) => format !== 'print') : formats;
}

// What one tap on a format does. "Printed" and the kind of cover replace each other.
export function toggledFormat(type: ItemType, formats: PhysicalFormat[], format: PhysicalFormat): PhysicalFormat[] {
  if (formats.includes(format)) return formats.filter((current) => current !== format);
  return format === 'print' ? [format] : cleanPhysical(type, [...formats, format]);
}

// Something on the shelf is owned. Without a physical copy, it can still be owned in digital.
function physicalPatch(physical: PhysicalFormat[]): ItemPatch {
  return physical.length > 0 ? { physical, owned: true } : { physical };
}

export function togglePhysical(item: Item, format: PhysicalFormat): ItemPatch {
  return physicalPatch(toggledFormat(item.type, item.physical, format));
}

// "DVD, Blu-ray". Null if it is not physical.
export function physicalLabel(formats: PhysicalFormat[]): string | null {
  return formats.length > 0 ? formats.map((format) => PHYSICAL_LABEL[format]).join(', ') : null;
}

// The items that can have a format: a manga chosen with its volumes is left out.
export function withFormats(items: Item[]): Item[] {
  return items.filter((item) => PHYSICAL_FORMATS[item.type].length > 0);
}

// Formats that all of these items can have, to mark them together.
export function sharedFormats(items: Item[]): PhysicalFormat[] {
  const [first, ...rest] = [...new Set(withFormats(items).map((item) => item.type))];
  return first ? PHYSICAL_FORMATS[first].filter((format) => rest.every((type) => PHYSICAL_FORMATS[type].includes(format))) : [];
}

// Formats that all of these items already have.
export function commonFormats(items: Item[]): PhysicalFormat[] {
  const marked = withFormats(items);
  return sharedFormats(marked).filter((format) => marked.every((item) => item.physical.includes(format)));
}

// Changes to mark several items together. Only what the user changed ("before" and "after" are what all of them have),
// so the formats that only some of them have stay.
export function physicalUpdates(items: Item[], before: PhysicalFormat[], after: PhysicalFormat[]): ImportUpdate[] {
  const added = after.filter((format) => !before.includes(format));
  const removed = before.filter((format) => !after.includes(format));
  return withFormats(items).flatMap((item) => {
    const kept = item.physical.filter((format) => !removed.includes(format));
    const physical = cleanPhysical(item.type, [...kept, ...added]);
    return physical.join() === item.physical.join() ? [] : [{ item, patch: physicalPatch(physical) }];
  });
}

// Items saved before the formats existed: a book with an ISBN was most likely scanned.
// Migration 9 does the same in the database.
export function convertOldPhysical(item: Pick<Item, 'type' | 'owned' | 'barcode'>): PhysicalFormat[] {
  return item.type === 'book' && item.owned && item.barcode !== null ? ['print'] : [];
}
