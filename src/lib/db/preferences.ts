// Small view preferences of this phone. They are not part of the collection, so they are not exported or synced.

import Storage from 'expo-sqlite/kv-store';

export type ItemsView = 'list' | 'covers';

const ITEMS_VIEW_KEY = 'items-view';

export async function getItemsView(): Promise<ItemsView> {
  return (await Storage.getItem(ITEMS_VIEW_KEY)) === 'covers' ? 'covers' : 'list';
}

export async function saveItemsView(view: ItemsView): Promise<void> {
  await Storage.setItem(ITEMS_VIEW_KEY, view);
}
