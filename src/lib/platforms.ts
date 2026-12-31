// Platforms where the user has a game, and on which of them the copy is physical. A platform is a system (PS5) or, when
// the user has not said which one, only its brand (PlayStation). Pure functions, tested in platforms.test.ts.

import type { ImportUpdate } from '@/lib/import/plan';
import { cleanPhysical } from '@/lib/physical';
import type { GameBrand, GamePlatform, GameSystem, Item, ItemPatch, PhysicalFormat } from '@/lib/types';

// In the order in which they are shown and stored.
export const GAME_BRANDS: GameBrand[] = ['steam', 'playstation', 'nintendo', 'xbox'];

// The latest ones first. "short" is for the badges, when the label is too long.
const SYSTEMS: Record<GameSystem, { brand: GameBrand; label: string; short?: string; format: PhysicalFormat | null }> = {
  ps5: { brand: 'playstation', label: 'PS5', format: 'disc' },
  ps4: { brand: 'playstation', label: 'PS4', format: 'disc' },
  ps3: { brand: 'playstation', label: 'PS3', format: 'disc' },
  ps2: { brand: 'playstation', label: 'PS2', format: 'disc' },
  ps1: { brand: 'playstation', label: 'PS1', format: 'disc' },
  vita: { brand: 'playstation', label: 'PS Vita', short: 'Vita', format: 'cartridge' },
  psp: { brand: 'playstation', label: 'PSP', format: 'disc' },
  switch2: { brand: 'nintendo', label: 'Switch 2', format: 'cartridge' },
  switch: { brand: 'nintendo', label: 'Switch', format: 'cartridge' },
  '3ds': { brand: 'nintendo', label: '3DS', format: 'cartridge' },
  ds: { brand: 'nintendo', label: 'DS', format: 'cartridge' },
  gba: { brand: 'nintendo', label: 'GBA', format: 'cartridge' },
  gb: { brand: 'nintendo', label: 'Game Boy', short: 'GB', format: 'cartridge' },
  wiiu: { brand: 'nintendo', label: 'Wii U', format: 'disc' },
  wii: { brand: 'nintendo', label: 'Wii', format: 'disc' },
  gamecube: { brand: 'nintendo', label: 'GameCube', short: 'GCN', format: 'disc' },
  n64: { brand: 'nintendo', label: 'N64', format: 'cartridge' },
  snes: { brand: 'nintendo', label: 'SNES', format: 'cartridge' },
  nes: { brand: 'nintendo', label: 'NES', format: 'cartridge' },
  xbox_series: { brand: 'xbox', label: 'Series X|S', short: 'XSX|S', format: 'disc' },
  xbox_one: { brand: 'xbox', label: 'Xbox One', short: 'XOne', format: 'disc' },
  xbox_360: { brand: 'xbox', label: 'Xbox 360', short: 'X360', format: 'disc' },
  xbox_original: { brand: 'xbox', label: 'Original Xbox', short: 'Xbox', format: 'disc' },
  // A subscription: there is no copy, and the game was not bought.
  game_pass: { brand: 'xbox', label: 'Game Pass', format: null },
};

const isSystem = (platform: GamePlatform): platform is GameSystem => platform in SYSTEMS;

export function brandOfPlatform(platform: GamePlatform): GameBrand {
  return isSystem(platform) ? SYSTEMS[platform].brand : platform;
}

export function systemsOf(brand: GameBrand): GameSystem[] {
  return (Object.keys(SYSTEMS) as GameSystem[]).filter((system) => SYSTEMS[system].brand === brand);
}

// Each brand before its systems. This order is the stored one.
export const GAME_PLATFORMS: GamePlatform[] = GAME_BRANDS.flatMap((brand) => [brand, ...systemsOf(brand)]);

const BRAND_LABEL: Record<GameBrand, string> = {
  steam: 'Steam',
  playstation: 'PlayStation',
  nintendo: 'Nintendo',
  xbox: 'Xbox',
};

export function platformLabel(platform: GamePlatform): string {
  return isSystem(platform) ? SYSTEMS[platform].label : BRAND_LABEL[platform];
}

// For the badges, which have little space.
export function shortPlatformLabel(platform: GamePlatform): string {
  if (platform === 'playstation') return 'PS';
  return (isSystem(platform) && SYSTEMS[platform].short) || platformLabel(platform);
}

// Text of "Other platform" for a game that was played through Steam Families without buying it. It has no mark.
export const STEAM_FAMILY = 'Steam Family';

