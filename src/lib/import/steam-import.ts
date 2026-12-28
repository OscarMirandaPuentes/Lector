// Prepares the Steam import. Nothing is saved until the screen calls applyImport with the plan.

import type { SQLiteDatabase } from 'expo-sqlite';

import { getCredentials } from '@/lib/credentials';
import { exportAllItems } from '@/lib/db/items';
import { HttpError } from '@/lib/http';

import { planImport, type ImportPlan } from './plan';
import { fetchOwnedGames, fetchStoreDetails, parseSteamProfile, resolveSteamId } from './steam';

export type SteamFailure = 'missing_key' | 'credentials' | 'no_profile' | 'private' | 'network' | 'server';
export type SteamImportResult = { ok: true; plan: ImportPlan } | { ok: false; reason: SteamFailure };

export async function prepareSteamImport(db: SQLiteDatabase): Promise<SteamImportResult> {
  const { steam_key: key, steam_profile: profileText } = await getCredentials();
  if (!key || !profileText) return { ok: false, reason: 'missing_key' };
  const profile = parseSteamProfile(profileText);
  if (!profile) return { ok: false, reason: 'no_profile' };

  try {
    const steamId = await resolveSteamId(profile, key);
    if (!steamId) return { ok: false, reason: 'no_profile' };
    const games = await fetchOwnedGames(steamId, key);
    if (!games) return { ok: false, reason: 'private' };

    const items = await exportAllItems(db);
    const draft = planImport(items, games);
    // Details are only requested for what needs them: new games and Steam games without a cover.
    const withoutCover = items.filter((item) => !item.deletedAt && item.source === 'steam' && !item.coverUrl);
    const ids = [...draft.add.map((game) => game.sourceId), ...withoutCover.map((item) => item.sourceId)];
    const details = await fetchStoreDetails(ids.filter((id): id is string => Boolean(id)));
    return { ok: true, plan: planImport(items, games.map((game) => ({ ...game, ...details.get(game.sourceId ?? '') }))) };
  } catch (error) {
    if (!(error instanceof HttpError)) throw error;
    if (error.status === 401 || error.status === 403) return { ok: false, reason: 'credentials' };
    return { ok: false, reason: error.kind === 'network' ? 'network' : 'server' };
  }
}
