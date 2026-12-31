import { makeItem } from '@/lib/__fixtures__/item';

import {
  brandOf,
  cleanPlatforms,
  commonCopies,
  convertOldCopies,
  convertOldPlatform,
  convertXboxText,
  copiesPatch,
  copyUpdates,
  GAME_BRANDS,
  isUnassigned,
  needsSystem,
  NO_COPIES,
  systemOf,
  systemsOf,
  toggleBrand,
  togglePhysicalPlatform,
  toggleSystem,
  type GameCopies,
} from './platforms';

const game = makeItem({ type: 'game', title: 'Monster Hunter: World' });

describe('brandOf', () => {
  it('reads names and abbreviations', () => {
    expect(['PS4', ' ps5 ', 'PlayStation Vita', 'Switch', 'Nintendo 3DS', 'steam'].map(brandOf)).toEqual([
      'playstation', 'playstation', 'playstation', 'nintendo', 'nintendo', 'steam',
    ]);
    // The four consoles in IGDB, by abbreviation and by name.
    const consoles = ['XBOX', 'X360', 'XONE', 'Series X|S', 'Xbox', 'Xbox 360', 'Xbox One', 'Xbox Series X|S'];
    expect(new Set(consoles.map(brandOf))).toEqual(new Set(['xbox']));
  });

  it('does not guess with other platforms or with several in one text', () => {
    expect(['PC', 'Epic Games', 'PS5, PC', '', null, undefined].map(brandOf)).toEqual(Array(6).fill(null));
  });
});

describe('systemOf', () => {
  it('reads the names of IGDB', () => {
    expect(['PlayStation 4', 'PS5', 'Nintendo Switch 2', 'Series X|S', 'XONE', 'Xbox', 'NGC'].map(systemOf)).toEqual([
      'ps4', 'ps5', 'switch2', 'xbox_series', 'xbox_one', 'xbox_original', 'gamecube',
    ]);
    expect(['PC', 'PS5, PS4', null].map(systemOf)).toEqual([null, null, null]);
  });
});

describe('platforms', () => {
  const copies = (overrides: Partial<GameCopies>): GameCopies => ({ ...NO_COPIES, ...overrides });

  it('has a fixed order, and the brand gives its place to its systems', () => {
    expect(cleanPlatforms(['xbox', 'nintendo', 'gog', 3, 'steam', 'steam'])).toEqual(['steam', 'nintendo', 'xbox']);
    expect(cleanPlatforms(['ps4', 'playstation', 'game_pass', 'ps5', 'nintendo'])).toEqual(['ps5', 'ps4', 'nintendo', 'game_pass']);
    expect(systemsOf('steam')).toEqual([]);
    expect(GAME_BRANDS.slice(1).every((brand) => systemsOf(brand).length > 0)).toBe(true);
  });

  it('marks a brand first and then its systems, and takes all of them out with the logo', () => {
    const brand = toggleBrand(NO_COPIES, 'playstation');
    expect(brand.platforms).toEqual(['playstation']);
    expect(needsSystem(brand.platforms)).toBe(true);
    const both = toggleSystem(toggleSystem(brand, 'ps4'), 'ps5');
    expect(both.platforms).toEqual(['ps5', 'ps4']);
    expect(needsSystem(both.platforms)).toBe(false);
    expect(toggleBrand(both, 'steam').platforms).toEqual(['steam', 'ps5', 'ps4']);
    expect(toggleBrand(both, 'playstation')).toEqual(NO_COPIES);
    expect(toggleSystem(both, 'ps5').platforms).toEqual(['ps4']);
  });

  it('says on which platforms the copy is physical, and the format follows', () => {
    // Resident Evil 4: digital on Steam, on a disc for PS5.
    const resident = togglePhysicalPlatform(copies({ platforms: ['steam', 'ps5'] }), 'ps5');
    expect(resident).toEqual({ platforms: ['steam', 'ps5'], physicalPlatforms: ['ps5'], physical: ['disc'] });
    const everywhere = togglePhysicalPlatform(toggleSystem(resident, 'switch'), 'switch');
    expect(everywhere).toMatchObject({ physicalPlatforms: ['ps5', 'switch'], physical: ['disc', 'cartridge'] });
    expect(togglePhysicalPlatform(resident, 'ps5')).toMatchObject({ physicalPlatforms: [], physical: [] });
    expect(toggleBrand(resident, 'playstation')).toEqual(copies({ platforms: ['steam'] }));
  });

  it('keeps the physical copy when a system takes the place of its brand', () => {
    const old = copies({ platforms: ['nintendo'], physicalPlatforms: ['nintendo'], physical: ['disc'] });
    expect(toggleSystem(old, 'wii')).toEqual({ platforms: ['wii'], physicalPlatforms: ['wii'], physical: ['disc'] });
    expect(toggleSystem(old, 'switch')).toEqual({ platforms: ['switch'], physicalPlatforms: ['switch'], physical: ['cartridge'] });
    // The second system is only digital until the user says something else.
    expect(toggleSystem(toggleSystem(old, 'wii'), 'wiiu').physicalPlatforms).toEqual(['wii']);
  });

  it('has no physical copy of a subscription', () => {
    expect(togglePhysicalPlatform(copies({ platforms: ['game_pass'] }), 'game_pass').physicalPlatforms).toEqual([]);
  });

  it('gives a disc without a platform to the first console, and never to one of several', () => {
    const loose = copies({ platforms: ['steam'], physical: ['disc'] });
    expect(isUnassigned(loose)).toBe(true);
    expect(toggleBrand(loose, 'xbox')).toEqual({ platforms: ['steam', 'xbox'], physicalPlatforms: ['xbox'], physical: ['disc'] });
    const several = copies({ platforms: ['playstation', 'xbox'], physical: ['disc'] });
    expect(toggleSystem(several, 'ps4')).toEqual({ platforms: ['ps4', 'xbox'], physicalPlatforms: [], physical: ['disc'] });
    expect(togglePhysicalPlatform(several, 'xbox').physicalPlatforms).toEqual(['xbox']);
  });

  it('makes a game owned, except with only a subscription, and never changes it back', () => {
    expect(copiesPatch(copies({ platforms: ['ps4'] })).owned).toBe(true);
    expect(copiesPatch(copies({ platforms: ['game_pass'] }))).not.toHaveProperty('owned');
    expect(copiesPatch(copies({ platforms: ['steam', 'game_pass'] })).owned).toBe(true);
    expect(copiesPatch(NO_COPIES)).not.toHaveProperty('owned');
  });

  it('changes several games together, and each one keeps what is only its own', () => {
    const games = [
      { ...game, id: 'a', platforms: ['steam', 'playstation'], physicalPlatforms: ['playstation'], physical: ['disc'] },
      { ...game, id: 'b', platforms: ['playstation'], physicalPlatforms: [], physical: [] },
    ] as (typeof game)[];
    const before = commonCopies(games);
    expect(before).toEqual(copies({ platforms: ['playstation'] }));
    const updates = copyUpdates(games, before, toggleSystem(before, 'ps4'));
    expect(updates.map(({ item, patch }) => [item.id, patch.platforms, patch.physicalPlatforms, patch.physical])).toEqual([
      ['a', ['steam', 'ps4'], ['ps4'], ['disc']],
      ['b', ['ps4'], [], []],
    ]);
    expect(copyUpdates(games, before, before)).toEqual([]);
    expect(commonCopies([])).toEqual(NO_COPIES);
  });

  it('finds the platform of an old physical copy only if there is one console', () => {
    const old = (platforms: GameCopies['platforms'], physical: GameCopies['physical'] = ['disc']) =>
      convertOldCopies({ type: 'game', platforms, physical });
    expect(old(['steam', 'playstation'])).toEqual(['playstation']);
    expect(old(['playstation', 'xbox'])).toEqual([]);
    expect(old(['steam'])).toEqual([]);
    expect(old(['xbox'], [])).toEqual([]);
  });
});

