// Filters and order of the Collection. Pure functions, tested in filters.test.ts.
// Inside one kind of filter, any of the choices is enough; an item has to pass all the kinds. An empty one hides nothing.

import {
  buildEntries,
  groupType,
  membersOf,
  splitVolumes,
  summarizeGroup,
  type CollectionEntry,
  type ListedItem,
} from '@/lib/groups';
import { PHYSICAL_FORMATS, PHYSICAL_LABEL } from '@/lib/physical';
import { brandOfPlatform, formatsOn, GAME_BRANDS, GAME_PLATFORMS, needsSystem, platformLabel, STEAM_FAMILY } from '@/lib/platforms';
import { canScore, scoreOfItem } from '@/lib/tracking';
import type { GamePlatform, Item, ItemStatus, ItemType, PhysicalFormat } from '@/lib/types';
import { yearOf } from '@/lib/years';

// 'none' is the Backlog.
export type StatusChoice = ItemStatus | 'none';
// 'none': it could have a score, and the user has not given it one.
export type ScoreChoice = '9-10' | '7-8' | '4-6' | '1-3' | 'none';
// 'other': only the text of "Other platform". 'none': the game says nothing about where it was bought.
// A brand finds the games of all its systems.
export type PlatformChoice = GamePlatform | 'family' | 'other' | 'none';
// 'none': it is not physical.
export type PhysicalChoice = PhysicalFormat | 'any' | 'none';
export type MissingChoice = 'cover' | 'finish' | 'system';

export type CollectionFilters = {
  types: ItemType[];
  statuses: StatusChoice[];
  scores: ScoreChoice[];
  platforms: PlatformChoice[];
  physical: PhysicalChoice[];
  // First year of each one: 1990, 2000...
  decades: number[];
  // Year in which it was finished.
  finished: number | null;
  missing: MissingChoice[];
};

export const NO_FILTERS: CollectionFilters = {
  types: [],
  statuses: [],
  scores: [],
  platforms: [],
  physical: [],
  decades: [],
  finished: null,
  missing: [],
};

const SCORE_RANGES: Record<Exclude<ScoreChoice, 'none'>, [number, number]> = {
  '9-10': [9, 10],
  '7-8': [7, 8],
  '4-6': [4, 6],
  '1-3': [1, 3],
};

export const SCORE_CHOICES: { value: ScoreChoice; label: string }[] = [
  { value: '9-10', label: '9 to 10' },
  { value: '7-8', label: '7 to 8' },
  { value: '4-6', label: '4 to 6' },
  { value: '1-3', label: '1 to 3' },
  { value: 'none', label: 'Not rated' },
];

const MISSING_CHOICES: { value: MissingChoice; label: string }[] = [
  { value: 'cover', label: 'No cover' },
  { value: 'finish', label: 'Completed without a date' },
  { value: 'system', label: 'Console without its model' },
];

// 'released' and 'oldest' go by the release year.
export type SortOrder = 'added' | 'changed' | 'title' | 'released' | 'oldest' | 'score';

export const SORT_CHOICES: { value: SortOrder; label: string }[] = [
  { value: 'added', label: 'Newest in the collection' },
  { value: 'changed', label: 'Last changed' },
  { value: 'title', label: 'Title, A to Z' },
  { value: 'released', label: 'Release year, newest first' },
  { value: 'oldest', label: 'Release year, oldest first' },
  { value: 'score', label: 'Best score' },
];

// Adds the choice, or takes it out if it was there.
export function toggleChoice<T>(choices: readonly T[], choice: T): T[] {
  return choices.includes(choice) ? choices.filter((current) => current !== choice) : [...choices, choice];
}

// Only games have platforms.
export function canFilterPlatforms(types: ItemType[]): boolean {
  return types.length === 0 || types.includes('game');
}

// Every brand, and only the systems that exist in the collection.
export function listPlatforms(items: Item[], { platforms }: CollectionFilters): { value: PlatformChoice; label: string }[] {
  const used = new Set<PlatformChoice>([...GAME_BRANDS, ...platforms, ...items.flatMap((item) => item.platforms)]);
  const known = GAME_PLATFORMS.filter((platform) => used.has(platform));
  return [
    ...known.map((platform): { value: PlatformChoice; label: string } => ({ value: platform, label: platformLabel(platform) })),
    { value: 'family', label: STEAM_FAMILY },
    { value: 'other', label: 'Other' },
    { value: 'none', label: 'Not set' },
  ];
}

