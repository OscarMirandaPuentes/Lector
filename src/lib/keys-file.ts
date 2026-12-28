// Reads the keys from a text file, so they do not have to be typed on the phone.
// Format: a line with the service name, followed by NAME=value lines. Example:
//   TMDB
//   API_KEY=...
//   IGDB
//   CLIENT_ID=...
//   CLIENT_SECRET=...
//   Steam
//   API_KEY=...
//   STEAM_ID=...

import type { CredentialName } from '@/lib/credentials';

// For TMDB, the first one found is used: the short key goes before the long token.
const NAMES: Record<CredentialName, string[]> = {
  tmdb_key: ['TMDB.API_KEY', 'TMDB.CLAVE_API', 'TMDB.TOKEN'],
  igdb_client_id: ['IGDB.CLIENT_ID', 'TWITCH.CLIENT_ID'],
  igdb_client_secret: ['IGDB.CLIENT_SECRET', 'TWITCH.CLIENT_SECRET'],
  steam_key: ['STEAM.API_KEY'],
  steam_profile: ['STEAM.STEAM_ID', 'STEAM.STEAMID', 'STEAM.PROFILE'],
};

export function parseKeysFile(text: string): Partial<Record<CredentialName, string>> {
  const values = new Map<string, string>();
  let service = '';
  for (const line of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const pair = line.match(/^\s*(\w+)\s*=\s*(.*?)\s*$/);
    if (pair) {
      if (pair[2]) values.set(`${service}.${pair[1].toUpperCase()}`, pair[2]);
    } else if (line.trim()) {
      service = line.trim().toUpperCase();
    }
  }

  const found: Partial<Record<CredentialName, string>> = {};
  for (const name of Object.keys(NAMES) as CredentialName[]) {
    const value = NAMES[name].map((key) => values.get(key)).find(Boolean);
    if (value) found[name] = value;
  }
  return found;
}
