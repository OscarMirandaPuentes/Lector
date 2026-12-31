// What can be done with the items chosen in the Collection. Pure functions, tested in selection.test.ts.

import { canShareGroup } from '@/lib/groups';
import { sharedFormats } from '@/lib/physical';
import type { Item } from '@/lib/types';

export function canGroup(chosen: Item[]): boolean {
  return chosen.length > 0 && chosen.every((item) => canShareGroup(chosen[0].type, item.type));
}

// Why some of the actions are not available. Null if all of them are.
export function describeLimits(chosen: Item[]): string | null {
  if (chosen.length === 0) return 'Tap the items to choose them.';
  const isMarkable = sharedFormats(chosen).length > 0;
  if (!canGroup(chosen)) {
    return isMarkable
      ? 'Only items of the same category can be grouped.'
      : 'These categories cannot be grouped, and have no physical format in common.';
  }
  return isMarkable ? null : 'The physical copies of a manga are its volumes.';
}

const TITLES_SHOWN = 3;

// The question before deleting several items. "visible" are the ids on the screen: what was chosen before changing the
// search or the filters is deleted too, so the user has to know. "isSplit": the screen has no groups (showsCopies), so
// each item was chosen on its own.
export function describeDeletion(
  chosen: Item[],
  visible: ReadonlySet<string>,
  isSplit = false,
): { title: string; message: string } {
  const titles = chosen.slice(0, TITLES_SHOWN).map((item) => `"${item.title}"`);
  const rest = chosen.length - titles.length;
  const last = rest > 0 ? `${rest} more` : titles.pop();
  const names = titles.length > 0 ? `${titles.join(', ')} and ${last}` : last;
  const groupIds = chosen.flatMap((item) => item.groupId ?? []);
  const hasGroups = !isSplit && new Set(groupIds).size < groupIds.length;
  const hidden = chosen.filter((item) => !visible.has(item.id)).length;
  return {
    title: chosen.length === 1 ? 'Delete item' : `Delete ${chosen.length} items`,
    message: [
      `${names} will be removed from your collection.`,
      hasGroups && 'This includes the items inside the chosen groups.',
      hidden > 0 && `${hidden} of them ${hidden === 1 ? 'is' : 'are'} hidden by the search or the filters.`,
    ]
      .filter(Boolean)
      .join(' '),
  };
}
