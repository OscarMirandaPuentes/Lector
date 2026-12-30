// What can be done with the items chosen in the Collection. Pure functions, tested in selection.test.ts.

import { canShareGroup } from '@/lib/groups';
import type { Item } from '@/lib/types';

export function canGroup(chosen: Item[]): boolean {
  return chosen.length > 0 && chosen.every((item) => canShareGroup(chosen[0].type, item.type));
}

const TITLES_SHOWN = 3;

// The question before deleting several items. "visible" are the ids on the screen: what was chosen before changing the
// search or the filters is deleted too, so the user has to know.
export function describeDeletion(chosen: Item[], visible: ReadonlySet<string>): { title: string; message: string } {
  const titles = chosen.slice(0, TITLES_SHOWN).map((item) => `"${item.title}"`);
  const rest = chosen.length - titles.length;
  const last = rest > 0 ? `${rest} more` : titles.pop();
  const names = titles.length > 0 ? `${titles.join(', ')} and ${last}` : last;
  const groupIds = chosen.flatMap((item) => item.groupId ?? []);
  const hasGroups = new Set(groupIds).size < groupIds.length;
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
