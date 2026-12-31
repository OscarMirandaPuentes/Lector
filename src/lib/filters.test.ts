import { makeItem } from '@/lib/__fixtures__/item';
import { buildEntries, membersOf, sequenceOf } from '@/lib/groups';
import type { Item } from '@/lib/types';

import {
  countActive,
  filterItems,
  listDecades,
  listEntries,
  listFinishYears,
  listMissing,
  listPhysical,
  listPlatforms,
  NO_FILTERS,
  parseFilters,
  parseSort,
  showsCopies,
  sortEntries,
  splitsGroups,
  toggleChoice,
  withTypes,
  type CollectionFilters,
  type SortOrder,
} from './filters';

const item = (title: string, overrides: Partial<Item> = {}) => makeItem({ id: title, title, ...overrides });
const titlesOf = (items: Item[], filters: Partial<CollectionFilters>, all = items) =>
  filterItems(items, all, { ...NO_FILTERS, ...filters }).map(({ title }) => title);

describe('filterItems', () => {
  it('hides nothing without filters', () => {
    const items = [item('Dune'), item('Alien', { type: 'movie' })];
    expect(filterItems(items, items, NO_FILTERS)).toBe(items);
  });

  it('accepts any choice of a filter, and asks for all the filters', () => {
    const items = [
      item('Alien', { type: 'movie', status: 'completed' }),
      item('Hades', { type: 'game', status: 'paused' }),
      item('Celeste', { type: 'game', status: 'dropped' }),
      item('Balatro', { type: 'game' }),
    ];
    expect(titlesOf(items, { types: ['movie', 'game'] })).toHaveLength(4);
    expect(titlesOf(items, { statuses: ['paused', 'completed'] })).toEqual(['Alien', 'Hades']);
    expect(titlesOf(items, { types: ['game'], statuses: ['paused', 'completed'] })).toEqual(['Hades']);
    expect(titlesOf(items, { statuses: ['none'] })).toEqual(['Balatro']);
  });

  it('filters by the score that the app shows', () => {
    const items = [
      item('Ten', { status: 'completed', rating: 100 }),
      item('Seven', { status: 'dropped', rating: 65 }),
      item('One', { status: 'completed', rating: 0 }),
      item('Hidden', { status: 'paused', rating: 90 }),
      item('Unrated', { status: 'completed' }),
      item('Backlog'),
    ];
    expect(titlesOf(items, { scores: ['9-10'] })).toEqual(['Ten']);
    expect(titlesOf(items, { scores: ['7-8', '1-3'] })).toEqual(['Seven', 'One']);
    expect(titlesOf(items, { scores: ['4-6'] })).toEqual([]);
    expect(titlesOf(items, { scores: ['none'] })).toEqual(['Unrated']);
  });

  it('filters by the format of the physical copy, and a manga has the ones of its volumes', () => {
    const items = [
      item('Alien', { type: 'movie', physical: ['dvd', 'bluray'] }),
      item('Dune', { physical: ['hardcover'] }),
      item('Hades', { type: 'game' }),
      item('Vagabond', { type: 'manga', groupId: 'g' }),
      item('Vagabond 1', { groupId: 'g', volume: 1, physical: ['paperback'] }),
      item('Vagabond 2', { groupId: 'g', volume: 2 }),
      item('Berserk', { type: 'manga' }),
    ];
    expect(titlesOf(items, { physical: ['bluray', 'hardcover'] })).toEqual(['Alien', 'Dune']);
    // Each volume that is on the shelf takes the place of its manga.
    expect(titlesOf(items, { physical: ['any'] })).toEqual(['Alien', 'Dune', 'Vagabond 1']);
    expect(titlesOf(items, { physical: ['none'] })).toEqual(['Hades', 'Berserk']);
    expect(titlesOf(items, { types: ['manga'], physical: ['paperback'] })).toEqual(['Vagabond 1']);
    expect(titlesOf(items, { types: ['book'], physical: ['any'] })).toEqual(['Dune']);
    // With both choices, a manga without copies is still there, and one with copies is only its volumes.
    expect(titlesOf(items, { types: ['manga'], physical: ['any', 'none'] })).toEqual(['Vagabond 1', 'Berserk']);
  });

  it('judges a copy of a volume by its manga, with its own cover and format', () => {
    const titan = item('Shingeki no Kyojin', { type: 'manga', groupId: 'g', status: 'completed', rating: 90, coverUrl: 'a' });
    const volumes = [
      item('Titanes 1', { groupId: 'g', volume: 1, physical: ['paperback'], coverUrl: 'b' }),
      item('Titanes 2', { groupId: 'g', volume: 2, physical: ['hardcover'] }),
    ];
    const items = [titan, ...volumes];
    expect(titlesOf(items, { statuses: ['completed'], scores: ['9-10'], physical: ['any'] })).toEqual(['Titanes 1', 'Titanes 2']);
    expect(titlesOf(items, { statuses: ['none'], physical: ['any'] })).toEqual([]);
    expect(titlesOf(items, { physical: ['hardcover'] })).toEqual(['Titanes 2']);
    expect(titlesOf(items, { physical: ['any'], missing: ['cover'] })).toEqual(['Titanes 2']);
    // The search found the manga by its name, or only one of the volumes.
    expect(titlesOf([titan], { physical: ['any'] }, items)).toEqual(['Titanes 1', 'Titanes 2']);
    expect(titlesOf([volumes[1]], { physical: ['any'] }, items)).toEqual(['Titanes 2']);
  });

  it('filters the games by platform', () => {
    const game = (title: string, overrides: Partial<Item>) => item(title, { type: 'game', ...overrides });
    const items = [
      game('Both', { platforms: ['steam', 'playstation'] }),
      game('Sekiro', { platform: 'Steam Family' }),
      game('Halo', { platforms: ['xbox'] }),
      game('Gris', { platform: 'GOG' }),
      game('Mixed', { platforms: ['nintendo'], platform: 'GOG' }),
      game('Unknown', {}),
      item('Dune'),
    ];
    expect(titlesOf(items, { platforms: ['playstation'] })).toEqual(['Both']);
    expect(titlesOf(items, { platforms: ['family'] })).toEqual(['Sekiro']);
    expect(titlesOf(items, { platforms: ['xbox'] })).toEqual(['Halo']);
    expect(titlesOf(items, { platforms: ['other'] })).toEqual(['Gris', 'Mixed']);
    expect(titlesOf(items, { platforms: ['none'] })).toEqual(['Unknown']);
  });

  it('looks for a physical copy only on the chosen platforms', () => {
    const items = [
      item('Resident Evil 4', { type: 'game', platforms: ['steam', 'ps5'], physicalPlatforms: ['ps5'], physical: ['disc'] }),
      item('Celeste', { type: 'game', platforms: ['ps5', 'switch'], physicalPlatforms: ['switch'], physical: ['cartridge'] }),
      item('Tetris', { type: 'game', platforms: ['ps5', 'xbox'], physical: ['disc'] }),
    ];
    expect(titlesOf(items, { physical: ['any'] })).toHaveLength(3);
    expect(titlesOf(items, { physical: ['any'], platforms: ['ps5'] })).toEqual(['Resident Evil 4', 'Tetris']);
    expect(titlesOf(items, { physical: ['none'], platforms: ['playstation'] })).toEqual(['Celeste']);
    expect(titlesOf(items, { physical: ['any'], platforms: ['steam'] })).toEqual([]);
    expect(titlesOf(items, { physical: ['cartridge'], platforms: ['nintendo', 'ps5'] })).toEqual(['Celeste']);
  });

  it('finds a brand by its systems, and the consoles without one', () => {
    const game = (title: string, platforms: Item['platforms']) => item(title, { type: 'game', platforms });
    const items = [game('Bloodborne', ['ps4']), game('Gravity Rush', ['playstation']), game('Hades', ['steam', 'switch'])];
    expect(titlesOf(items, { platforms: ['playstation'] })).toEqual(['Bloodborne', 'Gravity Rush']);
    expect(titlesOf(items, { platforms: ['ps4'] })).toEqual(['Bloodborne']);
    expect(titlesOf(items, { missing: ['system'] })).toEqual(['Gravity Rush']);
    // Only the systems that exist, after their brand. The chosen ones stay.
    expect(listPlatforms(items, { ...NO_FILTERS, platforms: ['ps5'] }).map(({ value }) => value)).toEqual([
      'steam', 'playstation', 'ps5', 'ps4', 'nintendo', 'switch', 'xbox', 'family', 'other', 'none',
    ]);
    expect(listMissing(['movie']).map(({ value }) => value)).toEqual(['cover', 'finish']);
    expect(withTypes({ ...NO_FILTERS, missing: ['cover', 'system'] }, ['movie']).missing).toEqual(['cover']);
  });

  it('filters what is up to date, with the average of its seasons as its score', () => {
    const series = (title: string, overrides: Partial<Item>) => item(title, { type: 'series', status: 'up_to_date', ...overrides });
    const items = [
      series('Dragon', { seasonRatings: [{ season: 1, rating: 90 }, { season: 2, rating: 70 }] }),
      series('Severance', {}),
      series('Dark', { status: 'completed' }),
    ];
    expect(titlesOf(items, { statuses: ['up_to_date'] })).toEqual(['Dragon', 'Severance']);
    expect(titlesOf(items, { scores: ['none'] })).toEqual(['Severance', 'Dark']);
  });

  it('filters by decade and by the year it was finished', () => {
    const items = [
      item('1999', { releaseYear: 1999, finishedAt: '2014' }),
      item('2000', { releaseYear: 2000, finishedAt: '2014-05-01' }),
      item('2009', { releaseYear: 2009, finishedAt: '2015-01-01' }),
      item('None'),
    ];
    expect(titlesOf(items, { decades: [2000] })).toEqual(['2000', '2009']);
    expect(titlesOf(items, { finished: 2014 })).toEqual(['1999', '2000']);
    expect(titlesOf(items, { finished: 2014, decades: [1990] })).toEqual(['1999']);
    expect(listDecades(items)).toEqual([2000, 1990]);
    expect(listFinishYears(items)).toEqual([2015, 2014]);
  });

  it('finds what has no cover or no finish date', () => {
    const items = [
      item('Complete', { coverUrl: 'a', status: 'completed', finishedAt: '2014' }),
      item('Undated', { coverUrl: 'a', status: 'completed' }),
      item('No cover', { status: 'planned' }),
      item('Reading', { coverUrl: 'a', status: 'in_progress' }),
    ];
    expect(titlesOf(items, { missing: ['cover'] })).toEqual(['No cover']);
    expect(titlesOf(items, { missing: ['finish'] })).toEqual(['Undated']);
    expect(titlesOf(items, { missing: ['cover', 'finish'] })).toEqual(['Undated', 'No cover']);
  });

  it('shows the volumes with their manga, whatever their own data is', () => {
    const manga = item('Dimension W', { type: 'manga', groupId: 'g', status: 'completed' });
    const volumes = [
      item('Dimension W 1', { groupId: 'g', volume: 1 }),
      item('Dimension W 2', { groupId: 'g', volume: 2, status: 'in_progress' }),
    ];
    const items = [manga, ...volumes, item('Dune', { groupId: 'saga', status: 'completed' }), item('Emma')];
    const series = ['Dimension W', 'Dimension W 1', 'Dimension W 2'];
    expect(titlesOf(items, { types: ['manga'] })).toEqual(series);
    expect(titlesOf(items, { types: ['book'] })).toEqual(['Dune', 'Emma']);
    expect(titlesOf(items, { statuses: ['completed'] })).toEqual([...series, 'Dune']);
    expect(titlesOf(items, { statuses: ['none'] })).toEqual(['Emma']);
    expect(titlesOf(items, { statuses: ['in_progress'] })).toEqual([]);
    // The search only found the volume, but its manga still decides.
    expect(titlesOf([volumes[1]], { statuses: ['completed'] }, items)).toEqual(['Dimension W 2']);
    expect(titlesOf([volumes[1]], { statuses: ['in_progress'] }, items)).toEqual([]);
  });

  it('shows only the members of other groups that match', () => {
    const items = [
      item('Season 1', { type: 'anime', groupId: 'g', status: 'completed' }),
      item('Season 2', { type: 'anime', groupId: 'g', status: 'dropped' }),
    ];
    expect(titlesOf(items, { statuses: ['dropped'] })).toEqual(['Season 2']);
  });
});

