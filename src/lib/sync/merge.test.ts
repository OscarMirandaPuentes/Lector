import { makeItem } from '@/lib/__fixtures__/item';

import { planMerge } from './merge';

describe('planMerge', () => {
  it('inserts items that do not exist locally', () => {
    const incoming = [makeItem({ id: 'a' })];
    expect(planMerge([], incoming).operations).toEqual([{ kind: 'insert', item: incoming[0] }]);
  });

  it('updates only if the incoming version is newer', () => {
    const local = [
      makeItem({ id: 'a', updatedAt: '2026-01-02T00:00:00.000Z' }),
      makeItem({ id: 'b', updatedAt: '2026-01-02T00:00:00.000Z' }),
    ];
    const incoming = [
      makeItem({ id: 'a', title: 'New', updatedAt: '2026-01-03T00:00:00.000Z' }),
      makeItem({ id: 'b', title: 'Old', updatedAt: '2026-01-01T00:00:00.000Z' }),
    ];
    const plan = planMerge(local, incoming);
    expect(plan.operations).toEqual([{ kind: 'update', item: incoming[0] }]);
  });

  it('keeps the local version when dates are equal', () => {
    const local = [makeItem({ id: 'a', title: 'Local' })];
    const incoming = [makeItem({ id: 'a', title: 'Incoming' })];
    expect(planMerge(local, incoming).operations).toEqual([]);
  });

  it('propagates a newer soft delete', () => {
    const local = [makeItem({ id: 'a' })];
    const deleted = makeItem({ id: 'a', deletedAt: '2026-01-05T00:00:00.000Z', updatedAt: '2026-01-05T00:00:00.000Z' });
    expect(planMerge(local, [deleted]).operations).toEqual([{ kind: 'update', item: deleted }]);
  });

  it('does not revive a locally deleted item with an older version', () => {
    const local = [makeItem({ id: 'a', deletedAt: '2026-01-05T00:00:00.000Z', updatedAt: '2026-01-05T00:00:00.000Z' })];
    const incoming = [makeItem({ id: 'a', updatedAt: '2026-01-02T00:00:00.000Z' })];
    expect(planMerge(local, incoming).operations).toEqual([]);
  });

  it('skips an active item whose barcode already belongs to another active item', () => {
    const local = [makeItem({ id: 'a', barcode: '9780307474728' })];
    const incoming = [makeItem({ id: 'b', barcode: '9780307474728' })];
    const plan = planMerge(local, incoming);
    expect(plan.operations).toEqual([]);
    expect(plan.skipped).toEqual(incoming);
  });

  it('allows reusing a barcode freed by an earlier delete in the same file', () => {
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

  it('skips a second active item with the same source entry', () => {
    const local = [makeItem({ id: 'a', type: 'game', source: 'steam', sourceId: '620' })];
    const incoming = [makeItem({ id: 'b', type: 'game', source: 'steam', sourceId: '620' })];
    expect(planMerge(local, incoming)).toEqual({ operations: [], skipped: incoming });
  });

  it('accepts the same source id for a different type or source', () => {
    const local = [makeItem({ id: 'a', type: 'movie', source: 'tmdb', sourceId: '620' })];
    const incoming = [
      makeItem({ id: 'b', type: 'series', source: 'tmdb', sourceId: '620' }),
      makeItem({ id: 'c', type: 'game', source: 'steam', sourceId: '620' }),
    ];
    expect(planMerge(local, incoming).operations).toHaveLength(2);
  });
});
