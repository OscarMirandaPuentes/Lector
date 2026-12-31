import { makeItem } from '@/lib/__fixtures__/item';

import { brandOf, cleanPlatforms, convertOldPlatform, convertXboxText, toggled, togglePlatform } from './platforms';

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

describe('marks', () => {
  it('keeps a fixed order and drops unknown values', () => {
    expect(toggled(['nintendo'], 'steam')).toEqual(['steam', 'nintendo']);
    expect(toggled(['steam', 'nintendo'], 'steam')).toEqual(['nintendo']);
    expect(cleanPlatforms(['xbox', 'nintendo', 'gog', 3, 'steam', 'steam'])).toEqual(['steam', 'nintendo', 'xbox']);
  });

  it('marks a game as owned, and does not change it back when the last mark is removed', () => {
    expect(togglePlatform({ ...game, owned: false }, 'playstation')).toEqual({ platforms: ['playstation'], owned: true });
    expect(togglePlatform({ ...game, platforms: ['playstation'] }, 'playstation')).toEqual({ platforms: [] });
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