describe('choices', () => {
  it('adds and takes out a choice', () => {
    expect(toggleChoice(['a'], 'b')).toEqual(['a', 'b']);
    expect(toggleChoice(['a', 'b'], 'a')).toEqual(['b']);
  });

  it('drops the platforms when there are no games among the categories', () => {
    const filters = { ...NO_FILTERS, platforms: ['steam' as const] };
    expect(withTypes(filters, ['game', 'book'])).toMatchObject({ types: ['game', 'book'], platforms: ['steam'] });
    expect(withTypes(filters, [])).toMatchObject({ platforms: ['steam'] });
    expect(withTypes(filters, ['book'])).toMatchObject({ platforms: [] });
    const physical: CollectionFilters = { ...NO_FILTERS, physical: ['paperback', 'dvd', 'none'] };
    expect(withTypes(physical, ['manga']).physical).toEqual(['paperback', 'none']);
    expect(withTypes(physical, ['anime', 'game']).physical).toEqual(['dvd', 'none']);
    expect(withTypes(physical, []).physical).toEqual(['paperback', 'dvd', 'none']);
  });

  it('offers only the formats of the collection, for the chosen categories', () => {
    const items = [item('Dune', { physical: ['print'] }), item('Alien', { type: 'movie', physical: ['dvd', 'bluray'] }), item('Hades', { type: 'game' })];
    const offered = (filters: Partial<CollectionFilters>, from = items) => listPhysical(from, { ...NO_FILTERS, ...filters }).map(({ value }) => value);
    expect(offered({})).toEqual(['any', 'print', 'dvd', 'bluray', 'none']);
    expect(offered({ types: ['series'] })).toEqual(['any', 'dvd', 'bluray', 'none']);
    expect(offered({ types: ['game'] })).toEqual([]);
    // What is in use can always be taken out.
    expect(offered({ types: ['game'], physical: ['none'] })).toEqual(['any', 'none']);
    expect(offered({ physical: ['4k'] }, [])).toEqual(['any', '4k', 'none']);
  });

  it('counts each kind of filter once', () => {
    expect(countActive(NO_FILTERS)).toBe(0);
    expect(countActive({ ...NO_FILTERS, statuses: ['paused', 'dropped'], finished: 2014 })).toBe(2);
  });

  it('travels as text and accepts anything', () => {
    const filters: CollectionFilters = { ...NO_FILTERS, types: ['anime'], decades: [1990], finished: 2014 };
    expect(parseFilters(JSON.stringify(filters))).toEqual(filters);
    expect(parseFilters(undefined)).toEqual(NO_FILTERS);
    expect(parseFilters('{')).toEqual(NO_FILTERS);
    expect(parseSort('title')).toBe('title');
    expect(parseSort('other')).toBe('added');
    expect(parseSort(null)).toBe('added');
  });
});

