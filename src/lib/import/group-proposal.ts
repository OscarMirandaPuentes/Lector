// Groups that the app finds by itself, for the user to review before they are saved.

import { separatePatch, toGroup, type ItemGroup } from '@/lib/groups';
import type { Item } from '@/lib/types';

import type { ImportPlan, ImportUpdate } from './plan';

export type GroupProposal = {
  // Groups that would change, with the items they already have.
  groups: ItemGroup[];
  updates: ImportUpdate[];
};

// "items" are all the active items that could be in those groups.
export function toProposal(items: Item[], updates: ImportUpdate[]): GroupProposal {
  const patches = new Map(updates.map(({ item, patch }) => [item.id, patch]));
  const after = items.map((item) => ({ ...item, ...patches.get(item.id) }));
  const groups = [...new Set(updates.flatMap(({ patch }) => patch.groupId ?? []))].flatMap((groupId) => {
    const members = after.filter((item) => item.groupId === groupId);
    return members.length > 1 ? [toGroup(groupId, members)] : [];
  });
  return { groups: groups.sort((a, b) => a.title.localeCompare(b.title)), updates };
}

// The items that would join a group that the user rejected are marked as separated, so they are not proposed again.
// The ones that were already in it stay as they are.
export function planGroups({ updates }: GroupProposal, rejected: ReadonlySet<string>): ImportPlan {
  return {
    add: [],
    update: updates.flatMap(({ item, patch }) => {
      if (!patch.groupId || !rejected.has(patch.groupId)) return [{ item, patch }];
      return item.groupId === null ? [{ item, patch: separatePatch(item) }] : [];
    }),
    unchanged: 0,
    deleted: 0,
  };
}
