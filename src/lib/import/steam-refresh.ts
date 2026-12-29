// Quick update of Home: brings the hours and achievements of the games that are already linked to Steam.
// It is saved without a review, so it never adds games or changes anything else. The rest is done by the Steam import.

import type { SQLiteDatabase } from 'expo-sqlite';

import { applyImport, exportAllItems } from '@/lib/db/items';
import type { SteamRefresh } from '@/lib/home';
import { fetchJson, type HttpOptions } from '@/lib/http';
import { steamAppIdOf } from '@/lib/tracking';
import type { Item, NewItemInput } from '@/lib/types';

import { planImport, type ImportPlan } from './plan';
import { parseOwnedGames, parseRecentAppIds, parseSharedAppIds, requestOwnedGames } from './steam';
import { getSteamAccount, steamFailureOf, type SteamFailure } from './steam-account';
import { fetchAchievementCounts, fetchSharedCounts } from './steam-achievements';

type Fetcher = <T>(url: string, options?: HttpOptions) => Promise<T>;

export type SteamRefreshResult =
  // missing: titles of the games played recently that are not linked to any item.
  | { ok: true; refresh: SteamRefresh; updated: number; missing: string[] }
  | { ok: false; reason: SteamFailure };

function linkedAppIds(items: Item[]): Set<string> {
  return new Set(items.flatMap((item) => (item.deletedAt ? [] : (steamAppIdOf(item) ?? []))));
}

// Only the fields that this update may change are given to planImport.
export function planRefresh(items: Item[], games: NewItemInput[]): ImportPlan {
  const linked = linkedAppIds(items);
  const known = games.filter((game) => game.sourceId && linked.has(game.sourceId));
  return planImport(
    items,
    known.map(({ type, barcode, title, source, sourceId, progress, achievements, achievementsTotal }) => ({
      type, barcode, title, source, sourceId, progress, achievements, achievementsTotal,
    })),
  );
}

export async function refreshSteam(
  db: SQLiteDatabase,
  { fetcher = fetchJson, now = new Date() }: { fetcher?: Fetcher; now?: Date } = {},
): Promise<SteamRefreshResult> {
  try {
    const account = await getSteamAccount();
    if (!account.ok) return account;
    // The whole library comes in one answer, so sessions older than two weeks are not lost.
    const library = await requestOwnedGames(account.steamId, account.key, fetcher);
    const games = parseOwnedGames(library);
    if (!games) return { ok: false, reason: 'private' };

    const recentAppIds = parseRecentAppIds(library);
    const items = await exportAllItems(db);
    const linked = linkedAppIds(items);
    // Achievements change by playing: only the games with new hours or played recently can have new ones.
    const played = planRefresh(items, games).update.flatMap(({ item }) => steamAppIdOf(item) ?? []);
    const toCount = [...new Set([...played, ...recentAppIds.filter((appId) => linked.has(appId))])];
    const shared = parseSharedAppIds(library);
    const [owned, borrowed] = await Promise.all([
      fetchAchievementCounts(account.steamId, account.key, toCount.filter((appId) => !shared.has(appId)), fetcher),
      fetchSharedCounts(account.steamId, account.key, toCount.filter((appId) => shared.has(appId)), fetcher),
    ]);
    const counts = new Map([...owned.counts, ...borrowed.counts]);

    const plan = planRefresh(items, games.map((game) => ({ ...game, ...counts.get(game.sourceId ?? '') })));
    await applyImport(db, plan);

    // A game that the user deleted is not missing.
    const known = new Set(items.flatMap((item) => steamAppIdOf(item) ?? []));
    const missing = recentAppIds
      .filter((appId) => !known.has(appId))
      .flatMap((appId) => games.find((game) => game.sourceId === appId)?.title ?? []);
    return { ok: true, refresh: { at: now.toISOString(), recentAppIds }, updated: plan.update.length, missing };
  } catch (error) {
    return { ok: false, reason: steamFailureOf(error) };
  }
}