describe('sortEntries', () => {
  const anime = (title: string, overrides: Partial<Item>) =>
    item(title, { type: 'anime', groupId: 'g', groupTitle: 'Mushishi', status: 'completed', ...overrides });
  const items = [
    item('Volume 10', { updatedAt: '2026-01-03T00:00:00.000Z' }),
    anime('Zoku Shou', { rating: 100, releaseYear: 2014, updatedAt: '2026-01-05T00:00:00.000Z' }),
    anime('First', { rating: 80, releaseYear: 2005, updatedAt: '2026-01-01T00:00:00.000Z' }),
    item('Volume 2', { status: 'completed', rating: 100, releaseYear: 1990, updatedAt: '2026-01-04T00:00:00.000Z' }),
  ];
  const order = (sort: SortOrder) =>
    sortEntries(buildEntries(items), sort).map((entry) => (entry.kind === 'group' ? entry.group.title : entry.item.title));

  it('keeps the newest first without another order', () => {
    expect(order('added')).toEqual(['Volume 10', 'Mushishi', 'Volume 2']);
  });

  it('goes by the title of the group and by the number of the titles', () => {
    expect(order('title')).toEqual(['Mushishi', 'Volume 2', 'Volume 10']);
  });

  it('goes by the average score and the latest dates of a group, and leaves what has no value at the end', () => {
    expect(order('score')).toEqual(['Volume 2', 'Mushishi', 'Volume 10']);
    expect(order('released')).toEqual(['Mushishi', 'Volume 2', 'Volume 10']);
    expect(order('changed')).toEqual(['Mushishi', 'Volume 2', 'Volume 10']);
  });

  it('uses the year of the manga and not the ones of its volumes', () => {
    const series = [
      item('Vagabond', { type: 'manga', groupId: 'v', releaseYear: 1998 }),
      item('Vagabond 1', { groupId: 'v', volume: 1, releaseYear: 2015 }),
      item('Dune', { releaseYear: 2005 }),
    ];
    expect(sortEntries(buildEntries(series), 'released').map((entry) => entry.key)).toEqual(['Dune', 'v']);
    expect(sortEntries(buildEntries(series), 'oldest').map((entry) => entry.key)).toEqual(['v', 'Dune']);
  });

  it('puts a group by its first year when the oldest goes first, and what has no year is still last', () => {
    // Mushishi started in 2005, after Volume 2.
    expect(order('oldest')).toEqual(['Volume 2', 'Mushishi', 'Volume 10']);
    const saga = [item('Rocky II', { groupId: 'r', releaseYear: 1979 }), item('Creed', { groupId: 'r', releaseYear: 2015 }), item('Alien', { releaseYear: 1980 })];
    expect(sortEntries(buildEntries(saga), 'oldest').map((entry) => entry.key)).toEqual(['r', 'Alien']);
    expect(sortEntries(buildEntries(saga), 'released').map((entry) => entry.key)).toEqual(['r', 'Alien']);
  });
});

