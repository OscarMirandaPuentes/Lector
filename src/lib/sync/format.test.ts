import type { Item } from '@/lib/types';

import { buildExport, ExportFormatError, parseExport } from './format';

const item: Item = {
  id: '6f1c1f4e-2d7a-4d43-9f43-8f3c2b1a0e11',
  type: 'book',
  barcode: '9780307474728',
  title: 'Cien años de soledad',
  subtitle: null,
  creators: ['Gabriel García Márquez'],
  publisher: 'Vintage Español',
  platform: null,
  releaseYear: 2009,
  pageCount: 494,
  language: 'es',
  description: null,
  coverUrl: 'https://covers.openlibrary.org/b/isbn/9780307474728-L.jpg?default=false',
  source: 'open_library',
  sourceId: 'OL23961914M',
  condition: 'used',
  notes: 'Regalo',
  createdAt: '2026-12-09T15:00:00.000Z',
  updatedAt: '2026-12-09T15:00:00.000Z',
  deletedAt: null,
};

describe('buildExport / parseExport', () => {
  it('ida y vuelta sin pérdida de datos', () => {
    const file = buildExport([item], new Date('2026-12-09T16:00:00.000Z'));
    expect(file).toMatchObject({ app: 'lector', schemaVersion: 1, exportedAt: '2026-12-09T16:00:00.000Z' });
    expect(parseExport(JSON.stringify(file))).toEqual([item]);
  });

  it('rechaza archivos que no son JSON o no son de Lector', () => {
    expect(() => parseExport('no es json')).toThrow(ExportFormatError);
    expect(() => parseExport(JSON.stringify({ items: [] }))).toThrow('no es una exportación de Lector');
  });

  it('rechaza versiones de archivo desconocidas', () => {
    const file = { ...buildExport([item]), schemaVersion: 99 };
    expect(() => parseExport(JSON.stringify(file))).toThrow('Versión de archivo no compatible');
  });

  it('rechaza registros sin campos obligatorios', () => {
    const file = buildExport([{ ...item, title: '' }]);
    expect(() => parseExport(JSON.stringify(file))).toThrow('registros incompletos');
  });
});