export function listMissing(types: ItemType[]): { value: MissingChoice; label: string }[] {
  return MISSING_CHOICES.filter(({ value }) => value !== 'system' || canFilterPlatforms(types));
}

// Formats that these categories can have. A manga has the ones of its volumes.
function formatsOf(types: ItemType[]): PhysicalFormat[] {
  const chosen = types.length > 0 ? types : (Object.keys(PHYSICAL_FORMATS) as ItemType[]);
  return [...new Set(chosen.flatMap((type) => PHYSICAL_FORMATS[type === 'manga' ? 'book' : type]))];
}

// Formats to offer: only the ones that exist in the collection. Empty if nothing in it is physical.
export function listPhysical(items: Item[], { types, physical }: CollectionFilters): { value: PhysicalChoice; label: string }[] {
  const used = formatsOf(types).filter((format) => physical.includes(format) || items.some((item) => item.physical.includes(format)));
  if (used.length === 0 && physical.length === 0) return [];
  return [
    { value: 'any', label: 'Any format' },
    ...used.map((format) => ({ value: format, label: PHYSICAL_LABEL[format] })),
    { value: 'none', label: 'Not physical' },
  ];
}

// Another choice of categories. What no longer applies to them is dropped, so no hidden filter leaves the list empty.
export function withTypes(filters: CollectionFilters, types: ItemType[]): CollectionFilters {
  const formats: PhysicalChoice[] = ['any', 'none', ...formatsOf(types)];
  return {
    ...filters,
    types,
    platforms: canFilterPlatforms(types) ? filters.platforms : [],
    physical: filters.physical.filter((choice) => formats.includes(choice)),
    missing: filters.missing.filter((choice) => listMissing(types).some(({ value }) => value === choice)),
  };
}

// How many kinds of filters are in use.
export function countActive(filters: CollectionFilters): number {
  return Object.values(filters).filter((value) => (Array.isArray(value) ? value.length > 0 : value !== null)).length;
}

// Filters and order travel between the Collection and their page as the text of a route.
export function parseFilters(text: string | undefined): CollectionFilters {
  try {
    return { ...NO_FILTERS, ...(JSON.parse(text ?? '{}') as Partial<CollectionFilters>) };
  } catch {
    return NO_FILTERS;
  }
}

export function parseSort(text: string | null | undefined): SortOrder {
  return SORT_CHOICES.find(({ value }) => value === text)?.value ?? 'added';
}

const decadeOf = (year: number) => Math.floor(year / 10) * 10;

// Years to offer: only the ones that would find something, latest first.
function descending(years: (number | null)[]): number[] {
  return [...new Set(years.filter((year) => year !== null))].sort((a, b) => b - a);
}

export function listDecades(items: Item[]): number[] {
  return descending(items.map((item) => item.releaseYear && decadeOf(item.releaseYear)));
}

export function listFinishYears(items: Item[]): number[] {
  return descending(
    items.flatMap((item) => [item.finishedAt, ...item.seasonFinishes.map(({ finishedAt }) => finishedAt)].map(yearOf)),
  );
}

function platformsOf(item: Item): PlatformChoice[] {
  if (item.type !== 'game') return [];
  const known: PlatformChoice[] = [...item.platforms, ...item.platforms.map(brandOfPlatform)];
  if (item.platform) known.push(item.platform === STEAM_FAMILY ? 'family' : 'other');
  return known.length > 0 ? known : ['none'];
}

function hasScore(item: Item, choice: ScoreChoice): boolean {
  const score = scoreOfItem(item);
  if (choice === 'none') return canScore(item.status) && score === null;
  const [lowest, highest] = SCORE_RANGES[choice];
  return score !== null && score >= lowest && score <= highest;
}

function lacks(item: Item, choice: MissingChoice): boolean {
  if (choice === 'system') return needsSystem(item.platforms);
  return choice === 'cover' ? !item.coverUrl : item.status === 'completed' && item.finishedAt === null;
}

