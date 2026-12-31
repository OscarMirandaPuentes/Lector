// Platforms where the user bought a game. One mark per brand: PS4 and PS5 are both PlayStation.
// Pure functions, tested in platforms.test.ts.

import type { GamePlatform, Item, ItemPatch } from '@/lib/types';

// In the order in which they are shown and stored.
export const GAME_PLATFORMS: GamePlatform[] = ['steam', 'playstation', 'nintendo', 'xbox'];

export const PLATFORM_LABEL: Record<GamePlatform, string> = {
  steam: 'Steam',
  playstation: 'PlayStation',
  nintendo: 'Nintendo',
  xbox: 'Xbox',
};

// Text of "Other platform" for a game that was played through Steam Families without buying it. It has no mark.
export const STEAM_FAMILY = 'Steam Family';

// Names and abbreviations of IGDB, and what a user may have typed. Migrations 5 and 10 have their own copy of this list.
export const PLATFORM_NAMES: Record<GamePlatform, string[]> = {
  steam: ['Steam'],
  playstation: [
    'PlayStation', 'PlayStation 1', 'PlayStation 2', 'PlayStation 3', 'PlayStation 4', 'PlayStation 5',
    'PlayStation Portable', 'PlayStation Vita', 'PlayStation VR', 'PlayStation VR2',
    'PS', 'PS1', 'PS2', 'PS3', 'PS4', 'PS5', 'PSP', 'Vita', 'PS Vita', 'PSVR', 'PSVR2',
  ],
  nintendo: [
    'Nintendo', 'Nintendo Switch', 'Nintendo Switch 2', 'Nintendo 3DS', 'New Nintendo 3DS', 'Nintendo DS',
    'Nintendo DSi', 'Nintendo GameCube', 'Nintendo 64', 'Nintendo Entertainment System',
    'Super Nintendo Entertainment System', 'Wii', 'Wii U', 'WiiU', 'Game Boy', 'Game Boy Color', 'Game Boy Advance',
    'Switch', 'Switch 2', '3DS', 'New 3DS', 'NDS', 'DS', 'NGC', 'GameCube', 'N64', 'NES', 'SNES', 'GB', 'GBC', 'GBA',
  ],
  xbox: [
    'Xbox', 'Xbox 360', 'Xbox One', 'Xbox One S', 'Xbox One X', 'Xbox Series', 'Xbox Series X|S', 'Xbox Series X',
    'Xbox Series S', 'X360', 'XONE', 'Series X|S', 'Series X', 'Series S', 'XSX',
  ],
};

const BRANDS = new Map(
  GAME_PLATFORMS.flatMap((platform) => PLATFORM_NAMES[platform].map((name) => [name.toUpperCase(), platform] as const)),
);

// Null if the text is not exactly one known platform. "PS5, PC" is not, so nothing the user typed is lost.
export function brandOf(text: string | null | undefined): GamePlatform | null {
  return BRANDS.get((text ?? '').trim().toUpperCase()) ?? null;
}

// Reads a list from outside: drops unknown values and duplicates.
export function cleanPlatforms(values: unknown[]): GamePlatform[] {
  return GAME_PLATFORMS.filter((platform) => values.includes(platform));
}

export function toggled(platforms: GamePlatform[], platform: GamePlatform): GamePlatform[] {
  return platforms.includes(platform)
    ? platforms.filter((current) => current !== platform)
    : cleanPlatforms([...platforms, platform]);
}

// A game marked on a platform is owned. Unmarking the last one does not say that it is no longer owned.
export function togglePlatform(item: Item, platform: GamePlatform): ItemPatch {
  const platforms = toggled(item.platforms, platform);
  return platforms.includes(platform) ? { platforms, owned: true } : { platforms };
}

// Xbox had no mark until version 9 of the export: it was a text of "Other platform".
// Migration 10 does the same in the database.
export function convertXboxText(item: Pick<Item, 'type' | 'owned' | 'platforms' | 'platform'>): Pick<Item, 'platform' | 'platforms'> {
  const { platform, platforms } = item;
  if (item.type !== 'game' || !item.owned || brandOf(platform) !== 'xbox') return { platform, platforms };
  return { platform: null, platforms: cleanPlatforms([...platforms, 'xbox']) };
}

type OldPlatform = Pick<Item, 'type' | 'owned' | 'source' | 'steamAppId' | 'platform'>;

// Items saved before the platforms existed only had one text. What becomes a mark is removed from the text.
// Migrations 5 and 10 do the same in the database.
export function convertOldPlatform(item: OldPlatform): Pick<Item, 'platform' | 'platforms'> {
  if (item.type !== 'game' || !item.owned) return { platform: item.platform, platforms: [] };
  const brand = brandOf(item.platform);
  const onSteam = item.source === 'steam' || item.steamAppId !== null;
  // On a Steam game, "PC" adds nothing.
  const isCovered = brand !== null || (onSteam && item.platform?.trim().toUpperCase() === 'PC');
  return {
    platform: isCovered ? null : item.platform,
    platforms: cleanPlatforms([brand, onSteam ? 'steam' : null]),
  };
}
