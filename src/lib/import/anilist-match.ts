// Matches anime added without a source (such as the ones imported from Obsidian) with AniList.
// Nothing is saved until the screen calls applyImport with the plan.

import { catalogFailureOf, type CatalogFailure } from '@/lib/catalog';
import { searchAnimeGroup, type AnimeCandidate } from '@/lib/lookup/anilist';
import { titleKey } from '@/lib/text';
import type { Item, ItemPatch, NewItemInput } from '@/lib/types';

import type { ImportPlan } from './plan';

export type AnimeMatch = {
  item: Item;
  candidates: NewItemInput[];
  // Null if there is no clear match: the user chooses.
  choice: NewItemInput | null;
};

// Titles that came from file names lost their symbols: "Lucky☆Star" became "LuckyStar" and "Fate/Zero", "Fate-Zero".
function splitWords(title: string): string {
  return title
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[-:.!']+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Searches for a title, from the most exact to the widest. The next one is only used if the previous found nothing.
export function searchTextsFor(title: string): string[] {
  const words = splitWords(title);
  return [...new Set([title, words, words.split(' ').slice(0, 3).join(' ')])];
}

// A match is clear if exactly one candidate has the same title. The format and the number of episodes
// only decide between several: notes often have them wrong, or count several seasons together.
export function chooseMatch(item: Item, candidates: AnimeCandidate[]): NewItemInput | null {
  const wanted = titleKey(item.title);
  let same = candidates.filter((candidate) => candidate.titles.some((title) => titleKey(title) === wanted));
  const tests = [
    ({ entry }: AnimeCandidate) => entry.format === item.format,
    ({ entry }: AnimeCandidate) => entry.progressTotal === item.progressTotal,
  ];
  for (const test of tests) {
    if (same.length > 1 && same.some(test)) same = same.filter(test);
  }
  return same.length === 1 ? same[0].entry : null;
}

function toMatch(item: Item, candidates: AnimeCandidate[]): AnimeMatch {
  const entries = candidates.map((candidate) => candidate.entry);
  return {
    item,
    // Same format first, keeping AniList's order.
    candidates: [
      ...entries.filter((entry) => entry.format === item.format),
      ...entries.filter((entry) => entry.format !== item.format),
    ],
    choice: chooseMatch(item, candidates),
  };
}

// AniList allows 30 searches per minute and counts each one inside a grouped request.
const GROUP_SIZE = 5;
const GROUP_PAUSE_MS = 10500;

type MatchOptions = {
  onProgress: (done: number) => void;
  isCancelled: () => boolean;
  search?: (texts: string[]) => Promise<AnimeCandidate[][]>;
  wait?: (ms: number) => Promise<void>;
};
export type MatchResult = { matches: AnimeMatch[]; failure: CatalogFailure | null };

// Stops at the first failure and returns what it found until then.
export async function findAnimeMatches(items: Item[], options: MatchOptions): Promise<MatchResult> {
  const { onProgress, isCancelled, search = searchAnimeGroup } = options;
  const wait = options.wait ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const matches: AnimeMatch[] = [];
  let pending = items.map((item) => ({ item, texts: searchTextsFor(item.title) }));
  let isFirst = true;

  while (pending.length > 0) {
    const group = pending.slice(0, GROUP_SIZE);
    pending = pending.slice(GROUP_SIZE);
    if (!isFirst) await wait(GROUP_PAUSE_MS);
    isFirst = false;
    if (isCancelled()) break;

    let results: AnimeCandidate[][];
    try {
      results = await search(group.map(({ texts }) => texts[0]));
    } catch (error) {
      return { matches, failure: catalogFailureOf(error) };
    }
    group.forEach(({ item, texts }, index) => {
      const candidates = results[index] ?? [];
      if (candidates.length === 0 && texts.length > 1) pending.push({ item, texts: texts.slice(1) });
      else matches.push(toMatch(item, candidates));
    });
    onProgress(matches.length);
  }
  return { matches, failure: null };
}

// Links the item with AniList and fills in only what is empty. The title changes only in its punctuation.
export function matchPatch(item: Item, entry: NewItemInput): ItemPatch {
  const patch: ItemPatch = { source: entry.source, sourceId: entry.sourceId ?? null };
  if (titleKey(item.title) === titleKey(entry.title)) patch.title = entry.title;
  if (!item.subtitle && entry.subtitle && titleKey(entry.subtitle) !== titleKey(item.title)) {
    patch.subtitle = entry.subtitle;
  }
  if (item.creators.length === 0 && entry.creators?.length) patch.creators = entry.creators;
  if (item.releaseYear === null && entry.releaseYear) patch.releaseYear = entry.releaseYear;
  if (!item.description && entry.description) patch.description = entry.description;
  if (!item.coverUrl && entry.coverUrl) patch.coverUrl = entry.coverUrl;
  if (item.format === null && entry.format) patch.format = entry.format;
  if (item.progressTotal === null && entry.progressTotal) patch.progressTotal = entry.progressTotal;
  return patch;
}

// Two active items cannot have the same source id, so a repeated choice is left out and counted in "repeated".
// "items" are the active anime of the library.
export function planMatches(items: Item[], matches: AnimeMatch[]): { plan: ImportPlan; repeated: number } {
  const used = new Set(items.filter((item) => item.source === 'anilist').map((item) => item.sourceId));
  const plan: ImportPlan = { add: [], update: [], unchanged: 0, deleted: 0 };
  let repeated = 0;
  for (const { item, choice } of matches) {
    if (!choice?.sourceId) continue;
    if (used.has(choice.sourceId)) {
      repeated++;
      continue;
    }
    used.add(choice.sourceId);
    plan.update.push({ item, patch: matchPatch(item, choice) });
  }
  return { plan, repeated };
}