function hasFormat(formats: PhysicalFormat[], choice: PhysicalChoice): boolean {
  if (choice === 'any') return formats.length > 0;
  return choice === 'none' ? formats.length === 0 : formats.includes(choice);
}

// "formats" are the ones of the item or, for a manga, the ones of its volumes.
function passes(item: Item, formats: PhysicalFormat[], filters: CollectionFilters): boolean {
  const { types, statuses, scores, platforms, physical, decades, finished, missing } = filters;
  const any = <T>(choices: T[], matches: (choice: T) => boolean) => choices.length === 0 || choices.some(matches);
  return (
    any(types, (type) => item.type === type) &&
    any(statuses, (status) => (item.status ?? 'none') === status) &&
    any(scores, (choice) => hasScore(item, choice)) &&
    any(platforms, (choice) => platformsOf(item).includes(choice)) &&
    any(physical, (choice) => hasFormat(formats, choice)) &&
    any(decades, (decade) => item.releaseYear !== null && decadeOf(item.releaseYear) === decade) &&
    (finished === null || yearOf(item.finishedAt) === finished) &&
    any(missing, (choice) => lacks(item, choice))
  );
}

// True when the user asks for what is on the shelf. Then a manga leaves its place to its volumes.
export function showsCopies({ physical }: CollectionFilters): boolean {
  return physical.some((choice) => choice !== 'none');
}

// True when the Collection shows each copy, or each thing finished in a year, on its own: there are no groups.
export function splitsGroups(filters: CollectionFilters): boolean {
  return showsCopies(filters) || filters.finished !== null;
}

// The seasons of a series that were finished in this year, as if each one were a completed item.
function seasonsFinishedIn(item: Item, year: number): ListedItem[] {
  return item.seasonFinishes
    .filter(({ finishedAt }) => yearOf(finishedAt) === year)
    .map(({ season, finishedAt }) => ({
      ...item,
      season,
      status: 'completed',
      rating: item.seasonRatings.find((entry) => entry.season === season)?.rating ?? null,
      seasonRatings: [],
      progress: null,
      progressTotal: null,
      finishedAt,
    }));
}

// "matches" are the ones that the search found and "all" every active item: a volume appears when its manga passes
// the filters, even if the search only found the volume. The seasons of a series share its id.
export function filterItems(matches: Item[], all: Item[], filters: CollectionFilters): ListedItem[] {
  if (countActive(filters) === 0) return matches;
  const books = splitVolumes(all).volumes;
  const volumes = new Set(books.map((item) => item.id));
  const seriesFormats = new Map<string | null, PhysicalFormat[]>();
  for (const { groupId, physical } of books) seriesFormats.set(groupId, [...(seriesFormats.get(groupId) ?? []), ...physical]);
  const formatsIn = (item: Item): PhysicalFormat[] => {
    if (item.type === 'manga') return seriesFormats.get(item.groupId) ?? [];
    if (item.type !== 'game' || filters.platforms.length === 0) return item.physical;
    // PS5 and Disc finds what is on a disc for PS5, and not what is digital there and on a disc for another console.
    return formatsOn(item, (platform) => [platform, brandOfPlatform(platform)].some((choice) => filters.platforms.includes(choice)));
  };
  const isShown = (item: Item) => passes(item, formatsIn(item), filters);

  if (splitsGroups(filters)) {
    const { finished } = filters;
    const isShelf = showsCopies(filters);
    const found = new Set(matches.map((item) => item.id));
    // Searching for a manga also finds its volumes, which may have a translated name.
    const foundSeries = new Set(matches.flatMap((item) => (item.type === 'manga' && item.groupId ? item.groupId : [])));
    const mangas = all.filter((item) => item.type === 'manga');
    const isVolumeShown = (volume: Item) => {
      // On the shelf, a volume has the status, the score and, without its own, the date of its manga.
      if (isShelf) {
        const own = (manga: Item) => ({ coverUrl: volume.coverUrl, finishedAt: volume.finishedAt ?? manga.finishedAt });
        return (
          volume.physical.length > 0 &&
          mangas.some((manga) => manga.groupId === volume.groupId && passes({ ...manga, ...own(manga) }, volume.physical, filters))
        );
      }
      // Finished on its own, such as the last volume of a manga that goes on.
      return passes({ ...volume, type: 'manga' }, volume.physical, filters);
    };
    const shownVolumes = new Set(books.filter(isVolumeShown).map((item) => item.id));
    // The manga gives its place to its copies, or to the volumes that were finished in that year.
    const replaced = new Set(books.filter((item) => (isShelf ? item.physical.length > 0 : shownVolumes.has(item.id))).map((item) => item.groupId));
    return all.flatMap((item): ListedItem[] => {
      if (volumes.has(item.id)) {
        return shownVolumes.has(item.id) && (found.has(item.id) || foundSeries.has(item.groupId ?? '')) ? [item] : [];
      }
      if (!found.has(item.id) || (item.type === 'manga' && replaced.has(item.groupId))) return [];
      // The seasons finished in that year take the place of their series.
      const seasons = finished === null ? [] : seasonsFinishedIn(item, finished);
      if (seasons.length > 0) return seasons.filter((season) => passes(season, formatsIn(item), filters));
      return isShown(item) ? [item] : [];
    });
  }

  const series = new Set(all.filter((item) => item.type === 'manga' && item.groupId && isShown(item)).map((item) => item.groupId));
  return matches.filter((item) => (volumes.has(item.id) ? series.has(item.groupId) : isShown(item)));
}