describe('copies on the shelf', () => {
  const print = { physical: ['paperback' as const] };
  // Newest first, as the database gives them.
  const items = [
    item('Dimension W 10', { groupId: 'g', volume: 10, ...print }),
    item('Dune', { releaseYear: 1965, ...print }),
    item('Dimension W 2', { groupId: 'g', volume: 2, ...print }),
    item('Dimension W', { type: 'manga', groupId: 'g', status: 'completed', rating: 80, releaseYear: 2011 }),
    item('Rocky II', { type: 'movie', groupId: 'r', groupTitle: 'Rocky', releaseYear: 1979, physical: ['dvd'] }),
    item('Rocky', { type: 'movie', groupId: 'r', groupTitle: 'Rocky', releaseYear: 1976, physical: ['dvd'] }),
    item('Hades', { type: 'game' }),
  ];
  const entriesOf = (filters: Partial<CollectionFilters>, sort: SortOrder) => {
    const all = { ...NO_FILTERS, ...filters };
    return listEntries(filterItems(items, items, all), items, all, sort);
  };

  it('are only shown when a format is chosen', () => {
    expect(showsCopies(NO_FILTERS)).toBe(false);
    expect(showsCopies({ ...NO_FILTERS, physical: ['none'] })).toBe(false);
    expect(showsCopies({ ...NO_FILTERS, physical: ['none', 'dvd'] })).toBe(true);
    expect(entriesOf({}, 'added').map(({ kind }) => kind)).toEqual(['group', 'item', 'group', 'item']);
  });

  it('are entries of their own, together and in the order of their group', () => {
    const titles = (sort: SortOrder) =>
      entriesOf({ physical: ['any'] }, sort).map((entry) => (entry.kind === 'item' ? entry.item.title : entry.kind));
    const [manga, saga] = [['Dimension W 2', 'Dimension W 10'], ['Rocky', 'Rocky II']];
    expect(titles('added')).toEqual([...manga, 'Dune', ...saga]);
    expect(titles('title')).toEqual([...manga, 'Dune', ...saga]);
    // The volumes have no year and no score: the ones of the manga place them.
    expect(titles('released')).toEqual([...manga, ...saga, 'Dune']);
    expect(titles('oldest')).toEqual(['Dune', ...saga, ...manga]);
    expect(titles('score')).toEqual([...manga, 'Dune', ...saga]);
  });
});

