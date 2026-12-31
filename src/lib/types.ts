// Domain types. An "item" is anything the user tracks: a book, a game, an anime, a manga, a series or a movie.

export type ItemType = 'book' | 'game' | 'anime' | 'manga' | 'series' | 'movie';
export type ItemSource =
  | 'google_books'
  | 'open_library'
  | 'igdb'
  | 'anilist'
  | 'tmdb'
  | 'steam'
  | 'psn'
  | 'playnite'
  | 'manual';
export type ItemCondition = 'new' | 'used';
// up_to_date: everything released is watched or read, and more is coming (see statusChoices in lib/tracking.ts).
// skipped: the user has it and will never play, watch or read it. Dropped is what they started and gave up.
export type ItemStatus = 'planned' | 'in_progress' | 'up_to_date' | 'completed' | 'paused' | 'dropped' | 'skipped';
// Only used by anime. Anime films are anime items with the "movie" format.
export type ItemFormat = 'tv' | 'movie' | 'ova' | 'ona' | 'special';
// Only used by games (see lib/platforms.ts).
export type GameBrand = 'steam' | 'playstation' | 'nintendo' | 'xbox';
export type GameSystem =
  | 'ps5' | 'ps4' | 'ps3' | 'ps2' | 'ps1' | 'vita' | 'psp'
  | 'switch2' | 'switch' | '3ds' | 'ds' | 'gba' | 'gb' | 'wiiu' | 'wii' | 'gamecube' | 'n64' | 'snes' | 'nes'
  | 'xbox_series' | 'xbox_one' | 'xbox_360' | 'xbox_original' | 'game_pass';
// The brand alone means that the user has not said which system. Steam has none.
export type GamePlatform = GameBrand | GameSystem;
// Each type has its own ones (see lib/physical.ts).
export type PhysicalFormat = 'print' | 'paperback' | 'hardcover' | 'disc' | 'cartridge' | 'dvd' | 'bluray' | '4k';

// Rating of one season of a series, from 0 to 100. A series is one item, so its seasons have no item of their own.
export type SeasonRating = { season: number; rating: number };
// When the user finished one season of a series: a date or only a year, like finishedAt.
export type SeasonFinish = { season: number; finishedAt: string };

// Item as it is stored, exported and synced.
// Timestamps are ISO 8601 in UTC. A non-null deletedAt means the item is soft-deleted.
export type Item = {
  id: string;
  type: ItemType;
  barcode: string | null;
  title: string;
  subtitle: string | null;
  creators: string[];
  publisher: string | null;
  // Games only. Where the user has it, and a text for the platforms that are not in the list.
  platforms: GamePlatform[];
  platform: string | null;
  // Games only. The ones of "platforms" where the copy is physical; the others are digital.
  physicalPlatforms: GamePlatform[];
  // Formats of the copies on the shelf. Empty: it is not physical. In a game they follow from physicalPlatforms.
  physical: PhysicalFormat[];
  releaseYear: number | null;
  pageCount: number | null;
  language: string | null;
  description: string | null;
  coverUrl: string | null;
  source: ItemSource;
  sourceId: string | null;
  condition: ItemCondition | null;
  notes: string | null;
  // Null is the backlog: the user has not chosen a status yet.
  status: ItemStatus | null;
  format: ItemFormat | null;
  // Unit by type: pages, chapters, episodes, or minutes for games (see lib/tracking.ts).
  progress: number | null;
  progressTotal: number | null;
  // 0 to 100.
  rating: number | null;
  // Series only, in the order of the seasons. Their average is the score of a series without a rating (see ratingOf).
  seasonRatings: SeasonRating[];
  // Series only, in the order of the seasons. The date of the whole series is finishedAt.
  seasonFinishes: SeasonFinish[];
  // Calendar dates (YYYY-MM-DD), without a time zone. The finish date can also be only a year (YYYY).
  startedAt: string | null;
  finishedAt: string | null;
  owned: boolean;
  // Items that share a groupId are shown as one entry (see lib/groups.ts). Null: its group was never looked up.
  groupId: string | null;
  groupTitle: string | null;
  // Place in the group, from 1, when the user arranged it by hand. Null: the automatic order.
  groupOrder: number | null;
  // Cover that the user chose for the group; like groupTitle, every member has it. Null: the first cover.
  groupCoverUrl: string | null;
  // Books only. Its number in the series, known once it is in a group (see lib/volumes.ts).
  volume: number | null;
  // Manga only. How many volumes it has. Null: unknown, or it is still being published.
  volumesTotal: number | null;
  // Games only. The Steam app of a game from another source; for a Steam game, sourceId already has it.
  steamAppId: string | null;
  // Unlocked achievements and how many the game has. Null: unknown, or the game has none.
  achievements: number | null;
  achievementsTotal: number | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

// Data to create a new item. The repository sets the id and the timestamps.
// Fields left out are stored empty, except owned, which defaults to true.
export type NewItemInput = Pick<Item, 'type' | 'barcode' | 'title' | 'source'> &
  Partial<Omit<Item, 'id' | 'type' | 'barcode' | 'title' | 'source' | 'createdAt' | 'updatedAt' | 'deletedAt'>> & {
    // Original API response; only stored in the local database, not exported.
    rawJson?: string | null;
  };

// Fields that can change after an item is created. source and sourceId only change when it is linked to a catalog.
export type ItemPatch = Partial<
  Pick<
    Item,
    | 'source'
    | 'sourceId'
    | 'barcode'
    | 'title'
    | 'subtitle'
    | 'creators'
    | 'publisher'
    | 'releaseYear'
    | 'pageCount'
    | 'language'
    | 'coverUrl'
    | 'description'
    | 'platforms'
    | 'platform'
    | 'physicalPlatforms'
    | 'physical'
    | 'condition'
    | 'notes'
    | 'status'
    | 'format'
    | 'progress'
    | 'progressTotal'
    | 'rating'
    | 'seasonRatings'
    | 'seasonFinishes'
    | 'startedAt'
    | 'finishedAt'
    | 'owned'
    | 'groupId'
    | 'groupTitle'
    | 'groupOrder'
    | 'groupCoverUrl'
    | 'volume'
    | 'volumesTotal'
    | 'steamAppId'
    | 'achievements'
    | 'achievementsTotal'
  >
>;
