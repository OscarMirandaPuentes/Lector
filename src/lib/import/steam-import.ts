// Prepares the Steam import. Nothing is saved until the screen calls applyImport with the plan.

import type { SQLiteDatabase } from 'expo-sqlite';

import { exportAllItems } from '@/lib/db/items';

import { planImport, type ImportPlan } from './plan';
import { fetchOwnedGames, fetchStoreDetails } from './steam';
import { getSteamAccount, steamFailureOf, type SteamFailure } from './steam-account';
import { fetchAchievementCounts } from './steam-achievements';

export type SteamImportResult =
  | { ok: true; plan: ImportPlan; achievementsComplete: boolean }
  | { ok: false; reason: SteamFailure };

export async function prepareSteamImport(db: SQLiteDatabase): Promise<SteamImportResult> {
  try {
    const account = await getSteamAccount();
    if (!account.ok) return account;
    const owned = await fetchOwnedGames(account.steamId, account.key);
    if (!owned) return { ok: false, reason: 'private' };

    const appIds = owned.flatMap((game) => game.sourceId ?? []);
    const { counts, complete } = await fetchAchievementCounts(account.steamId, account.key, appIds);
    const games = owned.map((game) => ({ ...game, ...counts.get(game.sourceId ?? '') }));

    const items = await exportAllItems(db);
    const draft = planImport(items, games);
    // Details are only requested for what needs them: new games and Steam games without a cover.
    const withoutCover = items.filter((item) => !item.deletedAt && item.source === 'steam' && !item.coverUrl);
    const ids = [...draft.add.map((game) => game.sourceId), ...withoutCover.map((item) => item.sourceId)];
    const details = await fetchStoreDetails(ids.filter((id): id is string => Boolean(id)));
    const plan = planImport(items, games.map((game) => ({ ...game, ...details.get(game.sourceId ?? '') })));
    return { ok: true, plan, achievementsComplete: complete };
  } catch (error) {
    return { ok: false, reason: steamFailureOf(error) };
  }
}
