// Keys of the services, entered in Settings > Service keys and encrypted on the phone.
// They are not EXPO_PUBLIC_ variables because those are readable inside the app bundle.

import * as SecureStore from 'expo-secure-store';

import type { IgdbToken } from '@/lib/lookup/igdb';

const CREDENTIAL_NAMES = ['tmdb_key', 'igdb_client_id', 'igdb_client_secret', 'steam_key', 'steam_profile'] as const;

export type CredentialName = (typeof CREDENTIAL_NAMES)[number];
export type Credentials = Record<CredentialName, string | null>;

const IGDB_TOKEN = 'igdb_token';

export async function getCredentials(): Promise<Credentials> {
  const entries = await Promise.all(
    CREDENTIAL_NAMES.map(async (name) => [name, await SecureStore.getItemAsync(name)] as const),
  );
  return Object.fromEntries(entries) as Credentials;
}

// An empty value removes the key.
export async function saveCredential(name: CredentialName, value: string): Promise<void> {
  const text = value.trim();
  if (text) await SecureStore.setItemAsync(name, text);
  else await SecureStore.deleteItemAsync(name);
  // The saved token belongs to the previous keys.
  if (name.startsWith('igdb_')) await clearIgdbToken();
}

export async function getIgdbToken(): Promise<IgdbToken | null> {
  const text = await SecureStore.getItemAsync(IGDB_TOKEN);
  return text ? (JSON.parse(text) as IgdbToken) : null;
}

export async function saveIgdbToken(token: IgdbToken): Promise<void> {
  await SecureStore.setItemAsync(IGDB_TOKEN, JSON.stringify(token));
}

export async function clearIgdbToken(): Promise<void> {
  await SecureStore.deleteItemAsync(IGDB_TOKEN);
}
