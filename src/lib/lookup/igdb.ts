// Games from IGDB (https://api-docs.igdb.com), which uses a Twitch application token.

import { fetchJson, type HttpOptions } from '@/lib/http';
import { brandOf, systemOf } from '@/lib/platforms';
import type { NewItemInput } from '@/lib/types';

import { clean, cleanList } from './common';

type Fetcher = <T>(url: string, options?: HttpOptions) => Promise<T>;

export type IgdbGame = {
  id: number;
  name?: string;
  summary?: string;
  // Unix time in seconds.
  first_release_date?: number;
  cover?: { image_id?: string };
  platforms?: { abbreviation?: string; name?: string }[];
  involved_companies?: { developer?: boolean; company?: { name?: string } }[];
};

export type IgdbToken = { accessToken: string; expiresAt: number };

// Asks for a new token a day before the current one expires.
const EXPIRY_MARGIN_MS = 24 * 60 * 60 * 1000;

export function isTokenFresh(token: IgdbToken, now: number): boolean {
  return token.expiresAt - EXPIRY_MARGIN_MS > now;
}

export async function requestIgdbToken(
  clientId: string,
  clientSecret: string,
  now: number,
  fetcher: Fetcher = fetchJson,
): Promise<IgdbToken> {
  const response = await fetcher<{ access_token: string; expires_in: number }>('https://id.twitch.tv/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body:
      `client_id=${encodeURIComponent(clientId)}&client_secret=${encodeURIComponent(clientSecret)}` +
      '&grant_type=client_credentials',
  });
  return { accessToken: response.access_token, expiresAt: now + response.expires_in * 1000 };
}

// version_parent = null leaves out special editions of the same game.
export function igdbQuery(search: string): string {
  const text = search.replace(/[\\"]/g, ' ').trim();
  return (
    `search "${text}"; fields name, summary, first_release_date, cover.image_id, platforms.abbreviation, ` +
    'platforms.name, involved_companies.developer, involved_companies.company.name; ' +
    'where version_parent = null; limit 20;'
  );
}

export function parseIgdbGame(game: IgdbGame): NewItemInput | null {
  const title = clean(game.name);
  if (!title) return null;
  const platforms = cleanList((game.platforms ?? []).map((platform) => platform.abbreviation ?? platform.name));
  const brands = new Set((game.platforms ?? []).map(({ abbreviation, name }) => brandOf(abbreviation) ?? brandOf(name)));
  const [brand] = brands.size === 1 ? brands : [null];
  const systems = new Set((game.platforms ?? []).map(({ abbreviation, name }) => systemOf(abbreviation) ?? systemOf(name)));
  const [system] = systems.size === 1 ? systems : [null];
  const mark = system ?? brand;
  const developers = (game.involved_companies ?? []).filter((company) => company.developer);
  return {
    type: 'game',
    barcode: null,
    title,
    creators: cleanList(developers.map((company) => company.company?.name)),
    // With platforms of several brands, only the user knows which one is theirs. The same with the systems of a brand.
    platforms: mark ? [mark] : [],
    platform: !mark && platforms.length === 1 ? platforms[0] : null,
    releaseYear: game.first_release_date ? new Date(game.first_release_date * 1000).getUTCFullYear() : null,
    description: clean(game.summary),
    coverUrl: game.cover?.image_id
      ? `https://images.igdb.com/igdb/image/upload/t_cover_big/${game.cover.image_id}.jpg`
      : null,
    source: 'igdb',
    sourceId: String(game.id),
  };
}

export async function searchIgdb(
  search: string,
  clientId: string,
  accessToken: string,
  fetcher: Fetcher = fetchJson,
): Promise<NewItemInput[]> {
  const games = await fetcher<IgdbGame[]>('https://api.igdb.com/v4/games', {
    method: 'POST',
    headers: { 'Client-ID': clientId, Authorization: `Bearer ${accessToken}`, 'Content-Type': 'text/plain' },
    body: igdbQuery(search),
  });
  return games.map(parseIgdbGame).filter((item): item is NewItemInput => item !== null);
}
