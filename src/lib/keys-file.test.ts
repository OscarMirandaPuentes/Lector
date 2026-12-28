import { parseKeysFile } from './keys-file';

describe('parseKeysFile', () => {
  it('reads each service, ignoring titles, empty lines and unknown keys', () => {
    const text = [
      '\uFEFFMY KEYS', '', 'TMDB', '', 'TOKEN=long', '', 'CLAVE_API=short', '', 'IGDB', 'CLIENT_ID=id', 'CLIENT_SECRET = secret ',
      'Steam', 'API_KEY=steam', 'STEAM_ID=https://steamcommunity.com/id/me/', 'Google Books', 'API_KEY=google',
    ].join('\r\n');
    expect(parseKeysFile(text)).toEqual({
      tmdb_key: 'short',
      igdb_client_id: 'id',
      igdb_client_secret: 'secret',
      steam_key: 'steam',
      steam_profile: 'https://steamcommunity.com/id/me/',
    });
  });

  it('uses the TMDB token if there is no short key, and skips empty values', () => {
    expect(parseKeysFile('TMDB\nAPI_KEY=\nTOKEN=long')).toEqual({ tmdb_key: 'long' });
    expect(parseKeysFile('hello')).toEqual({});
  });
});
