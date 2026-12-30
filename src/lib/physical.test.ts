import { makeItem } from '@/lib/__fixtures__/item';

import { cleanPhysical, commonFormats, physicalLabel, physicalUpdates, sharedFormats, toggledFormat, togglePhysical } from './physical';

const dune = makeItem({ id: 'dune', title: 'Dune' });
const alien = makeItem({ id: 'alien', type: 'movie', title: 'Alien', owned: false });
const dark = makeItem({ id: 'dark', type: 'series', title: 'Dark', owned: false });
const vagabond = makeItem({ id: 'vagabond', type: 'manga', title: 'Vagabond' });
const hades = makeItem({ id: 'hades', type: 'game', title: 'Hades' });

describe('formats of an item', () => {
  it('keeps a fixed order and drops what the type cannot have', () => {
    expect(cleanPhysical('movie', ['4k', 'dvd', 'dvd', 'disc', 3])).toEqual(['dvd', '4k']);
    expect(cleanPhysical('manga', ['paperback'])).toEqual([]);
    expect(cleanPhysical('book', ['print'])).toEqual(['print']);
    expect(cleanPhysical('book', ['print', 'hardcover'])).toEqual(['hardcover']);
  });

  it('replaces "Printed" when the user says which cover it is', () => {
    expect(toggledFormat('book', ['print'], 'paperback')).toEqual(['paperback']);
    expect(toggledFormat('book', ['paperback'], 'hardcover')).toEqual(['paperback', 'hardcover']);
    expect(toggledFormat('book', ['paperback', 'hardcover'], 'print')).toEqual(['print']);
    expect(toggledFormat('book', ['paperback'], 'paperback')).toEqual([]);
  });

  it('marks an item as owned, and does not change it back when the last format is removed', () => {
    expect(togglePhysical(alien, 'bluray')).toEqual({ physical: ['bluray'], owned: true });
    expect(togglePhysical({ ...alien, physical: ['bluray'] }, 'bluray')).toEqual({ physical: [] });
  });

  it('is written in one line', () => {
    expect(physicalLabel([])).toBeNull();
    expect(physicalLabel(['dvd', 'bluray'])).toBe('DVD, Blu-ray');
  });
});

describe('formats of several items', () => {
  it('offers only the ones that all of them can have, without looking at the manga', () => {
    expect(sharedFormats([alien, dark])).toEqual(['dvd', 'bluray', '4k']);
    expect(sharedFormats([vagabond, dune])).toEqual(['print', 'paperback', 'hardcover']);
    expect(sharedFormats([alien, hades])).toEqual([]);
    expect(sharedFormats([vagabond])).toEqual([]);
    expect(sharedFormats([])).toEqual([]);
  });

  it('knows the ones that all of them have', () => {
    const items = [vagabond, { ...alien, physical: ['dvd' as const, 'bluray' as const] }, { ...dark, physical: ['bluray' as const] }];
    expect(commonFormats(items)).toEqual(['bluray']);
    expect(commonFormats([alien])).toEqual([]);
  });

  it('adds and removes only what the user changed', () => {
    const owned = { ...alien, physical: ['dvd' as const, 'bluray' as const] };
    const other = { ...dark, physical: ['bluray' as const] };
    expect(physicalUpdates([vagabond, owned, other], ['bluray'], ['4k'])).toEqual([
      { item: owned, patch: { physical: ['dvd', '4k'], owned: true } },
      { item: other, patch: { physical: ['4k'], owned: true } },
    ]);
    expect(physicalUpdates([owned, other], ['bluray'], [])).toEqual([
      { item: owned, patch: { physical: ['dvd'], owned: true } },
      { item: other, patch: { physical: [] } },
    ]);
  });

  it('does not lose a known cover, and leaves out what does not change', () => {
    const scanned = { ...dune, physical: ['print' as const] };
    const paperback = { ...dune, id: 'b', physical: ['paperback' as const] };
    expect(physicalUpdates([scanned, paperback], [], ['print'])).toEqual([]);
    expect(physicalUpdates([scanned, paperback], [], ['paperback'])).toEqual([{ item: scanned, patch: { physical: ['paperback'], owned: true } }]);
  });
});
