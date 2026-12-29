import { HttpError } from '@/lib/http';

import { fetchAchievementCounts, fetchSharedCounts, mergeAchievements, parseAchievementCounts } from './steam-achievements';

// The game list is a real response, shortened. The player list follows Steam's documentation.
const game = {
  response: {
    achievements: [
      { internal_name: 'ACH.RIDE', localized_name: 'Wake Up Call', localized_desc: 'Survive the manual override', icon: 'RIDE.jpg', icon_gray: 'RIDE_BW.jpg', hidden: false, player_percent_unlocked: '73.9' },
      { internal_name: 'ACH.WAKE_UP', localized_name: 'You Monster', localized_desc: 'Reunite with GLaDOS', icon: 'WAKE_UP.jpg', icon_gray: 'WAKE_UP_BW.jpg', hidden: false, player_percent_unlocked: '64.6' },
    ],
  },
};
const player = {
  playerstats: {
    achievements: [
      { apiname: 'ACH.RIDE', achieved: 0, unlocktime: 0, name: 'Wake Up Call', description: '' },
      { apiname: 'ACH.OLD', achieved: 1, unlocktime: 0 },
      { apiname: 'ACH.WAKE_UP', achieved: 1, unlocktime: 1303430400, name: 'You Monster', description: 'Reunite with GLaDOS' },
    ],
  },
};

describe('achievement totals', () => {
  it('reads a missing count as 0 and leaves out games without achievements', () => {
    const counts = parseAchievementCounts({
      response: { achievement_progress: [{ appid: 620, unlocked: 12, total: 51 }, { appid: 70, total: 5 }, { appid: 10 }] },
    });
    expect([...counts]).toEqual([
      ['620', { achievements: 12, achievementsTotal: 51 }],
      ['70', { achievements: 0, achievementsTotal: 5 }],
    ]);
    expect(parseAchievementCounts({ response: {} }).size).toBe(0);
  });

  it('asks in groups of 100 and keeps what it has if one fails', async () => {
    const bodies: string[] = [];
    const fetcher = async <T,>(_url: string, options?: { body?: string }): Promise<T> => {
      bodies.push(decodeURIComponent(options?.body ?? ''));
      if (bodies.length === 2) throw new HttpError('server', 'down', 500);
      return { response: { achievement_progress: [{ appid: 1, unlocked: 1, total: 2 }] } } as T;
    };
    const ids = Array.from({ length: 250 }, (_, index) => String(index + 1));
    const { counts, complete } = await fetchAchievementCounts('7', 'k', ids, fetcher);
    expect(counts.size).toBe(1);
    expect(complete).toBe(false);
    expect(bodies).toHaveLength(2);
    expect(JSON.parse(bodies[0].replace('input_json=', '')).appids).toHaveLength(100);
  });
});

describe('fetchSharedCounts', () => {
  const answer = (failures: Record<string, number>) => async <T,>(url: string): Promise<T> => {
    const appId = new URL(url).searchParams.get('appid') ?? '';
    if (failures[appId]) throw new HttpError('server', 'down', failures[appId]);
    return { playerstats: { achievements: [{ apiname: 'A', achieved: 1 }, { apiname: 'B', achieved: 0 }] } } as T;
  };

  it('counts game by game and accepts the ones without achievements', async () => {
    const { counts, complete } = await fetchSharedCounts('7', 'k', ['1', '2', '3'], answer({ '2': 400 }));
    expect([...counts.keys()].sort()).toEqual(['1', '3']);
    expect(counts.get('1')).toEqual({ achievements: 1, achievementsTotal: 2 });
    expect(complete).toBe(true);
  });

  it('keeps what it has and stops if Steam fails', async () => {
    const ids = Array.from({ length: 20 }, (_, index) => String(index + 1));
    const { counts, complete } = await fetchSharedCounts('7', 'k', ids, answer({ '3': 500 }));
    expect(counts.size).toBe(5);
    expect(complete).toBe(false);
  });
});

describe('mergeAchievements', () => {
  it('puts the unlocked ones first and adds icons and rarity', () => {
    const list = mergeAchievements('620', player, game);
    expect(list.map((entry) => entry.id)).toEqual(['ACH.WAKE_UP', 'ACH.OLD', 'ACH.RIDE']);
    expect(list[0]).toMatchObject({ unlockedAt: '2011-04-22T00:00:00.000Z', rarity: 64.6 });
    expect(list[0].iconUrl).toMatch(/\/620\/WAKE_UP\.jpg$/);
    expect(list[1]).toMatchObject({ name: 'ACH.OLD', unlocked: true, unlockedAt: null, iconUrl: null, rarity: null });
    expect(list[2]).toMatchObject({ description: 'Survive the manual override', unlocked: false });
    expect(list[2].iconUrl).toMatch(/RIDE_BW\.jpg$/);
  });

  it('works without the game list', () => {
    expect(mergeAchievements('620', player, null)).toHaveLength(3);
    expect(mergeAchievements('620', {}, game)).toEqual([]);
  });
});
