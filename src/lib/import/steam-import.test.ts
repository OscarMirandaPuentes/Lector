import { openMigrated } from '@/lib/__fixtures__/database';
import { applyImport, getItemById, insertItem, listItems } from '@/lib/db/items';
import { HttpError } from '@/lib/http';

import { prepareSteamImport } from './steam-import';
import { refreshSteam } from './steam-refresh';

jest.mock('expo-crypto', () => {
  let next = 0;
  return { randomUUID: () => `id-${++next}` };
});
jest.mock('@/lib/credentials', () => ({
  getCredentials: async () => ({ steam_key: 'k', steam_profile: '76561197960287930' }),
}));

// Answers like Steam did with the real account: the quick totals reject a game that is only shared.
function steam(sekiroMinutes: number, unlocked: number) {
  return async <T,>(url: string, options?: { body?: string }): Promise<T> => {
    if (url.includes('GetOwnedGames')) {
      const shared = [
        { appid: 814380, name: 'Sekiro\u2122: Shadows Die Twice', playtime_forever: sekiroMinutes, family_shared: true },
        { appid: 1145360, name: 'Hades', playtime_forever: 1332, family_shared: true },
      ];
      const games = [{ appid: 620, name: 'Portal 2', playtime_forever: 60 }, ...(url.includes('include_family_licenses=1') ? shared : [])];
      return { response: { game_count: games.length, games } } as T;
    }
    if (url.includes('GetAchievementsProgress')) {
      const { appids } = JSON.parse(decodeURIComponent((options?.body ?? '').replace('input_json=', ''))) as { appids: number[] };
      if (appids.some((appid) => appid !== 620)) throw new HttpError('server', 'unauthorized', 401);
      return { response: { achievement_progress: [{ appid: 620, unlocked: 1, total: 51 }] } } as T;
    }
    if (url.includes('GetPlayerAchievements')) {
      const achievements = Array.from({ length: 34 }, (_, index) => ({ apiname: String(index), achieved: index < unlocked ? 1 : 0 }));
      return { playerstats: { achievements } } as T;
    }
    const assets = { asset_url_format: 'steam/apps/814380/${FILENAME}', library_capsule: 'cover.jpg' };
    return { response: { store_items: [{ appid: 814380, assets }] } } as T;
  };
}

it('updates a shared game that was added by hand, and Home keeps it up to date', async () => {
  const db = await openMigrated();
  const sekiro = await insertItem(db, {
    type: 'game', barcode: null, title: 'Sekiro: Shadows Die Twice', source: 'manual', status: 'completed', rating: 100, notes: 'Mine',
  });
  // A different game with a similar title is not touched.
  const sequel = await insertItem(db, { type: 'game', barcode: null, title: 'Hades II', source: 'manual', status: 'planned' });

  const result = await prepareSteamImport(db, steam(1824, 33));
  if (!result.ok) throw new Error(result.reason);
  expect(result.achievementsComplete).toBe(true);
  expect(result.plan.add.map((game) => game.title)).toEqual(['Portal 2', 'Hades']);
  await applyImport(db, result.plan);

  const linked = {
    progress: 1824, achievements: 33, achievementsTotal: 34, steamAppId: '814380', platform: 'Steam Family',
    status: 'completed', rating: 100, notes: 'Mine', title: 'Sekiro: Shadows Die Twice',
  };
  expect(await getItemById(db, sekiro.id)).toMatchObject(linked);
  expect((await getItemById(db, sekiro.id))?.coverUrl).toContain('/814380/cover.jpg');
  expect(await getItemById(db, sequel.id)).toEqual(sequel);
  expect(await listItems(db, { type: 'game' })).toHaveLength(4);

  expect(await refreshSteam(db, { fetcher: steam(1900, 34) })).toMatchObject({ ok: true, updated: 1 });
  expect(await getItemById(db, sekiro.id)).toMatchObject({ ...linked, progress: 1900, achievements: 34 });
});
