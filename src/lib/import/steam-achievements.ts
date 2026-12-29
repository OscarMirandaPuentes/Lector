// Steam achievements. The totals of every game come with the Steam import; the list of one game
// is requested when the user opens it and is not stored.

import type { SQLiteDatabase } from 'expo-sqlite';

import { updateItem } from '@/lib/db/items';
import { fetchJson, HttpError, type HttpOptions } from '@/lib/http';
import { steamAppIdOf } from '@/lib/tracking';
import type { Item } from '@/lib/types';

import { getSteamAccount, steamFailureOf, type SteamFailure } from './steam-account';

type Fetcher = <T>(url: string, options?: HttpOptions) => Promise<T>;

const API = 'https://api.steampowered.com';
const ICONS = 'https://shared.akamai.steamstatic.com/community_assets/images/apps';

export type AchievementCount = { achievements: number; achievementsTotal: number };

export type AchievementsProgressResponse = {
  // Steam leaves out the fields that are 0.
  response?: { achievement_progress?: { appid?: number; unlocked?: number; total?: number }[] };
};

// By app id. Games without achievements are left out.
export function parseAchievementCounts(data: AchievementsProgressResponse): Map<string, AchievementCount> {
  const counts = new Map<string, AchievementCount>();
  for (const { appid, unlocked = 0, total = 0 } of data.response?.achievement_progress ?? []) {
    if (appid && total > 0) counts.set(String(appid), { achievements: unlocked, achievementsTotal: total });
  }
  return counts;
}

const COUNTS_BATCH = 100;

