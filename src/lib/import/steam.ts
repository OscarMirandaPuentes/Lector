// Steam library through the Steam Web API. It needs the user's own key and a profile whose game details are public.

import { fetchJson, type HttpOptions } from '@/lib/http';
import { STEAM_FAMILY } from '@/lib/platforms';
import type { NewItemInput } from '@/lib/types';

type Fetcher = <T>(url: string, options?: HttpOptions) => Promise<T>;

const API = 'https://api.steampowered.com';
const ASSETS = 'https://shared.akamai.steamstatic.com/store_item_assets';

export type SteamProfile = { kind: 'id'; steamId: string } | { kind: 'name'; name: string };

// Accepts what the user has at hand: the 17-digit SteamID, the profile address or the custom name.
export function parseSteamProfile(text: string): SteamProfile | null {
  const value = text.trim();
  const id = value.match(/^(?:.*\/profiles\/)?(\d{17})\/?$/);
  if (id) return { kind: 'id', steamId: id[1] };
  const name = value.match(/^(?:.*\/id\/)?([\w-]+)\/?$/);
  return name ? { kind: 'name', name: name[1] } : null;
}

// Null if no profile has that name.
export async function resolveSteamId(
  profile: SteamProfile,
  key: string,
  fetcher: Fetcher = fetchJson,
): Promise<string | null> {
  if (profile.kind === 'id') return profile.steamId;
  const url = `${API}/ISteamUser/ResolveVanityURL/v1/?key=${encodeURIComponent(key)}&vanityurl=${encodeURIComponent(profile.name)}`;
  return (await fetcher<{ response?: { steamid?: string } }>(url)).response?.steamid ?? null;
}

export type OwnedGamesResponse = {
  // playtime_forever is in minutes, the same unit as the progress of a game.
  // playtime_2weeks only comes with the games played in the last two weeks. rtime_last_played is in seconds.
  response?: {
    game_count?: number;
    games?: {
      appid: number;
      name?: string;
      playtime_forever?: number;
      playtime_2weeks?: number;
      rtime_last_played?: number;
      // The user played it through Steam Families and does not own it.
      family_shared?: boolean;
    }[];
  };
};

// Null if the profile hides its games: Steam answers with an empty object instead of an error.
export function parseOwnedGames(data: OwnedGamesResponse): NewItemInput[] | null {
  if (data.response?.game_count === undefined) return null;
  return (data.response.games ?? [])
    .filter((game) => game.name?.trim())
    .map((game) => ({
      type: 'game',
      barcode: null,
      title: (game.name ?? '').trim(),
      // The marks say where a game was bought.
      ...(game.family_shared
        ? { platforms: [], platform: STEAM_FAMILY, owned: false }
        : { platforms: ['steam'], owned: true }),
      progress: game.playtime_forever || null,
      source: 'steam',
      sourceId: String(game.appid),
    }));
}

// Games played in the last two weeks, latest first.
export function parseRecentAppIds(data: OwnedGamesResponse): string[] {
  return (data.response?.games ?? [])
    .filter((game) => game.playtime_2weeks)
    .sort((a, b) => (b.rtime_last_played ?? 0) - (a.rtime_last_played ?? 0))
    .map((game) => String(game.appid));
}

export function parseSharedAppIds(data: OwnedGamesResponse): Set<string> {
  return new Set((data.response?.games ?? []).filter((game) => game.family_shared).map((game) => String(game.appid)));
}

export async function requestOwnedGames(
  steamId: string,
  key: string,
  fetcher: Fetcher = fetchJson,
): Promise<OwnedGamesResponse> {
  // Includes free games that were played, games whose store page is limited and games played through Steam Families.
  // The last option is not in Steam's public documentation. Tested with the real account.
  const url =
    `${API}/IPlayerService/GetOwnedGames/v1/?key=${encodeURIComponent(key)}&steamid=${steamId}` +
    '&include_appinfo=1&include_played_free_games=1&skip_unvetted_apps=0&include_family_licenses=1';
  return fetcher<OwnedGamesResponse>(url);
}

export type SteamStoreResponse = {
  response?: {
    store_items?: {
      appid?: number;
      release?: { steam_release_date?: number; original_release_date?: number };
      basic_info?: { developers?: { name?: string }[] };
      assets?: { asset_url_format?: string; library_capsule?: string; header?: string };
    }[];
  };
};
export type SteamDetails = Pick<NewItemInput, 'coverUrl' | 'creators' | 'releaseYear'>;

export function parseStoreItems(data: SteamStoreResponse): Map<string, SteamDetails> {
  const details = new Map<string, SteamDetails>();
  for (const item of data.response?.store_items ?? []) {
    if (!item.appid) continue;
    const file = item.assets?.library_capsule ?? item.assets?.header;
    const format = item.assets?.asset_url_format;
    const date = item.release?.original_release_date || item.release?.steam_release_date;
    details.set(String(item.appid), {
      coverUrl: file && format ? `${ASSETS}/${format.replace('${FILENAME}', file)}` : null,
      creators: (item.basic_info?.developers ?? []).flatMap((developer) => developer.name ?? []),
      releaseYear: date ? new Date(date * 1000).getUTCFullYear() : null,
    });
  }
  return details;
}

const STORE_BATCH = 50;

// Covers, developers and years. This store service is not in Steam's public documentation, so a failure
// only leaves those fields empty.
export async function fetchStoreDetails(
  appIds: string[],
  fetcher: Fetcher = fetchJson,
): Promise<Map<string, SteamDetails>> {
  const details = new Map<string, SteamDetails>();
  for (let i = 0; i < appIds.length; i += STORE_BATCH) {
    const input = {
      ids: appIds.slice(i, i + STORE_BATCH).map((appId) => ({ appid: Number(appId) })),
      context: { language: 'english', country_code: 'US' },
      data_request: { include_assets: true, include_release: true, include_basic_info: true },
    };
    try {
      const url = `${API}/IStoreBrowseService/GetItems/v1/?input_json=${encodeURIComponent(JSON.stringify(input))}`;
      parseStoreItems(await fetcher<SteamStoreResponse>(url)).forEach((value, appId) => details.set(appId, value));
    } catch {
      return details;
    }
  }
  return details;
}
