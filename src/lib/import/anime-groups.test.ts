import { openMigrated } from '@/lib/__fixtures__/database';
import { getItemById, insertItem, listGroup, updateItem } from '@/lib/db/items';
import { separatePatch } from '@/lib/groups';
import { HttpError } from '@/lib/http';
import type { AnimeLinks } from '@/lib/lookup/anilist';

import { findAnimeRoots, groupAnime, proposeGroups } from './anime-groups';
import { planGroups } from './group-proposal';

jest.mock('expo-crypto', () => {
  let next = 0;
  return { randomUUID: () => `id-${++next}` };
});
jest.mock('expo-secure-store', () => ({}));

// Real chain of Ranma 1/2 (2024), another anime without relatives and a loop.
const LINKS: AnimeLinks[] = [
  { id: '178533', title: 'Ranma 1/2 (2024)', prequelId: null },
  { id: '185731', title: 'Ranma 1/2 (2024) 2nd Season', prequelId: '178533' },
  { id: '209872', title: 'Ranma 1/2 (2024) 3rd Season', prequelId: '185731' },
  { id: '1', title: 'Cowboy Bebop', prequelId: null },
  { id: '8', title: 'Loop A', prequelId: '9' },
  { id: '9', title: 'Loop B', prequelId: '8' },
  { id: '5', title: 'Orphan', prequelId: '404' },
];
const fetchLinks = async (ids: string[]) => LINKS.filter((link) => ids.includes(link.id));
const anime = (sourceId: string) =>
  ({ type: 'anime', barcode: null, title: `Anime ${sourceId}`, source: 'anilist', sourceId }) as const;

describe('findAnimeRoots', () => {
  it('follows the prequels to the first entry, even through seasons that are not in the collection', async () => {
    const { roots, failure } = await findAnimeRoots(['209872', '178533', '1'], { fetchLinks });
    expect(failure).toBeNull();
    expect(roots.get('209872')).toEqual({
      id: '178533', title: 'Ranma 1/2 (2024)', path: ['209872', '185731', '178533'],
    });
    expect(roots.get('178533')?.id).toBe('178533');
    expect(roots.get('1')?.id).toBe('1');
  });

  it('stops at a missing prequel and does not hang on a loop', async () => {
    const { roots } = await findAnimeRoots(['5', '8', 'gone'], { fetchLinks });
    expect([...roots.keys()]).toEqual(['5']);
  });

  it('leaves out the chains cut by a failure', async () => {
    let calls = 0;
    const failing = async (ids: string[]) => {
      if (++calls > 1) throw new HttpError('server', 'busy', 429);
      return fetchLinks(ids);
    };
    const { roots, failure } = await findAnimeRoots(['1', '209872'], { fetchLinks: failing });
    expect(failure).toBe('busy');
    expect([...roots.keys()]).toEqual(['1']);
  });
});

describe('grouping the collection', () => {
  it('puts a new season with the ones already there, in any order', async () => {
    const db = await openMigrated();
    const third = await insertItem(db, anime('209872'));
    expect(await groupAnime(db, third, { fetchLinks })).toBeNull();
    const first = await insertItem(db, anime('178533'));
    expect(await groupAnime(db, first, { fetchLinks })).toBe('Ranma 1/2 (2024)');
    expect((await listGroup(db, 'anilist:178533')).map((item) => item.id).sort()).toEqual([first.id, third.id].sort());
  });

  it('leaves alone what the user separated', async () => {
    const db = await openMigrated();
    const first = await insertItem(db, anime('178533'));
    await updateItem(db, first.id, separatePatch(first));
    const second = await insertItem(db, anime('185731'));
    expect(await groupAnime(db, second, { fetchLinks })).toBeNull();
    expect((await getItemById(db, first.id))?.groupId).toBe(`own:${first.id}`);
  });

  it('puts a new season in the group that the user made or renamed', async () => {
    const db = await openMigrated();
    const first = await insertItem(db, anime('178533'));
    await updateItem(db, first.id, { groupId: 'manual:x', groupTitle: 'My Ranma' });
    const second = await insertItem(db, anime('185731'));
    expect(await groupAnime(db, second, { fetchLinks })).toBe('My Ranma');
    expect(await listGroup(db, 'manual:x')).toHaveLength(2);
  });

  it('separates the items of a rejected group', async () => {
    const db = await openMigrated();
    const items = [await insertItem(db, anime('178533')), await insertItem(db, anime('185731')), await insertItem(db, anime('1'))];
    const { roots } = await findAnimeRoots(items.map((item) => item.sourceId ?? ''), { fetchLinks });
    const proposal = proposeGroups(items, roots);
    expect(proposal.groups.map((group) => group.items.length)).toEqual([2]);
    const ids = planGroups(proposal, new Set(['anilist:178533'])).update.map(({ patch }) => patch.groupId);
    expect(ids).toEqual([`own:${items[0].id}`, `own:${items[1].id}`, 'anilist:1']);
  });
});
