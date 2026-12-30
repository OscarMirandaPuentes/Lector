// Titles of the episodes of an anime, from Kitsu (no key). AniList also has some, but the ones of a later season are
// often the ones of the first. Kitsu knows the AniList id of each anime.

import { fetchJson, type HttpOptions } from '@/lib/http';

import { clean } from './common';

type Fetcher = <T>(url: string, options?: HttpOptions) => Promise<T>;

const API = 'https://kitsu.app/api/edge';
const HEADERS = { Accept: 'application/vnd.api+json' };
// The most that Kitsu accepts.
const PAGE_SIZE = 20;
// The longest anime have about 1,400 episodes. The limit only avoids an endless search.
const MAX_PAGES = 100;
const PAGES_AT_ONCE = 5;

export type KitsuMappingResponse = { included?: { id: string; type: string }[] };
export type KitsuEpisodesResponse = {
  data?: { attributes?: { number?: number | null; canonicalTitle?: string | null } }[];
  meta?: { count?: number };
};

// Title of each episode, by number. Empty if Kitsu does not have the anime. The pages before the first title that is
// not known yet are not asked again.
export async function fetchEpisodeTitles(
  anilistId: string,
  known: ReadonlyMap<number, string> = new Map(),
  fetcher: Fetcher = fetchJson,
): Promise<Map<number, string>> {
  const get = <T>(path: string) => fetcher<T>(`${API}/${path}`, { headers: HEADERS });
  const mapping = await get<KitsuMappingResponse>(
    `mappings?filter[externalSite]=anilist/anime&filter[externalId]=${encodeURIComponent(anilistId)}&include=item`,
  );
  const id = mapping.included?.find((entry) => entry.type === 'anime')?.id;
  const titles = new Map(known);
  if (!id) return titles;

  const page = async (index: number) => {
    const response = await get<KitsuEpisodesResponse>(
      `anime/${id}/episodes?page[limit]=${PAGE_SIZE}&page[offset]=${index * PAGE_SIZE}&sort=number&fields[episodes]=number,canonicalTitle`,
    );
    for (const { attributes } of response.data ?? []) {
      const title = clean(attributes?.canonicalTitle);
      // "Episode 5" says nothing that the number does not.
      if (attributes?.number && title && !/^Episode \d+$/i.test(title)) titles.set(attributes.number, title);
    }
    return response.meta?.count ?? 0;
  };
  let missing = 1;
  while (known.has(missing)) missing++;
  const first = Math.floor((missing - 1) / PAGE_SIZE);
  const pages = Math.min(Math.ceil((await page(first)) / PAGE_SIZE), MAX_PAGES);
  for (let start = first + 1; start < pages; start += PAGES_AT_ONCE) {
    await Promise.all(Array.from({ length: Math.min(PAGES_AT_ONCE, pages - start) }, (_, index) => page(start + index)));
  }
  return titles;
}
