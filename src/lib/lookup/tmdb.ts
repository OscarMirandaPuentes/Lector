// Movies and series from TMDB (https://developer.themoviedb.org).
// Its terms require showing its logo and notice (Settings) and refreshing data older than 6 months
// (refreshStaleItems in lib/catalog.ts).

import { fetchJson, type HttpOptions } from '@/lib/http';
import type { NewItemInput } from '@/lib/types';

import { clean, cleanList, parseYear } from './common';

export type TmdbType = 'movie' | 'series';
type Fetcher = <T>(url: string, options?: HttpOptions) => Promise<T>;

// Movies use title and release_date; series use name and first_air_date.
type TmdbSummary = {
  id: number;
  title?: string;
  original_title?: string;
  release_date?: string;
  name?: string;
  original_name?: string;
  first_air_date?: string;
  overview?: string;
  poster_path?: string | null;
  original_language?: string;
  genre_ids?: number[];
  // Only in the search of everything, which also returns people.
  media_type?: string;
};
export type TmdbSearchResponse = { results?: TmdbSummary[] };
export type TmdbDetails = TmdbSummary & {
  number_of_episodes?: number;
  created_by?: { name?: string }[];
  credits?: { crew?: { job?: string; name?: string }[] };
};

const API = 'https://api.themoviedb.org/3';
const PATH: Record<TmdbType, string> = { movie: 'movie', series: 'tv' };
// The same number for movies and series.
const ANIMATION_GENRE = 16;

// Accepts the two credentials that TMDB offers: the short API key and the long read access token.
export function tmdbRequest(path: string, params: Record<string, string>, key: string): [string, HttpOptions] {
  const isShortKey = /^[0-9a-f]{32}$/i.test(key);
  const query = Object.entries(isShortKey ? { ...params, api_key: key } : params)
    .map(([name, value]) => `${name}=${encodeURIComponent(value)}`)
    .join('&');
  return [`${API}/${path}?${query}`, isShortKey ? {} : { headers: { Authorization: `Bearer ${key}` } }];
}

export function parseTmdbItem(type: TmdbType, data: TmdbDetails): NewItemInput | null {
  const title = clean(data.title ?? data.name);
  if (!title) return null;
  const original = clean(data.original_title ?? data.original_name);
  const directors = (data.credits?.crew ?? []).filter((person) => person.job === 'Director');
  return {
    type,
    barcode: null,
    title,
    subtitle: original !== title ? original : null,
    creators: cleanList((type === 'movie' ? directors : (data.created_by ?? [])).map((person) => person.name)),
    releaseYear: parseYear(data.release_date ?? data.first_air_date),
    description: clean(data.overview),
    coverUrl: data.poster_path ? `https://image.tmdb.org/t/p/w342${data.poster_path}` : null,
    progressTotal: type === 'series' && data.number_of_episodes ? data.number_of_episodes : null,
    source: 'tmdb',
    sourceId: String(data.id),
  };
}

export async function searchTmdb(
  type: TmdbType,
  query: string,
  key: string,
  fetcher: Fetcher = fetchJson,
): Promise<NewItemInput[]> {
  const response = await fetcher<TmdbSearchResponse>(...tmdbRequest(`search/${PATH[type]}`, { query }, key));
  return (response.results ?? [])
    .map((result) => parseTmdbItem(type, result))
    .filter((item): item is NewItemInput => item !== null);
}

// Movies and series in one request. isAnime marks the Japanese animation, which is also in AniList.
export async function searchTmdbAll(
  query: string,
  key: string,
  fetcher: Fetcher = fetchJson,
): Promise<{ entry: NewItemInput; isAnime: boolean }[]> {
  const response = await fetcher<TmdbSearchResponse>(...tmdbRequest('search/multi', { query }, key));
  return (response.results ?? []).flatMap((result) => {
    const type = (['movie', 'series'] as const).find((current) => PATH[current] === result.media_type);
    const entry = type ? parseTmdbItem(type, result) : null;
    const isAnime = result.original_language === 'ja' && (result.genre_ids ?? []).includes(ANIMATION_GENRE);
    return entry ? [{ entry, isAnime }] : [];
  });
}

// The search does not include directors, creators or the number of episodes; the details do.
export async function fetchTmdbDetails(
  type: TmdbType,
  id: string,
  key: string,
  fetcher: Fetcher = fetchJson,
): Promise<NewItemInput | null> {
  const params: Record<string, string> = type === 'movie' ? { append_to_response: 'credits' } : {};
  return parseTmdbItem(
    type,
    await fetcher<TmdbDetails>(...tmdbRequest(`${PATH[type]}/${encodeURIComponent(id)}`, params, key)),
  );
}

export type TmdbSeasonsResponse = { seasons?: { season_number?: number; episode_count?: number }[] };
export type TmdbSeasonResponse = { episodes?: { episode_number?: number; name?: string }[] };
export type SeasonEpisode = { season: number; number: number; title: string | null };

const SEASONS_AT_ONCE = 5;

// Every episode of a series, in order, with one request per season. The specials (season 0) are left out, like in
// the number of episodes that TMDB gives.
export async function fetchTmdbEpisodes(id: string, key: string, fetcher: Fetcher = fetchJson): Promise<SeasonEpisode[]> {
  const path = `tv/${encodeURIComponent(id)}`;
  const { seasons = [] } = await fetcher<TmdbSeasonsResponse>(...tmdbRequest(path, {}, key));
  const numbers = seasons
    .flatMap(({ season_number: season, episode_count: count }) => (season && count ? season : []))
    .sort((a, b) => a - b);
  const episodes: SeasonEpisode[] = [];
  for (let start = 0; start < numbers.length; start += SEASONS_AT_ONCE) {
    const batch = await Promise.all(
      numbers.slice(start, start + SEASONS_AT_ONCE).map(async (season) => {
        const response = await fetcher<TmdbSeasonResponse>(...tmdbRequest(`${path}/season/${season}`, {}, key));
        return (response.episodes ?? []).map(({ episode_number: number, name }, index) => {
          const title = clean(name);
          return { season, number: number ?? index + 1, title: title && !/^Episode \d+$/i.test(title) ? title : null };
        });
      }),
    );
    episodes.push(...batch.flat());
  }
  return episodes;
}
