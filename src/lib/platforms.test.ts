import { makeItem } from '@/lib/__fixtures__/item';

import { brandOf, cleanPlatforms, convertOldPlatform, toggled, togglePlatform } from './platforms';

const game = makeItem({ type: 'game', title: 'Monster Hunter: World' });

describe('brandOf', () => {
  it('reads names and abbreviations', () => {
    expect(['PS4', ' ps5 ', 'PlayStation Vita', 'Switch', 'Nintendo 3DS', 'steam'].map(brandOf)).toEqual([
      'playstation', 'playstation', 'playstation', 'nintendo', 'nintendo', 'steam',
    ]);
  });

  it('does not guess with other platforms or with several in one text', () => {
    expect(['PC', 'Xbox One', 'PS5, PC', '', null, undefined].map(brandOf)).toEqual(Array(6).fill(null));
  });
});

describe('marks', () => {
  it('keeps a fixed order and drops unknown values', () => {
    expect(toggled(['nintendo'], 'steam')).toEqual(['steam', 'nintendo']);
    expect(toggled(['steam', 'nintendo'], 'steam')).toEqual(['nintendo']);
    expect(cleanPlatforms(['nintendo', 'xbox', 3, 'steam', 'steam'])).toEqual(['steam', 'nintendo']);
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
    expect(convertOldPlatform({ ...game, source: 'steam', platform: 'Xbox' })).toEqual({ platform: 'Xbox', platforms: ['steam'] });
  });

  it('changes nothing in games that are not owned or in other types', () => {
    expect(convertOldPlatform({ ...game, owned: false, platform: 'PS4' })).toEqual({ platform: 'PS4', platforms: [] });
    expect(convertOldPlatform(makeItem())).toEqual({ platform: null, platforms: [] });
  });
});
