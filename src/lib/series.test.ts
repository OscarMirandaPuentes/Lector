import { makeItem } from '@/lib/__fixtures__/item';

import { draftFromPrevious, nextVolumeTitle } from './series';

describe('nextVolumeTitle', () => {
  it('raises the volume number at the end of the title', () => {
    expect(nextVolumeTitle('Chainsaw Man 3')).toBe('Chainsaw Man 4');
    expect(nextVolumeTitle('One Piece Tomo 12')).toBe('One Piece Tomo 13');
    expect(nextVolumeTitle('Naruto #9')).toBe('Naruto #10');
  });

  it('keeps whatever follows the number', () => {
    expect(nextVolumeTitle('Berserk 5 (Edición Maximum)')).toBe('Berserk 6 (Edición Maximum)');
  });

  it('keeps leading zeros', () => {
    expect(nextVolumeTitle('Vagabond Vol. 09')).toBe('Vagabond Vol. 10');
    expect(nextVolumeTitle('Akira 007')).toBe('Akira 008');
  });

  it('returns null without a number or with long numbers such as years', () => {
    expect(nextVolumeTitle('Cien años de soledad')).toBeNull();
    expect(nextVolumeTitle('1984')).toBeNull();
  });
});

describe('draftFromPrevious', () => {
  const previous = makeItem({
    title: 'Chainsaw Man 3',
    creators: ['Tatsuki Fujimoto'],
    publisher: 'Ivrea',
  });

  it('suggests the next volume with the same author and publisher', () => {
    expect(draftFromPrevious(previous)).toEqual({
      title: 'Chainsaw Man 4',
      author: 'Tatsuki Fujimoto',
      publisher: 'Ivrea',
    });
  });

  it('leaves the title empty if the previous one had no volume number', () => {
    expect(draftFromPrevious({ ...previous, title: 'Antología', publisher: null })).toEqual({
      title: '',
      author: 'Tatsuki Fujimoto',
      publisher: '',
    });
  });
});
