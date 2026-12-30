// Small view preferences of this phone. They are not part of the collection, so they are not exported or synced.

import Storage from 'expo-sqlite/kv-store';

import { parseSort, type SortOrder } from '@/lib/filters';
import type { SteamRefresh } from '@/lib/home';

export type ItemsView = 'list' | 'covers';

const ITEMS_VIEW_KEY = 'items-view';

export async function getItemsView(): Promise<ItemsView> {
  return (await Storage.getItem(ITEMS_VIEW_KEY)) === 'covers' ? 'covers' : 'list';
}

export async function saveItemsView(view: ItemsView): Promise<void> {
  await Storage.setItem(ITEMS_VIEW_KEY, view);
}

const SORT_ORDER_KEY = 'sort-order';

export async function getSortOrder(): Promise<SortOrder> {
  return parseSort(await Storage.getItem(SORT_ORDER_KEY));
}

export async function saveSortOrder(sort: SortOrder): Promise<void> {
  await Storage.setItem(SORT_ORDER_KEY, sort);
}

const STEAM_REFRESH_KEY = 'steam-refresh';

// Null if Home was never updated from Steam.
export async function getSteamRefresh(): Promise<SteamRefresh | null> {
  const text = await Storage.getItem(STEAM_REFRESH_KEY);
  return text ? (JSON.parse(text) as SteamRefresh) : null;
}

export async function saveSteamRefresh(refresh: SteamRefresh): Promise<void> {
  await Storage.setItem(STEAM_REFRESH_KEY, JSON.stringify(refresh));
}
