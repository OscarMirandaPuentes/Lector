import { makeItem } from '@/lib/__fixtures__/item';
import type { NewItemInput } from '@/lib/types';

import { planImport } from './plan';

const entry = (overrides: Partial<NewItemInput> = {}): NewItemInput => ({
  type: 'game',
  barcode: null,
  title: 'Dark Souls III',
  platforms: ['steam'],
  source: 'steam',
  sourceId: '374320',
  progress: 100,
  ...overrides,
});
const steamItem = makeItem({ type: 'game', title: 'DARK SOULS III', source: 'steam', sourceId: '374320', platforms: ['steam'] });

describe('planImport', () => {
  it('adds new entries and updates only the playtime of known ones', () => {
    const known = { ...steamItem, progress: 60, rating: 90, coverUrl: 'x' };
    const added = entry({ title: 'Hades', sourceId: '1145360' });
    expect(planImport([known], [entry({ coverUrl: 'y' }), added])).toEqual({
      add: [added],
      update: [{ item: known, patch: { progress: 100 } }],
      unchanged: 0,
      deleted: 0,
    });
  });

  it('never lowers the playtime and fills in a missing cover', () => {
    const known = { ...steamItem, progress: 200 };
    expect(planImport([known], [entry()])).toMatchObject({ add: [], update: [], unchanged: 1 });
    expect(planImport([known], [entry({ coverUrl: 'y' })]).update).toEqual([{ item: known, patch: { coverUrl: 'y' } }]);
  });

  it('adds the Steam mark to the same title from another source, instead of a second item', () => {
    const manual = makeItem({ type: 'game', title: 'Dark Souls\u2122 III', progress: 200, platforms: ['playstation'] });
    const plan = planImport([manual], [entry()]);
    expect(plan.add).toEqual([]);
    expect(plan.update).toEqual([{ item: manual, patch: { steamAppId: '374320', platforms: ['steam', 'playstation'] } }]);

    const notOwned = { ...manual, platforms: [], owned: false };
    expect(planImport([notOwned], [entry()]).update[0].patch).toMatchObject({ platforms: ['steam'], owned: true });
  });

  it('links a game shared by the family without the Steam mark, and marks it if the user buys it later', () => {
    const shared = entry({ platforms: [], platform: 'Steam Family', owned: false });
    const manual = makeItem({ type: 'game', title: 'Dark Souls III', progress: 100 });
    expect(planImport([manual], [shared]).update[0].patch).toEqual({ steamAppId: '374320', platform: 'Steam Family' });
    // What the user chose stays.
    const onConsole = { ...manual, platforms: ['playstation' as const] };
    expect(planImport([onConsole], [shared]).update[0].patch).toEqual({ steamAppId: '374320' });
    // Clearing the text later is respected.
    const linked = { ...manual, steamAppId: '374320' };
    expect(planImport([linked], [shared]).unchanged).toBe(1);
    const labeled = { ...linked, platform: 'Steam Family', owned: false };
    expect(planImport([labeled], [entry()]).update[0].patch).toEqual({ platforms: ['steam'], owned: true, platform: null });
  });

  it('keeps two games of the same store with the same title apart', () => {
    const old = makeItem({ type: 'game', title: 'FINAL FANTASY VII', source: 'steam', sourceId: '39140', platforms: ['steam'] });
    expect(planImport([old], [entry({ title: 'FINAL FANTASY VII', sourceId: '3837340' })]).add).toHaveLength(1);
  });

  it('updates the achievements only when the store sends them', () => {
    const known = { ...steamItem, progress: 100, achievements: 5, achievementsTotal: 43 };
    const counts = { achievements: 6, achievementsTotal: 43 };
    expect(planImport([known], [entry(counts)]).update).toEqual([{ item: known, patch: counts }]);
    expect(planImport([known], [entry({ achievements: 5, achievementsTotal: 43 })]).unchanged).toBe(1);
    expect(planImport([known], [entry()]).unchanged).toBe(1);
  });

  it('remembers the Steam app of a game from another source, even if its title changes later', () => {
    const manual = makeItem({ type: 'game', title: 'Dark Souls III', progress: 100, platforms: ['steam'] });
    expect(planImport([manual], [entry()]).update).toEqual([{ item: manual, patch: { steamAppId: '374320' } }]);
    const renamed = { ...manual, title: 'DS3', steamAppId: '374320' };
    expect(planImport([renamed], [entry()])).toMatchObject({ add: [], update: [], unchanged: 1 });
  });

  it('does not add again what the user deleted', () => {
    const deleted = { ...steamItem, deletedAt: '2026-12-01T00:00:00.000Z' };
    expect(planImport([deleted], [entry()])).toEqual({ add: [], update: [], unchanged: 0, deleted: 1 });
  });
});