// Names and abbreviations of IGDB, and what a user may have typed. Migrations 5 and 10 have their own copy of this list.
export const PLATFORM_NAMES: Record<GameBrand, string[]> = {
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
  GAME_BRANDS.flatMap((brand) => PLATFORM_NAMES[brand].map((name) => [name.toUpperCase(), brand] as const)),
);

// Null if the text is not exactly one known platform. "PS5, PC" is not, so nothing the user typed is lost.
export function brandOf(text: string | null | undefined): GameBrand | null {
  return BRANDS.get((text ?? '').trim().toUpperCase()) ?? null;
}

// Names and abbreviations of IGDB. There, "Xbox" is the first one.
const SYSTEM_NAMES: Partial<Record<GameSystem, string[]>> = {
  ps5: ['PlayStation 5'],
  ps4: ['PlayStation 4'],
  ps3: ['PlayStation 3'],
  ps2: ['PlayStation 2'],
  ps1: ['PlayStation'],
  vita: ['Vita', 'PlayStation Vita'],
  psp: ['PlayStation Portable'],
  switch2: ['Nintendo Switch 2'],
  switch: ['Nintendo Switch'],
  '3ds': ['Nintendo 3DS', 'New 3DS', 'New Nintendo 3DS'],
  ds: ['NDS', 'Nintendo DS', 'Nintendo DSi'],
  gba: ['Game Boy Advance'],
  gb: ['GB', 'GBC', 'Game Boy Color'],
  wiiu: ['WiiU'],
  gamecube: ['NGC', 'Nintendo GameCube'],
  n64: ['Nintendo 64'],
  snes: ['Super Nintendo Entertainment System'],
  nes: ['Nintendo Entertainment System'],
  xbox_series: ['Xbox Series X|S'],
  xbox_one: ['XONE'],
  xbox_360: ['X360'],
  xbox_original: ['Xbox'],
};

const SYSTEM_BY_NAME = new Map(
  (Object.keys(SYSTEMS) as GameSystem[]).flatMap((system) =>
    [SYSTEMS[system].label, ...(SYSTEM_NAMES[system] ?? [])].map((name) => [name.toUpperCase(), system] as const),
  ),
);

export function systemOf(name: string | null | undefined): GameSystem | null {
  return SYSTEM_BY_NAME.get((name ?? '').trim().toUpperCase()) ?? null;
}

// Reads a list from outside: drops unknown values and duplicates. A brand adds nothing to one of its systems.
export function cleanPlatforms(values: unknown[]): GamePlatform[] {
  const known = GAME_PLATFORMS.filter((platform) => values.includes(platform));
  return known.filter((platform) => isSystem(platform) || !known.some((other) => isSystem(other) && brandOfPlatform(other) === platform));
}

// True if there is a console without its system.
export function needsSystem(platforms: GamePlatform[]): boolean {
  return platforms.some((platform) => !isSystem(platform) && platform !== 'steam');
}

// With only a subscription, the game was not bought.
export function isSubscription(platforms: GamePlatform[]): boolean {
  return platforms.length > 0 && platforms.every((platform) => platform === 'game_pass');
}

export type GameCopies = Pick<Item, 'platforms' | 'physicalPlatforms' | 'physical'>;

export const NO_COPIES: GameCopies = { platforms: [], physicalPlatforms: [], physical: [] };

// Steam has boxed editions too. A brand can have more than one, and the first is the usual one.
function formatsOf(platform: GamePlatform): PhysicalFormat[] {
  if (isSystem(platform)) {
    const { format } = SYSTEMS[platform];
    return format ? [format] : [];
  }
  return { steam: ['disc'], playstation: ['disc', 'cartridge'], nintendo: ['cartridge', 'disc'], xbox: ['disc'] }[platform] as PhysicalFormat[];
}

export function canBePhysical(platform: GamePlatform): boolean {
  return formatsOf(platform).length > 0;
}

// Games marked as physical before the app asked on which platform, when it is not clear which one it is.
export function isUnassigned({ physicalPlatforms, physical }: Pick<GameCopies, 'physicalPlatforms' | 'physical'>): boolean {
  return physicalPlatforms.length === 0 && physical.length > 0;
}

// Formats of the copies on some of its platforms. A disc without a platform could be on any of them.
export function formatsOn(copies: GameCopies, isChosen: (platform: GamePlatform) => boolean): PhysicalFormat[] {
  const { physicalPlatforms, physical } = copies;
  if (isUnassigned(copies)) return physical;
  return [...new Set(physicalPlatforms.filter(isChosen).flatMap((platform) => formatsOf(platform).filter((format) => physical.includes(format))))];
}

