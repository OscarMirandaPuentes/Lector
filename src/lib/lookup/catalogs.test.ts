import type { HttpOptions } from '@/lib/http';

import anime from './__fixtures__/anilist-anime.json';
import manga from './__fixtures__/anilist-manga.json';
import { fetchAniListCounts, fetchAnimeLinks, searchAniList, searchAniListAll } from './anilist';
import { htmlToText } from './common';
import { fetchEpisodeTitles } from './kitsu';
import { igdbQuery, isTokenFresh, parseIgdbGame, requestIgdbToken } from './igdb';
import { fetchTmdbDetails, fetchTmdbSeasons, searchTmdb, searchTmdbAll } from './tmdb';

// The anilist-* files are real responses. TMDB and IGDB need a key, so their samples follow
// the documented format.

function fakeFetcher(response: unknown) {
  const calls: { url: string; options?: HttpOptions }[] = [];
  const fetcher = async <T,>(url: string, options?: HttpOptions): Promise<T> => {
    calls.push({ url, options });
    return response as T;
  };
  return { fetcher, calls };
}

describe('AniList', () => {
  it('reads a real anime search', async () => {
    const { fetcher, calls } = fakeFetcher(anime);
    const entries = await searchAniList('anime', 'evangelion', fetcher);
    expect(JSON.parse(calls[0].options?.body ?? '').variables).toEqual({ search: 'evangelion', type: 'ANIME' });
    expect(entries).toHaveLength(3);
    // An announced series without format, episodes or year.
    expect(entries[0]).toMatchObject({ format: null, progressTotal: null, releaseYear: null, subtitle: null });
    expect(entries[1]).toMatchObject({
      type: 'anime',
      title: 'Evangelion: Housou 30 Shuunen Kinen Tokubetsu Kougyou',
      subtitle: 'Evangelion 30th Anniversary Special Screening',
      format: 'special',
      progressTotal: 1,
      releaseYear: 2026,
      source: 'anilist',
      sourceId: '204270',
    });
    expect(entries[1].description).not.toMatch(/<|\n{3}/);
  });

  it('finds the oldest prequel of an anime', async () => {
    // Shape and data of a real response for "Ranma 1/2 SUPER", which has two prequels.
    const node = (id: number, year: number, type = 'ANIME') => ({ id, type, startDate: { year, month: null, day: null } });
    const edges = [
      { relationType: 'PREQUEL', node: node(5493, 2008) },
      { relationType: 'PREQUEL', node: node(1010, 1994) },
      { relationType: 'PREQUEL', node: node(7, 1980, 'MANGA') },
      { relationType: 'SEQUEL', node: node(8, 1970) },
    ];
    const media = [
      { id: 1011, title: { romaji: 'Ranma 1/2 SUPER' }, relations: { edges } },
      { id: 1, title: { romaji: 'Cowboy Bebop' }, relations: { edges: [] } },
    ];
    const { fetcher, calls } = fakeFetcher({ data: { Page: { media } } });
    expect(await fetchAnimeLinks(['1011', '1'], fetcher)).toEqual([
      { id: '1011', title: 'Ranma 1/2 SUPER', prequelId: '1010' },
      { id: '1', title: 'Cowboy Bebop', prequelId: null },
    ]);
    expect(JSON.parse(calls[0].options?.body ?? '').variables).toEqual({ ids: [1011, 1] });
  });

  it('takes the authors of a manga from its staff, without assistants or translators', async () => {
    const [entry] = await searchAniList('manga', 'chainsaw man', fakeFetcher(manga).fetcher);
    expect(entry).toMatchObject({
      type: 'manga',
      title: 'Chainsaw Man',
      subtitle: null,
      creators: ['Tatsuki Fujimoto'],
      progressTotal: 232,
      volumesTotal: null,
      format: null,
    });
  });

  it('reads anime and manga from one request', async () => {
    const { fetcher, calls } = fakeFetcher({ data: { anime: anime.data.Page, manga: manga.data.Page } });
    const entries = await searchAniListAll('x', fetcher);
    expect(calls).toHaveLength(1);
    expect(entries.map((entry) => entry.type)).toEqual([...Array(3).fill('anime'), ...Array(3).fill('manga')]);
  });

  it('knows how many episodes were shown, and the volumes of a finished manga', async () => {
    const counts = (Media: unknown) => fetchAniListCounts('1', fakeFetcher({ data: { Media } }).fetcher);
    expect(await counts({ episodes: null, volumes: null, nextAiringEpisode: { episode: 1151 } })).toEqual({ episodes: 1150, volumes: null });
    expect(await counts({ episodes: 12, volumes: null, nextAiringEpisode: { episode: 5 } })).toEqual({ episodes: 12, volumes: null });
    expect(await counts({ episodes: null, volumes: 16 })).toEqual({ episodes: null, volumes: 16 });
    expect(await counts({ nextAiringEpisode: { episode: 1 } })).toEqual({ episodes: null, volumes: null });
    expect(await counts(null)).toEqual({ episodes: null, volumes: null });
  });

  it('returns an empty list if there is no data', async () => {
    expect(await searchAniListAll('x', fakeFetcher({ data: null }).fetcher)).toEqual([]);
    expect(await searchAniList('anime', 'x', fakeFetcher({ data: null }).fetcher)).toEqual([]);
  });
});

