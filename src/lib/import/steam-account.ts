// The Steam key and profile of the user, and the ways in which a request to Steam can fail.

import { getCredentials } from '@/lib/credentials';
import { HttpError } from '@/lib/http';

import { parseSteamProfile, resolveSteamId } from './steam';

export type SteamFailure = 'missing_key' | 'credentials' | 'no_profile' | 'private' | 'network' | 'server';

export const STEAM_FAILURE_TEXT: Record<SteamFailure, string> = {
  missing_key: 'Add your Steam key and your profile first.',
  credentials: 'Steam rejected the key. Check it and try again.',
  no_profile: 'Steam found no profile with that name or address.',
  private: 'Your games are hidden. In Steam, open Edit Profile > Privacy Settings and set Game details to Public.',
  network: 'No connection. Check it and try again.',
  server: 'Steam did not respond. Try again later.',
};

// True if the user can solve it in the Service keys screen.
export function needsKeys(reason: SteamFailure): boolean {
  return reason === 'missing_key' || reason === 'credentials' || reason === 'no_profile';
}

// True if the user has saved the key and the profile. It does not check them.
export async function isSteamSetUp(): Promise<boolean> {
  const { steam_key: key, steam_profile: profile } = await getCredentials();
  return Boolean(key && profile);
}

export type SteamAccount = { ok: true; key: string; steamId: string } | { ok: false; reason: SteamFailure };

// Throws HttpError if Steam does not answer.
export async function getSteamAccount(): Promise<SteamAccount> {
  const { steam_key: key, steam_profile: profileText } = await getCredentials();
  if (!key || !profileText) return { ok: false, reason: 'missing_key' };
  const profile = parseSteamProfile(profileText);
  const steamId = profile && (await resolveSteamId(profile, key));
  return steamId ? { ok: true, key, steamId } : { ok: false, reason: 'no_profile' };
}

// Errors that do not come from the network are not hidden.
export function steamFailureOf(error: unknown): SteamFailure {
  if (!(error instanceof HttpError)) throw error;
  if (error.status === 401 || error.status === 403) return 'credentials';
  return error.kind === 'network' ? 'network' : 'server';
}
