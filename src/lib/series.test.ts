import type { Item } from '@/lib/types';

import { draftFromPrevious, nextVolumeTitle } from './series';

describe('nextVolumeTitle', () => {
  it('sube el número de tomo al final del título', () => {
    expect(nextVolumeTitle('Chainsaw Man 3')).toBe('Chainsaw Man 4');
    expect(nextVolumeTitle('One Piece Tomo 12')).toBe('One Piece Tomo 13');
    expect(nextVolumeTitle('Naruto #9')).toBe('Naruto #10');
  });

  it('respeta lo que va después del número', () => {
    expect(nextVolumeTitle('Berserk 5 (Edición Maximum)')).toBe('Berserk 6 (Edición Maximum)');
  });

  it('conserva los ceros a la izquierda', () => {
    expect(nextVolumeTitle('Vagabond Vol. 09')).toBe('Vagabond Vol. 10');
    expect(nextVolumeTitle('Akira 007')).toBe('Akira 008');
  });

  it('devuelve null sin número o con números largos como años', () => {
    expect(nextVolumeTitle('Cien años de soledad')).toBeNull();
    expect(nextVolumeTitle('1984')).toBeNull();
  });
});

describe('draftFromPrevious', () => {
  const previous: Item = {
    id: 'a',
    type: 'book',
    barcode: '9788419451378',
    title: 'Chainsaw Man 3',
    subtitle: null,
    creators: ['Tatsuki Fujimoto'],
    publisher: 'Ivrea',
    platform: null,
    releaseYear: 2023,
    pageCount: null,
    language: null,
    description: null,
    coverUrl: null,
    source: 'manual',
    sourceId: null,
    condition: null,
    notes: null,
    createdAt: '2026-12-09T00:00:00.000Z',
    updatedAt: '2026-12-09T00:00:00.000Z',
    deletedAt: null,
  };

  it('propone el siguiente tomo con el mismo autor y editorial', () => {
    expect(draftFromPrevious(previous)).toEqual({
      title: 'Chainsaw Man 4',
      author: 'Tatsuki Fujimoto',
      publisher: 'Ivrea',
    });
  });

  it('deja el título vacío si el anterior no tenía número de tomo', () => {
    expect(draftFromPrevious({ ...previous, title: 'Antología', publisher: null })).toEqual({
      title: '',
      author: 'Tatsuki Fujimoto',
      publisher: '',
    });
  });
});
