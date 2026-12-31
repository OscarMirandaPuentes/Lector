import { makeItem } from '@/lib/__fixtures__/item';

import { buildExport, ExportFormatError, parseExport } from './format';

const item = makeItem({
  id: '6f1c1f4e-2d7a-4d43-9f43-8f3c2b1a0e11',
  type: 'book',
  barcode: '9780307474728',
  title: 'Cien años de soledad',
  subtitle: null,
  creators: ['Gabriel García Márquez'],
  publisher: 'Vintage Español',
  platform: null,
  releaseYear: 2009,
  pageCount: 494,
  language: 'es',
  description: null,
  coverUrl: 'https://covers.openlibrary.org/b/isbn/9780307474728-L.jpg?default=false',
  source: 'open_library',
  sourceId: 'OL23961914M',
  condition: 'used',
  notes: 'Gift',
  createdAt: '2026-12-09T15:00:00.000Z',
  updatedAt: '2026-12-09T15:00:00.000Z',
  status: 'completed',
  progress: 494,
  rating: 94,
  startedAt: '2026-11-01',
  finishedAt: '2026-12-01',
  owned: false,
  groupId: 'anilist:1',
  groupTitle: 'Group',
  groupOrder: 2,
  groupCoverUrl: 'https://example.com/group.jpg',
  volume: 3,
  physical: ['hardcover'],
  volumesTotal: 16,
  steamAppId: '620',
  achievements: 12,
  achievementsTotal: 50,
});
const game = makeItem({ type: 'game', title: 'Monster Hunter: World', source: 'igdb', sourceId: '36926' });