// What the order looks at. A group goes by its own title and score, and by the latest of its dates, or by its first year
// when the oldest goes first.
function sortValue(entry: CollectionEntry, sort: Exclude<SortOrder, 'added' | 'title'>): string | number | null {
  const members = membersOf(entry);
  if (sort === 'changed') return members.map((item) => item.updatedAt).sort().at(-1) ?? null;
  if (sort === 'score') return entry.kind === 'group' ? summarizeGroup(entry.group).score : scoreOfItem(entry.item);
  // The year of a manga is its own, not the one of its volumes.
  const type = groupType(members);
  const years = descending(members.filter((item) => item.type === type).map((item) => item.releaseYear));
  return (sort === 'oldest' ? years.at(-1) : years[0]) ?? null;
}

// The entries come with the newest first, and that is also the order of the ones that are equal. What has no value goes last.
export function sortEntries(entries: CollectionEntry[], sort: SortOrder): CollectionEntry[] {
  if (sort === 'added') return entries;
  if (sort === 'title') {
    const titleOf = (entry: CollectionEntry) => (entry.kind === 'group' ? entry.group.title : entry.item.title);
    return [...entries].sort((a, b) => titleOf(a).localeCompare(titleOf(b), undefined, { numeric: true }));
  }
  return entries
    .map((entry) => ({ entry, value: sortValue(entry, sort) }))
    .sort((a, b) => {
      if (a.value === b.value) return 0;
      if (a.value === null) return 1;
      if (b.value === null) return -1;
      const isFirst = sort === 'oldest' ? a.value < b.value : a.value > b.value;
      return isFirst ? -1 : 1;
    })
    .map(({ entry }) => entry);
}

// The entries of the Collection, in their order. "items" are the ones that filterItems left.
export function listEntries(items: ListedItem[], all: Item[], filters: CollectionFilters, sort: SortOrder): CollectionEntry[] {
  if (!splitsGroups(filters)) return sortEntries(buildEntries(items), sort);
  // They are placed as if they were still in their groups, with the manga, so the volumes and the seasons stay together
  // and in order.
  const shown = new Set(items.map((item) => item.id));
  const groupIds = new Set(items.flatMap((item) => item.groupId ?? []));
  const mangas = all.filter((item) => item.type === 'manga' && item.groupId && groupIds.has(item.groupId) && !shown.has(item.id));
  return sortEntries(buildEntries([...items, ...mangas]), sort)
    .flatMap(membersOf)
    .filter((item) => shown.has(item.id))
    .map((item: ListedItem) => ({ kind: 'item', key: item.season === undefined ? item.id : `${item.id}:${item.season}`, item }));
}
