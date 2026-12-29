import { makeItem } from '@/lib/__fixtures__/item';

import { withoutMissingCovers } from './covers';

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
});
