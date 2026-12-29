import { openMigrated } from '@/lib/__fixtures__/database';
import { exportAllItems, getItemById, insertItem, softDeleteItem } from '@/lib/db/items';
import { HttpError } from '@/lib/http';

import { refreshSteam } from './steam-refresh';

jest.mock('expo-crypto', () => {
  let next = 0;
  return { randomUUID: () => `id-${++next}` };
});
jest.mock('@/lib/credentials', () => ({
  getCredentials: async () => ({ steam_key: 'k', steam_profile: '76561197960287930' }),
}));

const now = new Date('2026-12-29T12:00:00.000Z');
const LIBRARY = {
  response: {
    game_count: 5,
    games: [
      { appid: 1, name: 'Hades', playtime_forever: 300, playtime_2weeks: 120, rtime_last_played: 100 },
      { appid: 2, name: 'Portal 2', playtime_forever: 900 },
      { appid: 3, name: 'Celeste', playtime_forever: 60, playtime_2weeks: 60, rtime_last_played: 200 },
      { appid: 4, name: 'Balatro', playtime_forever: 40, playtime_2weeks: 40, rtime_last_played: 50 },
      { appid: 5, name: 'Old game', playtime_forever: 500 },
    ],
  },
};

// Answers like Steam and remembers for which games the achievements were asked.
function steam(library: unknown = LIBRARY) {
  const asked: number[] = [];
  const fetcher = async <T,>(url: string, options?: { body?: string }): Promise<T> => {
    if (url.includes('GetOwnedGames')) return library as T;
    const input = JSON.parse(decodeURIComponent((options?.body ?? '').replace('input_json=', ''))) as { appids: number[] };
    asked.push(...input.appids);
    return {
      response: { achievement_progress: input.appids.map((appid) => ({ appid, unlocked: 7, total: 49 })) },
    } as T;
  };
  return { fetcher, asked };
}

const game = (title: string, extra: object) => ({ type: 'game', barcode: null, title, source: 'steam', ...extra }) as const;

describe('refreshSteam', () => {
  it('only changes the hours and achievements of the games linked to Steam', async () => {
    const db = await openMigrated();
    const hades = await insertItem(
      db,
      game('Hades', { sourceId: '1', progress: 100, status: 'paused', rating: 90, notes: 'Mine', platforms: ['playstation'] }),
    );
    // From another source, but linked, and with more hours than Steam knows.
    const portal = await insertItem(db, game('Portal 2', { source: 'igdb', sourceId: '72', steamAppId: '2', progress: 5000 }));
    // Same title as a Steam game, but never linked: the import with review decides.
    const celeste = await insertItem(db, game('Celeste', { source: 'manual', sourceId: null, progress: 10 }));
    const { fetcher, asked } = steam();

    const result = await refreshSteam(db, { fetcher, now });

    expect(result).toEqual({
      ok: true,
      refresh: { at: now.toISOString(), recentAppIds: ['3', '1', '4'] },
      updated: 1,
      missing: ['Celeste', 'Balatro'],
    });
    const after = await getItemById(db, hades.id);
    expect(after).toEqual({ ...hades, progress: 300, achievements: 7, achievementsTotal: 49, updatedAt: after?.updatedAt });
    expect(await getItemById(db, portal.id)).toEqual(portal);
    expect(await getItemById(db, celeste.id)).toEqual(celeste);
    expect(await exportAllItems(db)).toHaveLength(3);
    expect(asked).toEqual([1]);
  });

  it('catches the hours of an older session', async () => {
    const db = await openMigrated();
    const old = await insertItem(db, game('Old game', { sourceId: '5', progress: 200 }));
    const { fetcher, asked } = steam();
    expect(await refreshSteam(db, { fetcher, now })).toMatchObject({ ok: true, updated: 1 });
    expect((await getItemById(db, old.id))?.progress).toBe(500);
    expect(asked).toEqual([5]);
  });

  it('does not report as missing a game that the user deleted', async () => {
    const db = await openMigrated();
    const deleted = await insertItem(db, game('Balatro', { sourceId: '4' }));
    await softDeleteItem(db, deleted.id);
    const result = await refreshSteam(db, { fetcher: steam().fetcher, now });
    expect(result).toMatchObject({ updated: 0, missing: ['Celeste', 'Hades'] });
    expect((await getItemById(db, deleted.id))?.progress).toBeNull();
  });

  it('explains why it could not update', async () => {
    const db = await openMigrated();
    expect(await refreshSteam(db, { fetcher: steam({ response: {} }).fetcher })).toEqual({ ok: false, reason: 'private' });
    const offline = async () => {
      throw new HttpError('network', 'down');
    };
    expect(await refreshSteam(db, { fetcher: offline })).toEqual({ ok: false, reason: 'network' });
  });
});
