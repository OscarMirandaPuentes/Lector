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
  volumes?: number | null;
  startDate?: { year?: number | null };
  description?: string | null;
  coverImage?: { large?: string | null };
  studios?: { nodes?: { name?: string }[] };
  staff?: { edges?: { role?: string; node?: { name?: { full?: string } } }[] };
};
type AniListPage = { media?: AniListMedia[] };
export type AniListResponse = { data?: { Page?: AniListPage } | null };
export type AniListAllResponse = { data?: { anime?: AniListPage; manga?: AniListPage } | null };

const FORMATS: Record<string, ItemFormat> = {
  TV: 'tv',
  TV_SHORT: 'tv',
  MOVIE: 'movie',
  OVA: 'ova',
  ONA: 'ona',
  SPECIAL: 'special',
};

const ENTRY = `fragment entry on Media {
  id
  title { romaji english }
  format
  episodes
  chapters
  volumes
  startDate { year }
  description(asHtml: false)
  coverImage { large }
  studios(isMain: true) { nodes { name } }
  staff(perPage: 6) { edges { role node { name { full } } } }
}`;

const QUERY = `query ($search: String, $type: MediaType) {
  Page(perPage: 20) { media(search: $search, type: $type, sort: SEARCH_MATCH, isAdult: false) { ...entry } }
}
${ENTRY}`;

const ALL_QUERY = `query ($search: String) {
  anime: Page(perPage: 20) { media(search: $search, type: ANIME, sort: SEARCH_MATCH, isAdult: false) { ...entry } }
  manga: Page(perPage: 20) { media(search: $search, type: MANGA, sort: SEARCH_MATCH, isAdult: false) { ...entry } }
}
${ENTRY}`;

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
    volumesTotal: (type === 'manga' && media.volumes) || null,
    source: 'anilist',
    sourceId: String(media.id),
  };
}

function parsePage(type: AniListType, page?: AniListPage): NewItemInput[] {
  return (page?.media ?? [])
    .map((media) => parseAniListMedia(type, media))
    .filter((item): item is NewItemInput => item !== null);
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
  return parsePage(type, response.data?.Page);
}

// Anime and manga in one request. AniList counts it as two.
export async function searchAniListAll(search: string, fetcher: Fetcher = fetchJson): Promise<NewItemInput[]> {
  const response = await fetcher<AniListAllResponse>('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: ALL_QUERY, variables: { search } }),
  });
  return [...parsePage('anime', response.data?.anime), ...parsePage('manga', response.data?.manga)];
}

// What AniList says today of one entry. A manga only has volumes once it is finished, and an anime that is still on
// air only has the ones that were already shown.
export type AniListCounts = { episodes: number | null; volumes: number | null };
export type AniListCountsResponse = {
  data?: {
    Media?: { episodes?: number | null; volumes?: number | null; nextAiringEpisode?: { episode?: number } | null } | null;
  } | null;
};

const COUNTS_QUERY = 'query ($id: Int) { Media(id: $id) { episodes volumes nextAiringEpisode { episode } } }';

export async function fetchAniListCounts(id: string, fetcher: Fetcher = fetchJson): Promise<AniListCounts> {
  const response = await fetcher<AniListCountsResponse>('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: COUNTS_QUERY, variables: { id: Number(id) } }),
  });
  const media = response.data?.Media;
  const next = media?.nextAiringEpisode?.episode;
  return { episodes: media?.episodes || (next ? next - 1 : 0) || null, volumes: media?.volumes || null };
}

export type AnimeLinks = { id: string; title: string; prequelId: string | null };

type AniListDate = { year?: number | null; month?: number | null; day?: number | null };
export type AniListLinksResponse = {
  data?: {
    Page?: {
      media?: {
        id: number;
        title?: { romaji?: string | null; english?: string | null };
        relations?: {
          edges?: { relationType?: string; node?: { id: number; type?: string; startDate?: AniListDate } }[];
        };
      }[];
    };
  } | null;
};

const LINKS_QUERY = `query ($ids: [Int]) {
  Page(perPage: 50) {
    media(id_in: $ids, type: ANIME) {
      id
      title { romaji english }
      relations { edges { relationType(version: 2) node { id type startDate { year month day } } } }
    }
  }
}`;

// Without a date, an entry goes last.
function dateOrder({ year, month, day }: AniListDate = {}): number {
  return year ? year * 10000 + (month ?? 12) * 100 + (day ?? 31) : Infinity;
}

// Up to 50 entries with their direct prequel. If there are several, the oldest one leads to the start of the story.
export async function fetchAnimeLinks(ids: string[], fetcher: Fetcher = fetchJson): Promise<AnimeLinks[]> {
  const response = await fetcher<AniListLinksResponse>('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: LINKS_QUERY, variables: { ids: ids.map(Number) } }),
  });
  return (response.data?.Page?.media ?? []).map((media) => {
    const prequels = (media.relations?.edges ?? [])
      .filter((edge) => edge.relationType === 'PREQUEL' && edge.node?.type === 'ANIME')
      .flatMap((edge) => edge.node ?? [])
      .sort((a, b) => dateOrder(a.startDate) - dateOrder(b.startDate) || a.id - b.id);
    return {
      id: String(media.id),
      title: clean(media.title?.romaji) ?? clean(media.title?.english) ?? '',
      prequelId: prequels.length > 0 ? String(prequels[0].id) : null,
    };
  });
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
