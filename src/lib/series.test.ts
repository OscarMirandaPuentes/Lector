import { makeItem } from '@/lib/__fixtures__/item';

import { draftFromPrevious, nextVolumeTitle, numberVolumes, parseVolume } from './series';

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

describe('parseVolume', () => {
  it('reads the name and the number of real titles', () => {
    for (const [title, name, volume] of [
      ['Dimension W, Vol. 2', 'Dimension W', 2],
      ['Dimension W, Vol 5', 'Dimension W', 5],
      ['DIMENSION W 01', 'DIMENSION W', 1],
      ['Dimension W. 8', 'Dimension W', 8],
      ['Dimension W T04', 'Dimension W', 4],
      ['ディメンションW(13)', 'ディメンションW', 13],
      ['Attack on Titan, Volume 28', 'Attack on Titan', 28],
      ['One Piece Tomo 12', 'One Piece', 12],
      ['Naruto #9', 'Naruto', 9],
      ['Berserk 5 (Edición Maximum)', 'Berserk', 5],
      ['Chainsaw Man, Vol. 3: Kill Denji', 'Chainsaw Man', 3],
      ['Mob Psycho 100, Volume 4', 'Mob Psycho 100', 4],
      ['Attack on Titan Omnibus 9 (Vol. 25-27)', 'Attack on Titan Omnibus', 9],
    ] as const) {
      expect([title, parseVolume(title)]).toEqual([title, { name, volume }]);
    }
    expect(parseVolume('Dimension W', 'Volume 3')).toEqual({ name: 'Dimension W', volume: 3 });
  });

  it('does not take a year, a range or a part of the name as the number', () => {
    for (const title of ['Dimension W', 'Dimension W.', '1984', 'Blade Runner 2049', 'Ranma 1/2', 'One Piece, Vol. 1-3']) {
      expect([title, parseVolume(title).volume]).toEqual([title, null]);
    }
    expect(parseVolume('Apollo', 'The story of Apollo 13').volume).toBeNull();
  });
});

describe('numberVolumes', () => {
  it('only numbers a book when another item of the group has the same name', () => {
    const book = (id: string, title: string, volume: number | null = null) => makeItem({ id, title, volume });
    const manga = makeItem({ id: 'm', type: 'manga', title: 'Mob Psycho 100' });
    expect([...numberVolumes([book('a', 'Fahrenheit 451'), book('b', 'Dune')])]).toEqual([]);
    expect([...numberVolumes([book('a', 'Dimension W 3'), book('b', 'Dimension W, Vol. 4', 4)])]).toEqual([['a', 3]]);
    expect([...numberVolumes([manga, book('a', 'Mob Psycho 100'), book('b', 'Mob Psycho 100, Vol. 2')])]).toEqual([['b', 2]]);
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
