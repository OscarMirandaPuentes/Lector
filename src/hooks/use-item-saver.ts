import { useSQLiteContext } from 'expo-sqlite';
import { useCallback } from 'react';
import { Alert } from 'react-native';

import { queueUpdate } from '@/lib/db/save-queue';
import type { ItemPatch } from '@/lib/types';

// Saves a change in the background. The screen shows it at once, without waiting.
export function useItemSaver(): (id: string, patch: ItemPatch) => void {
  const db = useSQLiteContext();
  return useCallback(
    (id, patch) => {
      queueUpdate(db, id, patch).catch(() => Alert.alert('Not saved', 'The last change could not be saved.'));
    },
    [db],
  );
}
