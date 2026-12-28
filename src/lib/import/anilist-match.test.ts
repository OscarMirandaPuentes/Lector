import { makeItem } from '@/lib/__fixtures__/item';
import { HttpError } from '@/lib/http';
import type { AnimeCandidate } from '@/lib/lookup/anilist';
import type { NewItemInput } from '@/lib/types';

import { chooseMatch, findAnimeMatches, matchPatch, planMatches, searchTextsFor } from './anilist-match';

jest.mock('expo-crypto', () => ({ randomUUID: () => 'id' }));
jest.mock('expo-secure-store', () => ({}));

const anime = (title: string, overrides = {}) =>
  makeItem({ id: title, type: 'anime', title, format: 'tv', progress: 12, progressTotal: 12, ...overrides });
const candidate = (sourceId: string, title: string, overrides: Partial<NewItemInput> = {}, others: string[] = []): AnimeCandidate => ({
  entry: { type: 'anime', barcode: null, title, source: 'anilist', sourceId, format: 'tv', progressTotal: 12, ...overrides },
  titles: [title, ...others],
});

it('widens the search for titles that lost their symbols', () => {
  expect(searchTextsFor('LuckyStar')).toEqual(['LuckyStar', 'Lucky Star']);
  expect(searchTextsFor('Fate-kaleid liner PrismaIllya')).toEqual([
    'Fate-kaleid liner PrismaIllya',
    'Fate kaleid liner Prisma Illya',
    'Fate kaleid liner',
  ]);
});

describe('chooseMatch', () => {
  it('ignores symbols and accepts alternative titles', () => {
    expect(chooseMatch(anime('LuckyStar'), [candidate('1', 'Lucky\u2606Star'), candidate('2', 'Lucky\u2606Star OVA')])?.sourceId).toBe('1');
    expect(chooseMatch(anime('Shingeki'), [candidate('3', 'Other', {}, ['SHINGEKI'])])?.sourceId).toBe('3');
  });

  it('accepts a different number of episodes if the title is unique', () => {
    expect(chooseMatch(anime('Jujutsu Kaisen', { progressTotal: 58 }), [candidate('1', 'JUJUTSU KAISEN')])?.sourceId).toBe('1');
  });

  it('uses format and episodes to decide, and gives up if it is still unclear', () => {
    const options = [candidate('1', 'X', { format: 'movie' }), candidate('2', 'X')];
    expect(chooseMatch(anime('X'), options)?.sourceId).toBe('2');
    expect(chooseMatch(anime('X'), [candidate('1', 'X'), candidate('2', 'X')])).toBeNull();
    expect(chooseMatch(anime('X'), [candidate('1', 'X 2')])).toBeNull();
  });
});

describe('findAnimeMatches', () => {
  const base = { onProgress: () => {}, isCancelled: () => false };

  it('pauses between groups and tries the wider search only for what was not found', async () => {
    const calls: string[][] = [];
    const waits: number[] = [];
    const { matches, failure } = await findAnimeMatches(['A', 'B', 'C', 'D', 'LuckyStar', 'F'].map((title) => anime(title)), {
      ...base,
      search: async (texts) => {
        calls.push(texts);
        return texts.map((text) => (text === 'LuckyStar' ? [] : [candidate(text, text)]));
      },
      wait: async (ms) => void waits.push(ms),
    });
    expect(calls).toEqual([['A', 'B', 'C', 'D', 'LuckyStar'], ['F', 'Lucky Star']]);
    // 5 searches every 10.5 s stay under 30 per minute.
    expect(waits).toEqual([10500]);
    expect(failure).toBeNull();
    expect(matches.every((match) => match.choice)).toBe(true);
  });

  it('keeps what it found when AniList fails, and stops when cancelled', async () => {
    const items = Array.from({ length: 12 }, (_, index) => anime(`T${index}`));
    let calls = 0;
    const search = async (texts: string[]) => {
      if (++calls === 2) throw new HttpError('server', 'busy', 429);
      return texts.map((text) => [candidate(text, text)]);
    };
    const result = await findAnimeMatches(items, { ...base, search, wait: async () => {} });
    expect(result.failure).toBe('busy');
    expect(result.matches).toHaveLength(5);

    calls = 10;
    expect((await findAnimeMatches(items, { ...base, isCancelled: () => true, search })).matches).toEqual([]);
    expect(calls).toBe(10);
  });
});

describe('saving', () => {
  const entry = candidate('5', 'Fate/Zero', { creators: ['ufotable'], releaseYear: 2011, coverUrl: 'new', subtitle: 'English' }).entry;

  it('fills in only empty fields and never touches the tracking', () => {
    const item = anime('Fate-Zero', { coverUrl: 'mine', progressTotal: null, rating: 90, status: 'completed', format: 'ova' });
    expect(matchPatch(item, entry)).toEqual({
      source: 'anilist',
      sourceId: '5',
      title: 'Fate/Zero',
      subtitle: 'English',
      creators: ['ufotable'],
      releaseYear: 2011,
      progressTotal: 12,
    });
    expect(matchPatch(anime('My own title'), entry)).not.toHaveProperty('title');
  });

  it('does not link two items to the same entry', () => {
    const linked = anime('Linked', { source: 'anilist', sourceId: '9' });
    const [a, b, c] = ['A', 'B', 'C'].map((title) => anime(title));
    const { plan, repeated } = planMatches([linked, a, b, c], [
      { item: a, candidates: [], choice: entry },
      { item: b, candidates: [], choice: entry },
      { item: c, candidates: [], choice: { ...entry, sourceId: '9' } },
    ]);
    expect(plan.update.map(({ item }) => item.id)).toEqual(['A']);
    expect(repeated).toBe(2);
  });
});
