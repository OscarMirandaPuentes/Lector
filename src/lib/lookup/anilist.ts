// Anime and manga from AniList (GraphQL, no key). Current limit: 30 requests per minute.

import { fetchJson, type HttpOptions } from '@/lib/http';
import type { ItemFormat, NewItemInput } from '@/lib/types';

import { clean, cleanList, htmlToText } from './common';

export type AniListType = 'anime' | 'manga';
type Fetcher = <T>(url: string, options?: HttpOptions) => Promise<T>;

type AniListMedia = {
  id: number;
  title?: { romaji?: string | null; english?: string | null };
  synonyms?: string[] | null;
  format?: string | null;
  episodes?: number | null;
  chapters?: number | null;
  startDate?: { year?: number | null };
  description?: string | null;
  coverImage?: { large?: string | null };
  studios?: { nodes?: { name?: string }[] };
  staff?: { edges?: { role?: string; node?: { name?: { full?: string } } }[] };
};
export type AniListResponse = { data?: { Page?: { media?: AniListMedia[] } } | null };

const FORMATS: Record<string, ItemFormat> = {
  TV: 'tv',
  TV_SHORT: 'tv',
  MOVIE: 'movie',
  OVA: 'ova',
  ONA: 'ona',
  SPECIAL: 'special',
};

const QUERY = `query ($search: String, $type: MediaType) {
  Page(perPage: 20) {
    media(search: $search, type: $type, sort: SEARCH_MATCH, isAdult: false) {
      id
      title { romaji english }
      format
      episodes
      chapters
      startDate { year }
      description(asHtml: false)
      coverImage { large }
      studios(isMain: true) { nodes { name } }
      staff(perPage: 6) { edges { role node { name { full } } } }
    }
  }
}`;

// Uses the romanized title, the same one as MyAnimeList, and keeps the English one as the subtitle.
export function parseAniListMedia(type: AniListType, media: AniListMedia): NewItemInput | null {
  const english = clean(media.title?.english);
  const title = clean(media.title?.romaji) ?? english;
  if (!title) return null;
  const authors = (media.staff?.edges ?? []).filter((edge) => /^(Story|Art|Original Creator)\b/.test(edge.role ?? ''));
  const creators =
    type === 'anime'
      ? (media.studios?.nodes ?? []).map((studio) => studio.name)
      : authors.map((edge) => edge.node?.name?.full);
  return {
    type,
    barcode: null,
    title,
    subtitle: english !== title ? english : null,
    creators: [...new Set(cleanList(creators))],
    releaseYear: media.startDate?.year ?? null,
    description: htmlToText(media.description),
    coverUrl: clean(media.coverImage?.large),
    format: type === 'anime' ? (FORMATS[media.format ?? ''] ?? null) : null,
    progressTotal: (type === 'anime' ? media.episodes : media.chapters) || null,
    source: 'anilist',
    sourceId: String(media.id),
  };
}

export async function searchAniList(
  type: AniListType,
  search: string,
  fetcher: Fetcher = fetchJson,
): Promise<NewItemInput[]> {
  const response = await fetcher<AniListResponse>('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: QUERY, variables: { search, type: type.toUpperCase() } }),
  });
  return (response.data?.Page?.media ?? [])
    .map((media) => parseAniListMedia(type, media))
    .filter((item): item is NewItemInput => item !== null);
}

// "titles" also has the alternative ones, to compare them with the title the user wrote.
export type AnimeCandidate = { entry: NewItemInput; titles: string[] };
export type AniListGroupResponse = { data?: Record<string, { media?: AniListMedia[] } | null> | null };

function groupQuery(count: number): string {
  const indexes = Array.from({ length: count }, (_, index) => index);
  return `query (${indexes.map((index) => `$s${index}: String`).join(', ')}) {
  ${indexes
    .map(
      (index) =>
        `r${index}: Page(perPage: 8) { media(search: $s${index}, type: ANIME, sort: SEARCH_MATCH, isAdult: false) { ...fields } }`,
    )
    .join('\n  ')}
}
fragment fields on Media {
  id
  title { romaji english }
  synonyms
  format
  episodes
  startDate { year }
  description(asHtml: false)
  coverImage { large }
  studios(isMain: true) { nodes { name } }
}`;
}

// Several anime searches in one request. AniList counts each one towards its limit.
export async function searchAnimeGroup(searches: string[], fetcher: Fetcher = fetchJson): Promise<AnimeCandidate[][]> {
  const response = await fetcher<AniListGroupResponse>('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: groupQuery(searches.length),
      variables: Object.fromEntries(searches.map((search, index) => [`s${index}`, search])),
    }),
  });
  return searches.map((_, index) =>
    (response.data?.[`r${index}`]?.media ?? []).flatMap((media) => {
      const entry = parseAniListMedia('anime', media);
      if (!entry) return [];
      return [{ entry, titles: cleanList([media.title?.romaji, media.title?.english, ...(media.synonyms ?? [])]) }];
    }),
  );
}
