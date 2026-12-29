import store from './__fixtures__/steam-store.json';
import { fetchStoreDetails, parseOwnedGames, parseSharedAppIds, parseSteamProfile, parseStoreItems, resolveSteamId } from './steam';

// steam-store.json is a real response, shortened. The empty owned games response is real too.

describe('parseSteamProfile', () => {
  it('accepts the id, the profile address and the custom name', () => {
    const id = { kind: 'id', steamId: '76561197960287930' };
    expect(parseSteamProfile(' 76561197960287930 ')).toEqual(id);
    expect(parseSteamProfile('https://steamcommunity.com/profiles/76561197960287930/')).toEqual(id);
    expect(parseSteamProfile('https://steamcommunity.com/id/some_name/')).toEqual({ kind: 'name', name: 'some_name' });
    expect(parseSteamProfile('some_name')).toEqual({ kind: 'name', name: 'some_name' });
    expect(parseSteamProfile('')).toBeNull();
    expect(parseSteamProfile('two words')).toBeNull();
  });
});

describe('resolveSteamId', () => {
  it('looks up custom names and returns null if they do not exist', async () => {
    const answer = (response: unknown) => async <T,>() => ({ response }) as T;
    const name = { kind: 'name', name: 'x' } as const;
    expect(await resolveSteamId(name, 'k', answer({ steamid: '76561197960287930', success: 1 }))).toBe('76561197960287930');
    expect(await resolveSteamId(name, 'k', answer({ success: 42, message: 'No match' }))).toBeNull();
  });
});

describe('parseOwnedGames', () => {
  it('tells a hidden library apart from an empty one', () => {
    expect(parseOwnedGames({ response: {} })).toBeNull();
    expect(parseOwnedGames({ response: { game_count: 0 } })).toEqual([]);
  });

  it('keeps the playtime in minutes and leaves it empty if the game was not played', () => {
    const games = parseOwnedGames({
      response: { game_count: 2, games: [{ appid: 620, name: 'Portal 2', playtime_forever: 1590 }, { appid: 70, name: 'Half-Life', playtime_forever: 0 }] },
    });
    expect(games).toMatchObject([
      { title: 'Portal 2', sourceId: '620', progress: 1590, platforms: ['steam'], source: 'steam' },
      { title: 'Half-Life', progress: null },
    ]);
  });
});

describe('games shared by the Steam family', () => {
  it('have no Steam mark, because the user did not buy them', () => {
    const data = {
      response: {
        game_count: 2,
        games: [{ appid: 814380, name: 'Sekiro\u2122: Shadows Die Twice', playtime_forever: 1824, family_shared: true }, { appid: 620, name: 'Portal 2' }],
      },
    };
    expect(parseOwnedGames(data)).toMatchObject([
      { sourceId: '814380', progress: 1824, platforms: [], platform: 'Steam Family', owned: false },
      { sourceId: '620', platforms: ['steam'], owned: true },
    ]);
    expect([...parseSharedAppIds(data)]).toEqual(['814380']);
  });
});

describe('store details', () => {
  it('builds the cover address, including the ones with a folder per version', () => {
    const details = parseStoreItems(store);
    expect(details.get('3837340')).toMatchObject({ creators: ['Square Enix', 'FINE Co., Ltd.'], releaseYear: 2013 });
    expect(details.get('3837340')?.coverUrl).toMatch(
      /^https:\/\/shared\.akamai\.steamstatic\.com\/store_item_assets\/steam\/apps\/3837340\/[0-9a-f]{40}\/library_capsule\.jpg\?t=\d+$/,
    );
    expect(details.get('620')?.coverUrl).toContain('/620/library_600x900.jpg?');
  });

  it('asks in groups of 50 and keeps what it has if one fails', async () => {
    let calls = 0;
    const fetcher = async <T,>(): Promise<T> => {
      if (++calls === 2) throw new Error('down');
      return store as T;
    };
    const ids = Array.from({ length: 120 }, (_, index) => String(index + 1));
    expect((await fetchStoreDetails(ids, fetcher)).size).toBe(3);
    expect(calls).toBe(2);
  });
});
