// Prepares the Steam import. Nothing is saved until the screen calls applyImport with the plan.

import type { SQLiteDatabase } from 'expo-sqlite';

import { exportAllItems } from '@/lib/db/items';
import { fetchJson, type HttpOptions } from '@/lib/http';
import { steamAppIdOf } from '@/lib/tracking';

import { planImport, type ImportPlan } from './plan';
import { fetchStoreDetails, parseOwnedGames, parseSharedAppIds, requestOwnedGames } from './steam';
import { getSteamAccount, steamFailureOf, type SteamFailure } from './steam-account';
import { fetchAchievementCounts, fetchSharedCounts } from './steam-achievements';

type Fetcher = <T>(url: string, options?: HttpOptions) => Promise<T>;

export type SteamImportResult =
  | { ok: true; plan: ImportPlan; achievementsComplete: boolean }
  | { ok: false; reason: SteamFailure };

export async function prepareSteamImport(
  db: SQLiteDatabase,
  fetcher: Fetcher = fetchJson,
): Promise<SteamImportResult> {
  try {
    const account = await getSteamAccount();
    if (!account.ok) return account;
    const { steamId, key } = account;
    const library = await requestOwnedGames(steamId, key, fetcher);
    const played = parseOwnedGames(library);
    if (!played) return { ok: false, reason: 'private' };

    const shared = parseSharedAppIds(library);
    const appIds = played.flatMap((game) => game.sourceId ?? []);
    const [owned, borrowed] = await Promise.all([
      fetchAchievementCounts(steamId, key, appIds.filter((appId) => !shared.has(appId)), fetcher),
      fetchSharedCounts(steamId, key, appIds.filter((appId) => shared.has(appId)), fetcher),
    ]);
    const counts = new Map([...owned.counts, ...borrowed.counts]);
    const games = played.map((game) => ({ ...game, ...counts.get(game.sourceId ?? '') }));

    const items = await exportAllItems(db);
    const draft = planImport(items, games);
    // Details are only requested for what needs them: new games and the ones linked to Steam without a cover.
    const linking = new Map(draft.update.map(({ item, patch }) => [item.id, patch.steamAppId]));
    const withoutCover = items
      .filter((item) => !item.deletedAt && !item.coverUrl)
      .map((item) => linking.get(item.id) ?? steamAppIdOf(item));
    const ids = [...draft.add.map((game) => game.sourceId), ...withoutCover];
    const details = await fetchStoreDetails(ids.filter((id): id is string => Boolean(id)), fetcher);
    const plan = planImport(items, games.map((game) => ({ ...game, ...details.get(game.sourceId ?? '') })));
    return { ok: true, plan, achievementsComplete: owned.complete && borrowed.complete };
  } catch (error) {
    return { ok: false, reason: steamFailureOf(error) };
  }
}
