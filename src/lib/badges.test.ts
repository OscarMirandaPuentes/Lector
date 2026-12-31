import { makeItem } from '@/lib/__fixtures__/item';
import type { Item } from '@/lib/types';

import { badgesOf, sharedBadges } from './badges';

const game = (overrides: Partial<Item>) => makeItem({ type: 'game', ...overrides });
const labels = (item: Item) => badgesOf(item).map(({ label, isPhysical }) => (isPhysical ? `[${label}]` : label));

describe('badgesOf', () => {
  it('tells the digital copies from the physical ones', () => {
    const resident = game({ platforms: ['steam', 'ps5'], physicalPlatforms: ['ps5'], physical: ['disc'] });
    expect(labels(resident)).toEqual(['Steam', '[PS5]']);
    expect(badgesOf(resident).map(({ spoken }) => spoken)).toEqual(['Steam, digital', 'PS5, physical']);
  });

  it('shows the platforms that are only a text, and a disc without a platform', () => {
    expect(labels(game({ platform: 'Steam Family' }))).toEqual(['Family']);
    expect(labels(game({ platforms: ['xbox_series'], platform: 'GOG' }))).toEqual(['XSX|S', 'GOG']);
    expect(labels(game({ platforms: ['playstation', 'xbox'], physical: ['disc'] }))).toEqual(['PS', 'Xbox', '[Disc]']);
    expect(labels(game({}))).toEqual([]);
  });

  it('is only for games, and for a season that is listed on its own', () => {
    expect(badgesOf(makeItem({ type: 'movie', physical: ['bluray'] }))).toEqual([]);
    expect(badgesOf({ ...makeItem({ type: 'series' }), season: 3 })).toEqual([{ label: 'S3', spoken: 'Season 3', isPhysical: false }]);
  });

  it('shows in a group what all of its games have', () => {
    const first = game({ platforms: ['steam', 'ps4'], physicalPlatforms: ['ps4'] });
    expect(sharedBadges([first, game({ platforms: ['steam', 'ps4'] })]).map(({ label }) => label)).toEqual(['Steam']);
    expect(sharedBadges([first, game({})])).toEqual([]);
    expect(sharedBadges([])).toEqual([]);
  });
});
