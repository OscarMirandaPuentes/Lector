import { router } from 'expo-router';

// The list that the last item was opened from. The details read it once, when they open.
let opened: { id: string; ids: string[] } = { id: '', ids: [] };

// Opens the details of an item. "ids" is the list to go through by swiping sideways, in its order; without one, the
// details only show this item.
export function openItem(id: string, ids: string[] = []) {
  opened = { id, ids: ids.includes(id) ? ids : [id] };
  router.push({ pathname: '/item/[id]', params: { id } });
}

// The same in the place of the current screen, such as a form that is already saved.
export function replaceWithItem(id: string) {
  opened = { id, ids: [id] };
  router.replace({ pathname: '/item/[id]', params: { id } });
}

// After Android restarts the app, only the item itself is known.
export function openedList(id: string): string[] {
  return opened.id === id ? opened.ids : [id];
}
