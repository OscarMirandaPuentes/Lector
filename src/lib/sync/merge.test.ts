import type { Item } from '@/lib/types';

import { planMerge } from './merge';

function makeItem(overrides: Partial<Item> & Pick<Item, 'id'>): Item {
  return {
    type: 'book',
    barcode: null,
    title: 'Libro',
    subtitle: null,
    creators: [],
    publisher: null,
    platform: null,
    releaseYear: null,
    pageCount: null,
    language: null,
    description: null,
    coverUrl: null,
    source: 'manual',
    sourceId: null,
    condition: null,
    notes: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    deletedAt: null,
    ...overrides,
  };
}

describe('planMerge', () => {
  it('inserta los registros que no existen localmente', () => {
    const incoming = [makeItem({ id: 'a' })];
    expect(planMerge([], incoming).operations).toEqual([{ kind: 'insert', item: incoming[0] }]);
  });

  it('actualiza solo si la versión entrante es más reciente', () => {
    const local = [
      makeItem({ id: 'a', updatedAt: '2026-01-02T00:00:00.000Z' }),
      makeItem({ id: 'b', updatedAt: '2026-01-02T00:00:00.000Z' }),
    ];
    const incoming = [
      makeItem({ id: 'a', title: 'Nuevo', updatedAt: '2026-01-03T00:00:00.000Z' }),
      makeItem({ id: 'b', title: 'Viejo', updatedAt: '2026-01-01T00:00:00.000Z' }),
    ];
    const plan = planMerge(local, incoming);
    expect(plan.operations).toEqual([{ kind: 'update', item: incoming[0] }]);
  });

  it('a igualdad de fecha se queda la versión local', () => {
    const local = [makeItem({ id: 'a', title: 'Local' })];
    const incoming = [makeItem({ id: 'a', title: 'Entrante' })];
    expect(planMerge(local, incoming).operations).toEqual([]);
  });

  it('propaga un borrado lógico más reciente', () => {
    const local = [makeItem({ id: 'a' })];
    const deleted = makeItem({ id: 'a', deletedAt: '2026-01-05T00:00:00.000Z', updatedAt: '2026-01-05T00:00:00.000Z' });
    expect(planMerge(local, [deleted]).operations).toEqual([{ kind: 'update', item: deleted }]);
  });

  it('no revive un registro borrado localmente con una versión más vieja', () => {
    const local = [makeItem({ id: 'a', deletedAt: '2026-01-05T00:00:00.000Z', updatedAt: '2026-01-05T00:00:00.000Z' })];
    const incoming = [makeItem({ id: 'a', updatedAt: '2026-01-02T00:00:00.000Z' })];
    expect(planMerge(local, incoming).operations).toEqual([]);
  });

  it('omite un registro activo con un código de barras que ya tiene otro registro activo', () => {
    const local = [makeItem({ id: 'a', barcode: '9780307474728' })];
    const incoming = [makeItem({ id: 'b', barcode: '9780307474728' })];
    const plan = planMerge(local, incoming);
    expect(plan.operations).toEqual([]);
    expect(plan.skipped).toEqual(incoming);
  });

  it('permite reutilizar un código liberado por un borrado anterior en el mismo archivo', () => {
    const local = [makeItem({ id: 'a', barcode: '9780307474728' })];
    const deletedA = makeItem({
      id: 'a',
      barcode: '9780307474728',
      deletedAt: '2026-01-05T00:00:00.000Z',
      updatedAt: '2026-01-05T00:00:00.000Z',
    });
    const newB = makeItem({ id: 'b', barcode: '9780307474728' });
    const plan = planMerge(local, [deletedA, newB]);
    expect(plan.operations).toEqual([
      { kind: 'update', item: deletedA },
      { kind: 'insert', item: newB },
    ]);
  });
});