// Leaves the three fields in agreement after a change of the platforms or of the physical ones.
function settle(before: GameCopies, chosen: GamePlatform[], chosenPhysical = before.physicalPlatforms): GameCopies {
  const platforms = cleanPlatforms(chosen);
  const added = platforms.filter((platform) => !before.platforms.includes(platform));
  // The system takes the place of its brand, so the physical copy is the same one.
  const inherited = added.filter((platform) => {
    const brand = brandOfPlatform(platform);
    return !platforms.includes(brand) && chosenPhysical.includes(brand);
  });
  // The first console of a game that already had a disc or a cartridge.
  const hadConsole = before.platforms.some((platform) => platform !== 'steam');
  const claimed = isUnassigned(before) && !hadConsole
    ? added.filter((platform) => platform !== 'steam' && canBePhysical(platform)).slice(0, 1)
    : [];
  const physicalPlatforms = platforms.filter(
    (platform) => canBePhysical(platform) && [...chosenPhysical, ...inherited, ...claimed].includes(platform),
  );
  const formats = physicalPlatforms.map((platform) => {
    const possible = formatsOf(platform);
    return possible.find((format) => before.physical.includes(format)) ?? possible[0];
  });
  // What is not assigned to a platform stays until the user says where it goes.
  const physical = formats.length === 0 && isUnassigned(before) ? before.physical : cleanPhysical('game', formats);
  return { platforms, physicalPlatforms, physical };
}

// Tapping a logo: marks the brand, or takes out everything that the game has on it.
export function toggleBrand(copies: GameCopies, brand: GameBrand): GameCopies {
  const others = copies.platforms.filter((platform) => brandOfPlatform(platform) !== brand);
  return settle(copies, others.length < copies.platforms.length ? others : [...others, brand]);
}

export function toggleSystem(copies: GameCopies, system: GamePlatform): GameCopies {
  const { platforms } = copies;
  return settle(copies, platforms.includes(system) ? platforms.filter((current) => current !== system) : [...platforms, system]);
}

export function togglePhysicalPlatform(copies: GameCopies, platform: GamePlatform): GameCopies {
  const { platforms, physicalPlatforms } = copies;
  return settle(
    copies,
    platforms,
    physicalPlatforms.includes(platform)
      ? physicalPlatforms.filter((current) => current !== platform)
      : [...physicalPlatforms, platform],
  );
}

// A game marked on a platform is owned. Unmarking the last one does not say that it is no longer owned.
export function copiesPatch({ platforms, physicalPlatforms, physical }: GameCopies): ItemPatch {
  const patch = { platforms, physicalPlatforms, physical };
  const isOwned = physical.length > 0 || (platforms.length > 0 && !isSubscription(platforms));
  return isOwned ? { ...patch, owned: true } : patch;
}

// What all of these games have, to change them together.
export function commonCopies(items: Item[]): GameCopies {
  const shared = (key: 'platforms' | 'physicalPlatforms') =>
    GAME_PLATFORMS.filter((platform) => items.length > 0 && items.every((item) => item[key].includes(platform)));
  return { platforms: shared('platforms'), physicalPlatforms: shared('physicalPlatforms'), physical: [] };
}

// Changes to several games together. Only what the user changed ("before" and "after" are what all of them have), so
// the platforms that only some of them have stay.
export function copyUpdates(items: Item[], before: GameCopies, after: GameCopies): ImportUpdate[] {
  const change = (current: GamePlatform[], key: 'platforms' | 'physicalPlatforms') => [
    ...current.filter((platform) => !before[key].includes(platform) || after[key].includes(platform)),
    ...after[key].filter((platform) => !before[key].includes(platform)),
  ];
  return items.flatMap((item) => {
    const next = settle(item, change(item.platforms, 'platforms'), change(item.physicalPlatforms, 'physicalPlatforms'));
    const isSame = (['platforms', 'physicalPlatforms', 'physical'] as const).every((key) => next[key].join() === item[key].join());
    return isSame ? [] : [{ item, patch: copiesPatch(next) }];
  });
}

// Reads the physical ones from outside: only what is in "platforms" and can have a copy.
export function cleanPhysicalPlatforms(platforms: GamePlatform[], values: unknown[]): GamePlatform[] {
  return platforms.filter((platform) => canBePhysical(platform) && values.includes(platform));
}

// Games saved before version 11 of the export only said that they were on a disc or a cartridge. With one console, the
// copy is there. Otherwise it stays unassigned: it is never guessed. Migration 11 does the same in the database.
export function convertOldCopies(item: Pick<Item, 'type' | 'platforms' | 'physical'>): GamePlatform[] {
  const consoles = item.platforms.filter((platform) => platform !== 'steam');
  return item.type === 'game' && item.physical.length > 0 && consoles.length === 1 ? consoles : [];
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
