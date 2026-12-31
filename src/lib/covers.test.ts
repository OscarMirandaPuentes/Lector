import { makeItem } from '@/lib/__fixtures__/item';

import { FRAME_PART, frameCrop, largeCoverUrl, withoutMissingCovers } from './covers';

jest.mock('expo-crypto', () => ({ randomUUID: () => 'id' }));
jest.mock('expo-file-system', () => ({
  File: class {
    exists: boolean;
    constructor(uri: string) {
      this.exists = uri === 'file:///covers/here.jpg';
    }
  },
}));

it('only empties the cover photos that are not on this phone', () => {
  const covers = ['file:///covers/here.jpg', 'file:///covers/other-phone.jpg', 'https://example.com/cover.jpg', null];
  const result = withoutMissingCovers(covers.map((coverUrl) => makeItem({ coverUrl })));
  expect(result.map((item) => item.coverUrl)).toEqual([covers[0], null, covers[2], null]);
  const groups = withoutMissingCovers(covers.map((groupCoverUrl) => makeItem({ groupCoverUrl })));
  expect(groups.map((item) => item.groupCoverUrl)).toEqual([covers[0], null, covers[2], null]);
});

it('cuts a cover (2:3) from the middle of a picture', () => {
  const picture = { width: 3000, height: 4000 };
  const crop = frameCrop(picture);
  expect(crop.height).toBe(4000 * FRAME_PART);
  expect(crop.width / crop.height).toBeCloseTo(2 / 3, 3);
  expect(crop.originX * 2 + crop.width).toBeCloseTo(3000, -1);
  expect(crop.originY * 2 + crop.height).toBeCloseTo(4000, -1);
  // A narrow picture still has a whole cover inside.
  expect(frameCrop({ width: 900, height: 3000 })).toEqual({ originX: 0, originY: 825, width: 900, height: 1350 });
});

it.each([
  ['https://image.tmdb.org/t/p/w342/a.jpg', 'https://image.tmdb.org/t/p/w780/a.jpg'],
  [
    'https://images.igdb.com/igdb/image/upload/t_cover_big/co1wyy.jpg',
    'https://images.igdb.com/igdb/image/upload/t_cover_big_2x/co1wyy.jpg',
  ],
  [
    'https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/bx1.jpg',
    'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx1.jpg',
  ],
  [
    'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/620/library_600x900.jpg?t=1',
    'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/620/library_600x900_2x.jpg?t=1',
  ],
  [
    'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3837340/3b50/library_capsule.jpg?t=1',
    'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3837340/3b50/library_capsule_2x.jpg?t=1',
  ],
  [
    'https://books.google.com/books/content?id=a&img=1&zoom=1',
    'https://books.google.com/books/content?id=a&img=1&zoom=1&fife=w800',
  ],
])('asks for the larger version of %s', (uri, large) => {
  expect(largeCoverUrl(uri)).toBe(large);
  // Asking twice changes nothing.
  expect(largeCoverUrl(large)).toBe(large);
});

it.each([
  'file:///covers/here.jpg',
  'https://covers.openlibrary.org/b/isbn/9780593135204-L.jpg?default=false',
  'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/620/header.jpg?t=1',
])('keeps %s, which has no larger version', (uri) => {
  expect(largeCoverUrl(uri)).toBe(uri);
});