describe('buildExport / parseExport', () => {
  it('round trip without data loss', () => {
    const file = buildExport([item], new Date('2026-12-09T16:00:00.000Z'));
    expect(file).toMatchObject({ app: 'lector', schemaVersion: 11, exportedAt: '2026-12-09T16:00:00.000Z' });
    expect(parseExport(JSON.stringify(file))).toEqual([item]);
  });

  it('rejects files that are not JSON or not from Lector', () => {
    expect(() => parseExport('not json')).toThrow(ExportFormatError);
    expect(() => parseExport(JSON.stringify({ items: [] }))).toThrow('not a Lector export');
  });

  it('rejects unknown file versions', () => {
    const file = { ...buildExport([item]), schemaVersion: 99 };
    expect(() => parseExport(JSON.stringify(file))).toThrow('Unsupported file version');
  });

  it('rejects items without required fields', () => {
    const file = buildExport([{ ...item, title: '' }]);
    expect(() => parseExport(JSON.stringify(file))).toThrow('incomplete or damaged items');
  });

  it('keeps the platforms of a game and drops the unknown ones', () => {
    const owned = { ...game, platforms: ['steam', 'playstation'], platform: 'PC' };
    const file = { ...buildExport([]), items: [{ ...owned, platforms: ['playstation', 'other', 'steam'] }] };
    expect(parseExport(JSON.stringify(file))).toEqual([owned]);
  });

  it('accepts version 4 files, which have the platform as a text', () => {
    const { platforms, physicalPlatforms, ...v4Game } = { ...game, platform: 'PS4', steamAppId: '582010' };
    const file = { ...buildExport([]), schemaVersion: 4, items: [v4Game] };
    expect(parseExport(JSON.stringify(file))).toEqual([{ ...v4Game, platform: null, platforms: ['steam', 'playstation'], physicalPlatforms: [] }]);
  });

  it('accepts version 1 files and fills in the new fields', () => {
    const { status, format, progress, progressTotal, rating, seasonRatings, seasonFinishes, startedAt, finishedAt, owned, groupId, groupTitle, groupOrder, groupCoverUrl, volume, volumesTotal, physicalPlatforms, physical, steamAppId, achievements, achievementsTotal, ...v1Item } = item;
    const file = { ...buildExport([]), schemaVersion: 1, items: [v1Item] };
    expect(parseExport(JSON.stringify(file))).toEqual([
      makeItem({ ...v1Item, status: null, progress: null, rating: null, startedAt: null, finishedAt: null, owned: true, physical: ['print'] }),
    ]);
  });

  it('accepts version 3 files, which have no achievements', () => {
    const { steamAppId, achievements, achievementsTotal, ...v3Item } = item;
    const file = { ...buildExport([]), schemaVersion: 3, items: [v3Item] };
    expect(parseExport(JSON.stringify(file))).toEqual([
      { ...item, steamAppId: null, achievements: null, achievementsTotal: null },
    ]);
  });

  it('accepts version 6 files, which have no volumes', () => {
    const { volume, volumesTotal, ...v6Item } = item;
    const file = { ...buildExport([]), schemaVersion: 6, items: [v6Item] };
    expect(parseExport(JSON.stringify(file))).toEqual([{ ...item, volume: null, volumesTotal: null }]);
  });

  it('accepts version 7 files, where only the books with an ISBN become physical', () => {
    const { physical, ...v7Item } = { ...item, owned: true };
    const { physical: none, ...v7Game } = game;
    const items = [v7Item, { ...v7Item, barcode: null }, { ...v7Item, owned: false }, v7Game];
    const file = { ...buildExport([]), schemaVersion: 7, items };
    expect(parseExport(JSON.stringify(file)).map((parsed) => parsed.physical)).toEqual([['print'], [], [], []]);
  });

  it('accepts version 8 files, where Xbox was a text and the seasons had no ratings', () => {
    const { seasonRatings, ...v8Game } = { ...game, platform: 'Xbox 360', platforms: ['steam'] };
    const file = { ...buildExport([]), schemaVersion: 8, items: [v8Game] };
    expect(parseExport(JSON.stringify(file))).toEqual([{ ...game, platform: null, platforms: ['steam', 'xbox'] }]);
    // Since version 9 it is only a text if the user typed it.
    expect(parseExport(JSON.stringify({ ...file, schemaVersion: 9 }))).toMatchObject([{ platform: 'Xbox 360', platforms: ['steam'] }]);
  });

  it('keeps an up to date series with the ratings of its seasons', () => {
    const series = makeItem({ type: 'series', status: 'up_to_date', seasonRatings: [{ season: 1, rating: 90 }, { season: 3, rating: 70 }] });
    expect(parseExport(JSON.stringify(buildExport([series])))).toEqual([series]);
  });

  it('keeps a skipped game, and accepts version 9 files', () => {
    const skipped = { ...game, status: 'skipped' as const };
    expect(parseExport(JSON.stringify(buildExport([skipped])))).toEqual([skipped]);
    expect(parseExport(JSON.stringify({ ...buildExport([game]), schemaVersion: 9 }))).toEqual([game]);
  });

  it('accepts version 10 files, where a game did not say on which platform it is physical', () => {
    const { physicalPlatforms, seasonFinishes, ...v10Game } = { ...game, platforms: ['steam', 'playstation'], physical: ['disc'] };
    const file = { ...buildExport([]), schemaVersion: 10, items: [v10Game, { ...v10Game, platforms: ['playstation', 'xbox'] }] };
    expect(parseExport(JSON.stringify(file)).map((parsed) => parsed.physicalPlatforms)).toEqual([['playstation'], []]);
  });

  it('keeps the systems of a game and when each season was finished', () => {
    const resident = { ...game, platforms: ['steam' as const, 'ps5' as const], physicalPlatforms: ['ps5' as const], physical: ['disc' as const] };
    const series = makeItem({ type: 'series', seasonFinishes: [{ season: 1, finishedAt: '2024' }, { season: 3, finishedAt: '2026-08-02' }] });
    expect(parseExport(JSON.stringify(buildExport([resident, series])))).toEqual([resident, series]);
    // Only what the game has can be physical, and a season has a real date.
    const broken = [
      { ...resident, physicalPlatforms: ['ps4', 'ps5', 'other'] },
      { ...series, seasonFinishes: [{ season: 0, finishedAt: '2024' }, { season: 2, finishedAt: 'soon' }, null] },
    ];
    expect(parseExport(JSON.stringify({ ...buildExport([]), items: broken }))).toMatchObject([
      { physicalPlatforms: ['ps5'] },
      { seasonFinishes: [] },
    ]);
  });

  it('drops the formats that the type cannot have', () => {
    const file = { ...buildExport([]), items: [{ ...game, physical: ['cartridge', 'dvd', 'other', 'disc'] }] };
    expect(parseExport(JSON.stringify(file))).toMatchObject([{ physical: ['disc', 'cartridge'] }]);
  });

  it('keeps a finish date that is only a year, and nothing else can be one', () => {
    const file = buildExport([{ ...item, startedAt: '2014', finishedAt: '2014' }]);
    expect(parseExport(JSON.stringify(file))).toMatchObject([{ startedAt: null, finishedAt: '2014' }]);
  });

  it('accepts version 5 files, where a group has no order and no cover', () => {
    const { groupOrder, groupCoverUrl, ...v5Item } = item;
    const file = { ...buildExport([]), schemaVersion: 5, items: [v5Item] };
    expect(parseExport(JSON.stringify(file))).toEqual([{ ...item, groupOrder: null, groupCoverUrl: null }]);
  });

  it('accepts version 2 files, which have no groups', () => {
    const { groupId, groupTitle, groupOrder, groupCoverUrl, ...v2Item } = item;
    const file = { ...buildExport([]), schemaVersion: 2, items: [v2Item] };
    expect(parseExport(JSON.stringify(file))).toEqual([
      { ...item, groupId: null, groupTitle: null, groupOrder: null, groupCoverUrl: null },
    ]);
  });

  it('discards tracking values that are out of range', () => {
    const broken = { ...item, rating: 101, progress: -141, startedAt: '1', finishedAt: '2026-02-30', status: 'x' };
    const [parsed] = parseExport(JSON.stringify({ ...buildExport([]), items: [broken] }));
    expect(parsed).toMatchObject({ rating: null, progress: null, startedAt: null, finishedAt: null, status: null });
  });
});
