import { makeItem } from '@/lib/__fixtures__/item';
import { buildEntries } from '@/lib/groups';

import { areSimilarTitles, draftGroup, planManualGroup, suggestGroupName } from './manual-groups';

describe('areSimilarTitles', () => {
  it('finds the parts of the same series', () => {
    for (const [a, b] of [
      ['Dark Souls', 'DARK SOULS\u2122 III'],
      ['The Matrix', 'Matrix Reloaded'],
      ['Alien', 'Alien: Covenant'],
      ['Harry Potter and the Chamber of Secrets', 'Harry Potter and the Goblet of Fire'],
      ['Star Wars: Episode IV - A New Hope', 'Star Wars: Episode V'],
      ['Ranma 1/2 (2024)', 'Ranma 1/2 (OVA)'],
      ['1917', '1917'],
    ]) {
      expect([a, b, areSimilarTitles(a, b)]).toEqual([a, b, true]);
    }
  });

  it('does not join titles that only share common words', () => {
    for (const [a, b] of [
      ['The Last of Us', 'The Last Kingdom'],
      ['The Witcher', 'The Matrix'],
      ['God of War', 'God Eater'],
      ['1917', '1984'],
      ['', 'Alien'],
    ]) {
      expect([a, b, areSimilarTitles(a, b)]).toEqual([a, b, false]);
    }
  });
});

describe('suggestGroupName', () => {
  it('uses the start that the titles share, as it is written', () => {
    expect(suggestGroupName(['Ranma 1/2 (2024)', 'Ranma 1/2 (2024) 2nd Season'])).toBe('Ranma 1/2 (2024)');
    expect(suggestGroupName(['Star Wars: Episode IV', 'Star Wars: Episode V'])).toBe('Star Wars');
    expect(suggestGroupName(['Harry Potter and the Chamber of Secrets', 'Harry Potter and the Goblet of Fire'])).toBe('Harry Potter');
    expect(suggestGroupName(['The Lord of the Rings: The Two Towers', 'The Lord of the Rings: The Return'])).toBe('The Lord of the Rings');
    expect(suggestGroupName(['Batman Begins', 'The Dark Knight'])).toBe('Batman Begins');
    expect(suggestGroupName([])).toBe('');
  });
});

const film = (id: string, overrides = {}) => makeItem({ id, type: 'movie', title: `Alien ${id}`, ...overrides });

describe('draftGroup', () => {
  it('takes the whole groups of the chosen items and offers similar titles', () => {
    const [a, b, c] = [film('1', { groupId: 'g' }), film('2', { groupId: 'g' }), film('3')];
    const draft = draftGroup([c, b, a, film('4', { title: 'Heat' })], new Set(['1']));
    expect(draft.members.map((item) => item.id)).toEqual(['1', '2']);
    expect(draft.similar.map((item) => item.id)).toEqual(['3']);
  });
});

describe('planManualGroup', () => {
  const save = (draft: Parameters<typeof planManualGroup>[0], ids: string[]) =>
    planManualGroup(draft, new Set(ids), 'Alien', 'manual:new');

  it('creates a group that the Collection shows as one entry', () => {
    const items = [film('1'), film('2'), film('3')];
    const { groupId, plan } = save({ members: items.slice(0, 1), similar: items.slice(1) }, ['1', '2']);
    expect(groupId).toBe('manual:new');
    expect(plan.update.map(({ item }) => item.id)).toEqual(['1', '2']);
    const saved = items.map((item) => ({ ...item, ...plan.update.find((change) => change.item.id === item.id)?.patch }));
    expect(buildEntries(saved)).toMatchObject([{ kind: 'group', group: { title: 'Alien' } }, { kind: 'item' }]);
  });

  it('keeps the AniList group when others join it, so new seasons still find it', () => {
    const members = [
      film('1', { groupId: 'manual:old' }), film('2', { groupId: 'manual:old' }), film('3', { groupId: 'anilist:5' }),
    ];
    expect(save({ members, similar: [] }, ['1', '2', '3']).groupId).toBe('anilist:5');
  });

  it('never takes over the group of a similar item', () => {
    const { groupId, plan } = save({ members: [film('1')], similar: [film('2', { groupId: 'other' })] }, ['1', '2']);
    expect(groupId).toBe('manual:new');
    expect(plan.update).toHaveLength(2);
  });

  it('accepts a manga with its volumes, and numbers them', () => {
    const manga = film('m', { type: 'manga', title: 'Vagabond', groupId: 'g', groupTitle: 'Alien' });
    const volumes = [film('1', { type: 'book', title: 'Vagabond 1', groupId: 'g', groupTitle: 'Alien' }), film('2', { type: 'book', title: 'Vagabond 2' })];
    const { plan } = save({ members: [manga, volumes[0]], similar: [volumes[1]] }, ['m', '1', '2']);
    expect(plan.update.map(({ item, patch }) => [item.id, patch.volume])).toEqual([['1', 1], ['2', 2]]);
  });

  it('takes out the unchecked members, and an anime is not grouped again by itself', () => {
    const anime = { type: 'anime', source: 'anilist', sourceId: '7', groupId: 'g', groupTitle: 'Alien' };
    const members = [film('1', anime), film('2', anime), film('3', anime)];
    expect(save({ members, similar: [] }, ['1', '2']).plan.update).toEqual([
      { item: members[2], patch: { groupId: 'own:3', groupTitle: null, groupOrder: null, groupCoverUrl: null } },
    ]);
  });

  it('undoes the group when fewer than two items are left', () => {
    const members = [film('1', { groupId: 'g' }), film('2', { groupId: 'g' })];
    const { groupId, plan } = save({ members, similar: [] }, ['1']);
    expect(groupId).toBeNull();
    const none = { groupId: null, groupTitle: null, groupOrder: null, groupCoverUrl: null };
    expect(plan.update.map(({ patch }) => patch)).toEqual([none, none]);
  });

  it('gives the cover of the group to the ones that join, and forgets their old place', () => {
    const own = { groupId: 'g', groupTitle: 'Alien', groupOrder: 1, groupCoverUrl: 'g.jpg' };
    const members = [film('1', own), film('2', { ...own, groupOrder: 2 })];
    const similar = [film('3', { groupId: 'other', groupTitle: 'Other', groupOrder: 1, groupCoverUrl: 'other.jpg' })];
    expect(save({ members, similar }, ['1', '2', '3']).plan.update).toEqual([
      { item: similar[0], patch: { groupId: 'g', groupTitle: 'Alien', groupOrder: null, groupCoverUrl: 'g.jpg' } },
    ]);
  });
});
