import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useRef } from 'react';
import { Alert } from 'react-native';

import { updateItem } from '@/lib/db/items';
import type { ItemPatch } from '@/lib/types';

// Saves changes in the background, one after the other, so two quick changes never overwrite each other.
// The screen shows each change at once, without waiting for it.
export function useItemSaver() {
  const db = useSQLiteContext();
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const save = useCallback(
    (id: string, patch: ItemPatch) => {
      queue.current = queue.current
        .then(() => updateItem(db, id, patch))
        .catch(() => Alert.alert('Not saved', 'The last change could not be saved.'));
    },
    [db],
  );
  // Resolves when everything that was pending is saved.
  const settled = useCallback(() => queue.current, []);

  return { save, settled };
}
