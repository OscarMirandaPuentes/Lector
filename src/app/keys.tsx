import { File } from 'expo-file-system';
import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Linking, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { ListRow } from '@/components/ui/list-row';
import { SavedField } from '@/components/ui/saved-field';
import { TextButton } from '@/components/ui/text-button';
import { Spacing } from '@/constants/theme';
import { CATALOG_NAME, searchCatalog, type CatalogFailure } from '@/lib/catalog';
import { getCredentials, saveCredential, type CredentialName, type Credentials } from '@/lib/credentials';
import { parseKeysFile } from '@/lib/keys-file';
import type { ItemType } from '@/lib/types';

const TESTED_TYPES: ItemType[] = ['movie', 'game', 'anime'];

const FAILURE_LABEL: Record<CatalogFailure, string> = {
  missing_key: 'No key',
  credentials: 'Key rejected',
  busy: 'Too many requests',
  network: 'No connection',
  server: 'No response',
};

// Keys of the services that need one. Each field saves itself.
export default function KeysScreen() {
  const [keys, setKeys] = useState<Credentials | null>(null);
  // Changes when a file is loaded, so the fields show the new values.
  const [version, setVersion] = useState(0);
  const [fileStatus, setFileStatus] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [results, setResults] = useState<Partial<Record<ItemType, string>>>({});

  useEffect(() => {
    getCredentials()
      .then(setKeys)
      .catch(() => Alert.alert('Service keys', 'The saved keys could not be read.'));
  }, []);

  if (!keys) return null;

  const save = (name: CredentialName) => (text: string) => {
    setResults({});
    saveCredential(name, text).catch(() => Alert.alert('Not saved', 'The key could not be saved.'));
    return null;
  };

  const loadFile = async () => {
    setFileStatus(null);
    setResults({});
    try {
      const picked = await File.pickFileAsync({ mimeTypes: ['text/plain', 'application/octet-stream'] });
      if (picked.canceled) {
        setFileStatus('No file was selected.');
        return;
      }
      const found = Object.entries(parseKeysFile(await picked.result.text())) as [CredentialName, string][];
      for (const [name, value] of found) await saveCredential(name, value);
      setKeys(await getCredentials());
      setVersion((current) => current + 1);
      setFileStatus(
        found.length > 0 ? `${found.length} values saved. You can delete the file from the phone.` : 'No keys found.',
      );
    } catch {
      setFileStatus('The file could not be read or saved.');
    }
  };

  const test = async () => {
    setTesting(true);
    for (const type of TESTED_TYPES) {
      const result = await searchCatalog(type, 'alien');
      setResults((current) => ({ ...current, [type]: result.ok ? 'Works' : FAILURE_LABEL[result.reason] }));
    }
    setTesting(false);
  };

  const secret = { autoCapitalize: 'none', autoCorrect: false, secureTextEntry: true } as const;

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      {/* The first tap outside a field closes the keyboard, which saves the field. */}
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.section}>
          <TextButton icon="document-text-outline" label="Load from file" onPress={() => void loadFile()} />
          {fileStatus && (
            <AppText variant="small" tone="muted">
              {fileStatus}
            </AppText>
          )}
        </View>

        <View style={styles.section}>
          <AppText variant="label" tone="muted">
            TMDB: movies and series
          </AppText>
          <SavedField key={`tmdb-${version}`} {...secret} label="API key or read access token" initialValue={keys.tmdb_key ?? ''} onSave={save('tmdb_key')} />
          <TextButton
            variant="plain"
            icon="open-outline"
            label="Get a TMDB key"
            onPress={() => void Linking.openURL('https://www.themoviedb.org/settings/api')}
          />
        </View>

        <View style={styles.section}>
          <AppText variant="label" tone="muted">
            IGDB: games
          </AppText>
          <SavedField
            key={`client-id-${version}`}
            {...secret}
            secureTextEntry={false}
            label="Twitch client ID"
            initialValue={keys.igdb_client_id ?? ''}
            onSave={save('igdb_client_id')}
          />
          <SavedField key={`client-secret-${version}`} {...secret} label="Twitch client secret" initialValue={keys.igdb_client_secret ?? ''} onSave={save('igdb_client_secret')} />
          <TextButton
            variant="plain"
            icon="open-outline"
            label="Get the Twitch keys"
            onPress={() => void Linking.openURL('https://dev.twitch.tv/console/apps')}
          />
        </View>

        <View style={styles.section}>
          <AppText variant="label" tone="muted">
            Steam: your games
          </AppText>
          <SavedField
            key={`steam-key-${version}`}
            {...secret}
            label="Steam Web API key"
            initialValue={keys.steam_key ?? ''}
            onSave={save('steam_key')}
          />
          <SavedField
            key={`steam-profile-${version}`}
            {...secret}
            secureTextEntry={false}
            label="SteamID or profile address"
            initialValue={keys.steam_profile ?? ''}
            onSave={save('steam_profile')}
          />
          <TextButton
            variant="plain"
            icon="open-outline"
            label="Get the Steam key"
            onPress={() => void Linking.openURL('https://steamcommunity.com/dev/apikey')}
          />
        </View>

        <AppText variant="small" tone="muted">
          All of them are free for personal use. The keys are stored encrypted on this phone and are not part of the exported
          file. AniList needs no key.
        </AppText>

        <View style={styles.section}>
          <TextButton label="Test catalogs" loading={testing} onPress={() => void test()} />
          {TESTED_TYPES.filter((type) => results[type]).map((type) => (
            <ListRow key={type} label={CATALOG_NAME[type]} detail={results[type]} />
          ))}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: Spacing.lg,
    gap: Spacing.xl,
  },
  section: {
    gap: Spacing.sm,
  },
});