describe('Kitsu', () => {
  const kitsu = (count: number) => {
    const urls: string[] = [];
    const fetcher = async <T,>(url: string): Promise<T> => {
      urls.push(url);
      if (url.includes('/mappings')) return { included: count ? [{ id: '7', type: 'anime' }] : undefined } as T;
      const offset = Number(url.match(/offset\]=(\d+)/)?.[1]);
      const numbers = Array.from({ length: Math.min(20, count - offset) }, (_, index) => offset + index + 1);
      const data = numbers.map((number) => ({ attributes: { number, canonicalTitle: number % 10 === 0 ? `Episode ${number}` : `Title ${number}` } }));
      return { data, meta: { count } } as T;
    };
    return { fetcher, urls };
  };

  it('reads every page, and leaves out the titles that only repeat the number', async () => {
    const { fetcher, urls } = kitsu(45);
    const titles = await fetchEpisodeTitles('21', undefined, fetcher);
    expect(urls).toHaveLength(4);
    expect(titles.size).toBe(41);
    expect([titles.get(1), titles.get(10), titles.get(45)]).toEqual(['Title 1', undefined, 'Title 45']);
  });

  it('does not ask again for the pages whose titles are known', async () => {
    const { fetcher, urls } = kitsu(45);
    const known = new Map(Array.from({ length: 41 }, (_, index) => [index + 1, 'Known'] as const));
    const titles = await fetchEpisodeTitles('21', known, fetcher);
    expect(urls).toHaveLength(2);
    expect([titles.get(1), titles.get(45)]).toEqual(['Known', 'Title 45']);
  });

  it('has nothing for an anime that it does not know', async () => {
    const { fetcher, urls } = kitsu(0);
    expect((await fetchEpisodeTitles('0', undefined, fetcher)).size).toBe(0);
    expect(urls).toHaveLength(1);
  });
});

describe('htmlToText', () => {
  it('converts line breaks and removes tags and entities', () => {
    expect(htmlToText('One<br><br>\n\n<i>Two &amp; three</i>')).toBe('One\n\nTwo & three');
    expect(htmlToText('<br>')).toBeNull();
  });
});

describe('TMDB', () => {
  const token = 'eyJ.long.token';

  it('searches movies with the read access token', async () => {
    const { fetcher, calls } = fakeFetcher({
      results: [
        { id: 348, title: 'Alien', original_title: 'Alien', release_date: '1979-05-25', overview: 'x', poster_path: '/a.jpg' },
        { id: 1, title: '' },
      ],
    });
    const entries = await searchTmdb('movie', 'alien & co', token, fetcher);
    expect(calls[0].url).toBe('https://api.themoviedb.org/3/search/movie?query=alien%20%26%20co');
    expect(calls[0].options?.headers).toEqual({ Authorization: `Bearer ${token}` });
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      title: 'Alien',
      subtitle: null,
      releaseYear: 1979,
      coverUrl: 'https://image.tmdb.org/t/p/w342/a.jpg',
      sourceId: '348',
    });
  });

  it('sends the short API key as a parameter', async () => {
    const key = '0123456789abcdef0123456789abcdef';
    const { fetcher, calls } = fakeFetcher({ results: [] });
    await searchTmdb('series', 'dark', key, fetcher);
    expect(calls[0].url).toBe(`https://api.themoviedb.org/3/search/tv?query=dark&api_key=${key}`);
    expect(calls[0].options?.headers).toBeUndefined();
  });

  it('reads movies and series from one request, without people, and marks the Japanese animation', async () => {
    const { fetcher, calls } = fakeFetcher({
      results: [
        { id: 1, media_type: 'movie', title: 'Your Name.', original_language: 'ja', genre_ids: [16, 18] },
        { id: 1, media_type: 'tv', name: 'Alice in Borderland', original_language: 'ja', genre_ids: [18] },
        { id: 3, media_type: 'person', name: 'Makoto Shinkai' },
      ],
    });
    expect(await searchTmdbAll('x', token, fetcher)).toMatchObject([
      { entry: { type: 'movie', title: 'Your Name.' }, isAnime: true },
      { entry: { type: 'series', title: 'Alice in Borderland' }, isAnime: false },
    ]);
    expect(calls[0].url).toBe('https://api.themoviedb.org/3/search/multi?query=x');
  });

  it('completes a series with its creators and episodes, and a movie with its director', async () => {
    const series = { id: 70523, name: 'Dark', original_name: 'Dark', first_air_date: '2017-12-01', number_of_episodes: 26, created_by: [{ name: 'Baran bo Odar' }] };
    expect(await fetchTmdbDetails('series', '70523', token, fakeFetcher(series).fetcher)).toMatchObject({
      type: 'series',
      creators: ['Baran bo Odar'],
      progressTotal: 26,
    });
    const movie = { id: 348, title: 'Alien', credits: { crew: [{ job: 'Producer', name: 'A' }, { job: 'Director', name: 'Ridley Scott' }] } };
    expect(await fetchTmdbDetails('movie', '348', token, fakeFetcher(movie).fetcher)).toMatchObject({
      creators: ['Ridley Scott'],
      progressTotal: null,
    });
  });
});

