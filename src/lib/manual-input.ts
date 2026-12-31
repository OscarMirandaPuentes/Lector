// Manual entry form: which fields each type has, and their validation.
// Pure functions, tested in manual-input.test.ts.

import { toIsbn13 } from '@/lib/isbn';
import { cleanPhysical } from '@/lib/physical';
import { isSubscription } from '@/lib/platforms';
import { hasProgressTotal, ownedByDefault, parseTotal } from '@/lib/tracking';
import type { GamePlatform, ItemFormat, ItemStatus, ItemType, NewItemInput, PhysicalFormat } from '@/lib/types';

export type ManualItemInput = {
  isbn: string;
  title: string;
  creator: string;
  publisher: string;
  platforms: GamePlatform[];
  // For the platforms that are not in the list.
  platform: string;
  physicalPlatforms: GamePlatform[];
  physical: PhysicalFormat[];
  year: string;
  total: string;
  format: ItemFormat | null;
  status: ItemStatus | null;
};

export const EMPTY_MANUAL_INPUT: ManualItemInput = {
  isbn: '',
  title: '',
  creator: '',
  publisher: '',
  platforms: [],
  platform: '',
  physicalPlatforms: [],
  physical: [],
  year: '',
  total: '',
  format: null,
  status: null,
};

type ManualFields = {
  isbn?: boolean;
  publisher?: boolean;
  platforms?: boolean;
  format?: boolean;
  // Label of the creator and total fields; without a label the form does not show them.
  creator?: string;
  total?: string;
};

// Title, year and status are common to every type.
export const MANUAL_FIELDS: Record<ItemType, ManualFields> = {
  book: { isbn: true, creator: 'Author', publisher: true, total: 'Pages' },
  game: { platforms: true, creator: 'Developer' },
  anime: { format: true, total: 'Episodes' },
  manga: { creator: 'Author', total: 'Chapters' },
  series: { total: 'Episodes' },
  movie: { creator: 'Director' },
};

export type ManualErrors = Partial<Record<keyof ManualItemInput, string>>;
export type ManualValidation = { ok: true; item: NewItemInput } | { ok: false; errors: ManualErrors };

export function validateManualInput(type: ItemType, input: ManualItemInput): ManualValidation {
  const fields = MANUAL_FIELDS[type];
  const errors: ManualErrors = {};
  const title = input.title.trim();
  const isbnText = fields.isbn ? input.isbn.trim() : '';
  const yearText = input.year.trim();
  const isbn = isbnText ? toIsbn13(isbnText) : null;
  const year = yearText ? Number(yearText) : null;
  const total = parseTotal(fields.total ? input.total : '');

  if (!title) errors.title = 'Title is required.';
  if (isbnText && !isbn) errors.isbn = 'Invalid ISBN.';
  if (year !== null && (!Number.isInteger(year) || year < 1000 || year > 2100)) errors.year = 'Invalid year.';
  if (!total.ok) errors.total = total.error;
  if (Object.keys(errors).length > 0 || !total.ok) return { ok: false, errors };

  const creator = fields.creator ? input.creator.trim() : '';
  // An up to date series has nothing left to watch either.
  const isSeen = input.status === 'completed' || (input.status === 'up_to_date' && type === 'series');
  const physical = cleanPhysical(type, input.physical);
  const platforms = fields.platforms ? input.platforms : [];
  return {
    ok: true,
    item: {
      type,
      barcode: isbn,
      title,
      creators: creator ? [creator] : [],
      publisher: (fields.publisher && input.publisher.trim()) || null,
      platforms,
      platform: (fields.platforms && input.platform.trim()) || null,
      physicalPlatforms: fields.platforms ? input.physicalPlatforms : [],
      physical,
      releaseYear: year,
      // Books keep their total as the page count, like the ones that come from the APIs.
      pageCount: type === 'book' ? total.value : null,
      progressTotal: type === 'book' ? null : total.value,
      progress: isSeen && hasProgressTotal(type) ? total.value : null,
      format: fields.format ? input.format : null,
      status: input.status,
      owned: physical.length > 0 || (ownedByDefault(type) && !isSubscription(platforms)),
      source: 'manual',
    },
  };
}