describe('convertOldPlatform', () => {
  it('turns the text into a mark', () => {
    expect(convertOldPlatform({ ...game, platform: 'PS4' })).toEqual({ platform: null, platforms: ['playstation'] });
    expect(convertOldPlatform({ ...game, source: 'steam', platform: 'PC' })).toEqual({ platform: null, platforms: ['steam'] });
    expect(convertOldPlatform({ ...game, source: 'igdb', steamAppId: '582010', platform: 'PS4' })).toEqual({
      platform: null,
      platforms: ['steam', 'playstation'],
    });
  });

  it('keeps the text that has no mark', () => {
    expect(convertOldPlatform({ ...game, platform: 'PC' })).toEqual({ platform: 'PC', platforms: [] });
    expect(convertOldPlatform({ ...game, source: 'steam', platform: 'GOG' })).toEqual({ platform: 'GOG', platforms: ['steam'] });
  });

  it('changes nothing in games that are not owned or in other types', () => {
    expect(convertOldPlatform({ ...game, owned: false, platform: 'PS4' })).toEqual({ platform: 'PS4', platforms: [] });
    expect(convertOldPlatform(makeItem())).toEqual({ platform: null, platforms: [] });
  });
});

describe('convertXboxText', () => {
  it('turns only the text of Xbox into a mark, beside the ones that the game has', () => {
    const steam = { ...game, platforms: ['steam' as const] };
    expect(convertXboxText({ ...steam, platform: 'Xbox One' })).toEqual({ platform: null, platforms: ['steam', 'xbox'] });
    expect(convertXboxText({ ...steam, platform: 'Steam Family' })).toEqual({ platform: 'Steam Family', platforms: ['steam'] });
    // This text could have been a mark before, and the user left it as a text.
    expect(convertXboxText({ ...steam, platform: 'PS4' })).toEqual({ platform: 'PS4', platforms: ['steam'] });
    expect(convertXboxText({ ...steam, owned: false, platform: 'Xbox' })).toEqual({ platform: 'Xbox', platforms: ['steam'] });
  });
});