// This service is not in Steam's public documentation, so a failure only leaves the totals as they were.
export async function fetchAchievementCounts(
  steamId: string,
  key: string,
  appIds: string[],
  fetcher: Fetcher = fetchJson,
): Promise<{ counts: Map<string, AchievementCount>; complete: boolean }> {
  const counts = new Map<string, AchievementCount>();
  for (let i = 0; i < appIds.length; i += COUNTS_BATCH) {
    const input = { steamid: steamId, language: 'english', appids: appIds.slice(i, i + COUNTS_BATCH).map(Number) };
    try {
      const data = await fetcher<AchievementsProgressResponse>(
        `${API}/IPlayerService/GetAchievementsProgress/v1/?key=${encodeURIComponent(key)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: `input_json=${encodeURIComponent(JSON.stringify(input))}`,
        },
      );
      parseAchievementCounts(data).forEach((count, appId) => counts.set(appId, count));
    } catch {
      return { counts, complete: false };
    }
  }
  return { counts, complete: true };
}

const SHARED_BATCH = 6;

// The service above rejects the games that the account does not own, so the ones shared by the family are asked
// one by one. The same rule applies: a failure leaves the totals as they were.
export async function fetchSharedCounts(
  steamId: string,
  key: string,
  appIds: string[],
  fetcher: Fetcher = fetchJson,
): Promise<{ counts: Map<string, AchievementCount>; complete: boolean }> {
  const counts = new Map<string, AchievementCount>();
  let complete = true;
  for (let i = 0; i < appIds.length && complete; i += SHARED_BATCH) {
    await Promise.all(
      appIds.slice(i, i + SHARED_BATCH).map(async (appId) => {
        try {
          const data = await fetcher<PlayerAchievementsResponse>(
            `${API}/ISteamUserStats/GetPlayerAchievements/v1/?key=${encodeURIComponent(key)}&steamid=${steamId}&appid=${appId}`,
          );
          const list = data.playerstats?.achievements ?? [];
          if (list.length === 0) return;
          const achievements = list.filter((entry) => entry.achieved === 1).length;
          counts.set(appId, { achievements, achievementsTotal: list.length });
        } catch (error) {
          // Steam answers 400 for a game without achievements.
          if (!(error instanceof HttpError && error.status === 400)) complete = false;
        }
      }),
    );
  }
  return { counts, complete };
}

export type Achievement = {
  id: string;
  name: string;
  // Null if the game keeps it secret until it is unlocked.
  description: string | null;
  iconUrl: string | null;
  unlocked: boolean;
  // ISO 8601. Null if it is locked or Steam does not know when it was unlocked.
  unlockedAt: string | null;
  // Percentage of players who have it.
  rarity: number | null;
};

export type PlayerAchievementsResponse = {
  playerstats?: {
    achievements?: { apiname: string; achieved: number; unlocktime?: number; name?: string; description?: string }[];
  };
};

export type GameAchievementsResponse = {
  response?: {
    achievements?: {
      internal_name?: string;
      localized_name?: string;
      localized_desc?: string;
      icon?: string;
      icon_gray?: string;
      player_percent_unlocked?: string;
    }[];
  };
};

// Unlocked first, from the newest; then the locked ones, from the most common.
export function mergeAchievements(
  appId: string,
  player: PlayerAchievementsResponse,
  game: GameAchievementsResponse | null,
): Achievement[] {
  const details = new Map((game?.response?.achievements ?? []).map((entry) => [entry.internal_name, entry]));
  return (player.playerstats?.achievements ?? [])
    .map((entry): Achievement => {
      const detail = details.get(entry.apiname);
      const unlocked = entry.achieved === 1;
      const icon = unlocked ? detail?.icon : detail?.icon_gray;
      const rarity = parseFloat(detail?.player_percent_unlocked ?? '');
      return {
        id: entry.apiname,
        name: entry.name || detail?.localized_name || entry.apiname,
        description: entry.description || detail?.localized_desc || null,
        iconUrl: icon ? `${ICONS}/${appId}/${icon}` : null,
        unlocked,
        unlockedAt: unlocked && entry.unlocktime ? new Date(entry.unlocktime * 1000).toISOString() : null,
        rarity: Number.isNaN(rarity) ? null : rarity,
      };
    })
    .sort(
      (a, b) =>
        Number(b.unlocked) - Number(a.unlocked) ||
        (b.unlockedAt ?? '').localeCompare(a.unlockedAt ?? '') ||
        (b.rarity ?? 0) - (a.rarity ?? 0),
    );
}

export type AchievementsResult =
  | { ok: true; achievements: Achievement[] }
  | { ok: false; reason: SteamFailure };

// Reads the achievements of a game and updates its saved total.
export async function loadAchievements(db: SQLiteDatabase, item: Item): Promise<AchievementsResult> {
  const appId = steamAppIdOf(item);
  if (!appId) return { ok: true, achievements: [] };
  try {
    const account = await getSteamAccount();
    if (!account.ok) return account;
    const query = `?key=${encodeURIComponent(account.key)}&steamid=${account.steamId}&appid=${appId}&l=english`;
    const [player, game] = await Promise.all([
      fetchJson<PlayerAchievementsResponse>(`${API}/ISteamUserStats/GetPlayerAchievements/v1/${query}`),
      // Only icons and rarity: the list is still useful without them.
      fetchJson<GameAchievementsResponse>(
        `${API}/IPlayerService/GetGameAchievements/v1/?appid=${appId}&language=english`,
      ).catch(() => null),
    ]);
    const achievements = mergeAchievements(appId, player, game);
    const unlocked = achievements.filter((achievement) => achievement.unlocked).length;
    if (
      achievements.length > 0 &&
      (item.achievements !== unlocked || item.achievementsTotal !== achievements.length)
    ) {
      await updateItem(db, item.id, { achievements: unlocked, achievementsTotal: achievements.length });
    }
    return { ok: true, achievements };
  } catch (error) {
    if (error instanceof HttpError) {
      // Steam answers 400 for a game without achievements and 403 for a hidden profile.
      if (error.status === 400) return { ok: true, achievements: [] };
      if (error.status === 403) return { ok: false, reason: 'private' };
    }
    return { ok: false, reason: steamFailureOf(error) };
  }
}