describe('seasons of TMDB', () => {
  const seasons = [
    { season_number: 2, episode_count: 8, name: 'Season 2', air_date: '2024-06-16' },
    { season_number: 0, episode_count: 40, name: 'Specials', air_date: '2022-08-01' },
    { season_number: 1, episode_count: 10, name: 'Book One', air_date: '2022-08-21' },
    { season_number: 3, episode_count: 0, name: 'Season 3', air_date: null },
  ];
  const read = (last: object | null) =>
    fetchTmdbSeasons('94997', 'key', fakeFetcher({ seasons, last_episode_to_air: last }).fetcher);

  it('go in order, without the specials and the ones without episodes', async () => {
    expect((await read(null)).seasons).toEqual([
      { number: 1, title: 'Book One', year: 2022, episodes: 10 },
      { number: 2, title: null, year: 2024, episodes: 8 },
    ]);
  });

  it('say how many episodes are out, counting from the first season', async () => {
    expect((await read({ season_number: 2, episode_number: 3 })).released).toBe(13);
    // Numbered from the first season: the season has no more than its own episodes.
    expect((await read({ season_number: 2, episode_number: 18 })).released).toBe(18);
    expect((await read({ season_number: 0, episode_number: 3 })).released).toBeNull();
    expect((await read(null)).released).toBeNull();
  });
});

describe('IGDB', () => {
  it('reads a game and marks no platform if there are several brands', () => {
    const game = {
      id: 119133,
      name: 'Elden Ring',
      first_release_date: 1645747200,
      cover: { image_id: 'co4jni' },
      platforms: [{ abbreviation: 'PC' }, { abbreviation: 'PS5' }],
      involved_companies: [
        { developer: false, company: { name: 'Bandai Namco' } },
        { developer: true, company: { name: 'FromSoftware' } },
      ],
    };
    expect(parseIgdbGame(game)).toMatchObject({
      title: 'Elden Ring',
      creators: ['FromSoftware'],
      platforms: [],
      platform: null,
      releaseYear: 2022,
      coverUrl: 'https://images.igdb.com/igdb/image/upload/t_cover_big/co4jni.jpg',
      sourceId: '119133',
    });
  });

  it('marks the brand of an exclusive game and keeps the text of a platform without a mark', () => {
    const read = (platforms: { abbreviation?: string; name?: string }[]) => parseIgdbGame({ id: 1, name: 'Game', platforms });
    expect(read([{ name: 'Nintendo Switch' }])).toMatchObject({ platforms: ['switch'], platform: null });
    // Several systems of one brand: only the user knows which one is theirs.
    expect(read([{ abbreviation: 'PS4' }, { abbreviation: 'PS5' }])).toMatchObject({ platforms: ['playstation'], platform: null });
    expect(read([{ abbreviation: 'XONE' }, { abbreviation: 'Series X|S' }])).toMatchObject({ platforms: ['xbox'], platform: null });
    expect(read([{ abbreviation: 'PC' }, { abbreviation: 'XONE' }])).toMatchObject({ platforms: [], platform: null });
    expect(read([{ abbreviation: 'PC' }])).toMatchObject({ platforms: [], platform: 'PC' });
  });

  it('does not let quotes break the query', () => {
    expect(igdbQuery('a"; fields *;')).toContain('search "a ; fields *;"; fields name');
  });

  it('calculates when the token expires', async () => {
    const day = 24 * 60 * 60 * 1000;
    const { fetcher } = fakeFetcher({ access_token: 't', expires_in: (10 * day) / 1000 });
    const token = await requestIgdbToken('id', 'secret', 0, fetcher);
    expect(isTokenFresh(token, 8 * day)).toBe(true);
    expect(isTokenFresh(token, 9.5 * day)).toBe(false);
  });
});
