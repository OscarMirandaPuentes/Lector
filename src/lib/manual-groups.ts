// Groups that the user makes by hand, such as the films of a saga. Pure functions, tested in manual-groups.test.ts.

import { isSeparated, leavePatch, sortMembers } from '@/lib/groups';
import type { ImportPlan } from '@/lib/import/plan';
import { numberVolumes } from '@/lib/series';
import { isPartWord, sharedLength, titleWords, type TitleWord } from '@/lib/text';
import type { Item } from '@/lib/types';

const ARTICLES = new Set(['the', 'a', 'an', 'el', 'la', 'los', 'las', 'le', 'les']);
// Too common to say that two titles are related.
const COMMON_WORDS = new Set([...ARTICLES, 'of', 'and', 'in', 'to', 'no', 'de', 'del', 'y', 's', 'wa', 'ga']);
const NUMBER = /^(\d+(st|nd|rd|th)?|[ivx]+)$/;

function isPart(word: string): boolean {
  return isPartWord(word) || NUMBER.test(word);
}

function withoutArticle(words: string[]): string[] {
  return words.length > 1 && ARTICLES.has(words[0]) ? words.slice(1) : words;
}

// "Dark Souls III" is "dark souls". A title made only of numbers, such as "1917", stays whole.
function nameWords(words: string[]): string[] {
  let end = words.length;
  while (end > 0 && isPart(words[end - 1])) end--;
  return end > 0 ? words.slice(0, end) : words;
}

// True if both titles start with the same name: the whole name of one of them, or at least two words that
// are not too common ("Harry Potter and the..."). It is only a suggestion; the user decides.
export function areSimilarTitles(a: string, b: string): boolean {
  const [first, second] = [a, b].map((title) => withoutArticle(titleWords(title).map(({ key }) => key)));
  const shared = first.slice(0, sharedLength(first, second));
  if (shared.length === 0) return false;
  if (shared.length >= Math.min(nameWords(first).length, nameWords(second).length)) return true;
  return shared.filter((word) => !COMMON_WORDS.has(word) && !isPart(word)).length >= 2;
}

// The text that all the titles share at the start, or the first title if they share nothing.
export function suggestGroupName(titles: string[]): string {
  if (titles.length === 0) return '';
  const all = titles.map((title) => titleWords(title));
  const [first] = all;
  const keys = (words: TitleWord[]) => words.map(({ key }) => key);
  let length = Math.min(...all.map((words) => sharedLength(keys(first), keys(words))));
  // "Star Wars: Episode" is not a name. Numbers stay, because all the titles have them ("Ranma 1/2").
  while (length > 0 && length < first.length && (isPartWord(first[length - 1].key) || COMMON_WORDS.has(first[length - 1].key))) {
    length--;
  }
  if (length === 0) return titles[0];
  const { end } = first[length - 1];
  const closing = titles[0].slice(end).match(/^[)\]!?]+/);
  return titles[0].slice(0, end + (closing?.[0].length ?? 0));
}

export type GroupDraft = {
  // What the user chose, with the rest of their groups: checked from the start.
  members: Item[];
  // Other items with a similar title: offered, but not checked.
  similar: Item[];
};

// "items" are the active items that can share a group (canShareGroup in lib/groups.ts).
export function draftGroup(items: Item[], chosenIds: ReadonlySet<string>): GroupDraft {
  const chosen = items.filter((item) => chosenIds.has(item.id));
  const groupIds = new Set(chosen.filter((item) => !isSeparated(item)).flatMap((item) => item.groupId ?? []));
  const isMember = (item: Item) => chosenIds.has(item.id) || (item.groupId !== null && groupIds.has(item.groupId));
  const members = items.filter(isMember);
  const similar = items.filter(
    (item) => !isMember(item) && members.some((member) => areSimilarTitles(member.title, item.title)),
  );
  return { members: sortMembers(members), similar: sortMembers(similar) };
}

// An AniList group is kept before any other, so its new seasons still find it. Otherwise, the largest one wins.
function chooseGroupId(members: Item[]): string | null {
  const sizes = new Map<string, number>();
  for (const item of members) {
    if (item.groupId && !isSeparated(item)) sizes.set(item.groupId, (sizes.get(item.groupId) ?? 0) + 1);
  }
  const isAnilist = (id: string) => Number(id.startsWith('anilist:'));
  const ids = [...sizes].sort(([a, sizeA], [b, sizeB]) => isAnilist(b) - isAnilist(a) || sizeB - sizeA);
  return ids[0]?.[0] ?? null;
}

// Changes to leave exactly the checked items in the group. With fewer than two, the group disappears.
export function planManualGroup(
  { members, similar }: GroupDraft,
  checked: ReadonlySet<string>,
  title: string,
  newGroupId: string,
): { groupId: string | null; plan: ImportPlan } {
  const inside = [...members, ...similar].filter((item) => checked.has(item.id));
  const update: ImportPlan['update'] = [];
  // Only the groups that were loaded whole can be reused: a similar item may come from another group.
  const groupId = inside.length < 2 ? null : (chooseGroupId(members.filter((item) => checked.has(item.id))) ?? newGroupId);
  if (groupId !== null) {
    const kept = members.find((item) => item.groupId === groupId && item.groupCoverUrl);
    const numbers = numberVolumes(inside);
    for (const item of inside) {
      const volume = numbers.has(item.id) ? { volume: numbers.get(item.id) } : {};
      if (item.groupId !== groupId) {
        // Its place in the group it leaves means nothing here: it goes after the ones that the user arranged.
        const groupCoverUrl = kept?.groupCoverUrl ?? null;
        update.push({ item, patch: { groupId, groupTitle: title, groupOrder: null, groupCoverUrl, ...volume } });
      } else if (item.groupTitle !== title || numbers.has(item.id)) {
        update.push({ item, patch: { groupTitle: title, ...volume } });
      }
    }
  }
  for (const item of members) {
    const leaves = groupId === null ? item.groupId !== null && !isSeparated(item) : !checked.has(item.id) && item.groupId === groupId;
    if (leaves) update.push({ item, patch: leavePatch(item) });
  }
  return { groupId, plan: { add: [], update, unchanged: 0, deleted: 0 } };
}