describe('finished in a year', () => {
  const anime = { type: 'anime' as const, groupId: 'a', groupTitle: 'Frieren', status: 'completed' as const };
  const items = [
    item('House of the Dragon', {
      type: 'series',
      status: 'in_progress',
      progress: 26,
      progressTotal: 34,
      finishedAt: null,
      seasonRatings: [{ season: 1, rating: 94 }, { season: 3, rating: 70 }],
      seasonFinishes: [{ season: 1, finishedAt: '2022-10-23' }, { season: 2, finishedAt: '2026' }, { season: 3, finishedAt: '2026-08-02' }],
    }),
    item('Dark', { type: 'series', status: 'completed', finishedAt: '2026-01-10', seasonFinishes: [{ season: 1, finishedAt: '2025' }] }),
    item('Frieren 2', { ...anime, finishedAt: '2026-03-27' }),
    item('Frieren', { ...anime, finishedAt: '2024' }),
    item('Berserk 1', { groupId: 'm', volume: 1, finishedAt: '2026' }),
    item('Berserk 2', { groupId: 'm', volume: 2 }),
    item('Berserk', { type: 'manga', groupId: 'm', status: 'in_progress' }),
    item('Monster 1', { groupId: 'n', volume: 1 }),
    item('Monster', { type: 'manga', groupId: 'n', status: 'completed', finishedAt: '2026' }),
  ];
  const shown = (filters: Partial<CollectionFilters>, sort: SortOrder = 'added') => {
    const all = { ...NO_FILTERS, ...filters };
    return listEntries(filterItems(items, items, all), items, all, sort);
  };

  it('shows each season on its own, with its own status and score', () => {
    expect(shown({ finished: 2026 }).map(({ key }) => key)).toEqual([
      'House of the Dragon:2', 'House of the Dragon:3', 'Dark', 'Frieren 2', 'Berserk 1', 'Monster',
    ]);
    const [second, third] = shown({ finished: 2026 }).flatMap(membersOf);
    expect(second).toMatchObject({ season: 2, status: 'completed', rating: null, finishedAt: '2026' });
    expect(third).toMatchObject({ season: 3, rating: 70, finishedAt: '2026-08-02' });
    expect(shown({ finished: 2024 }).map(({ key }) => key)).toEqual(['Frieren']);
    expect(shown({ finished: 2025 }).map(({ key }) => key)).toEqual(['Dark:1']);
  });

  it('combines with the other filters, which look at the season', () => {
    expect(shown({ finished: 2026, scores: ['none'], types: ['series'] }).map(({ key }) => key)).toEqual(['House of the Dragon:2', 'Dark']);
    expect(shown({ finished: 2026, statuses: ['in_progress'] })).toEqual([]);
    expect(shown({ finished: 2026, types: ['manga'] }).map(({ key }) => key)).toEqual(['Berserk 1', 'Monster']);
  });

  it('goes through each series only once when the user swipes', () => {
    expect(sequenceOf(shown({ finished: 2026, types: ['series'] }))).toEqual(['House of the Dragon', 'Dark']);
  });

  it('offers the years of the seasons too, and only splits when a year is chosen', () => {
    expect(listFinishYears(items)).toEqual([2026, 2025, 2024, 2022]);
    expect(splitsGroups(NO_FILTERS)).toBe(false);
    expect(splitsGroups({ ...NO_FILTERS, finished: 2026 })).toBe(true);
    expect(shown({}).map(({ kind }) => kind)).toEqual(['item', 'item', 'group', 'group', 'group']);
  });
});
