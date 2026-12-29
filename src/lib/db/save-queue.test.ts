import { openMigrated } from '@/lib/__fixtures__/database';
import { getItemById, insertItem } from '@/lib/db/items';

import { pendingSaves, queueUpdate } from './save-queue';

jest.mock('expo-crypto', () => ({ randomUUID: () => 'id' }));

it('keeps every change when several arrive at once, even if one fails', async () => {
  const db = await openMigrated();
  const { id } = await insertItem(db, { type: 'anime', barcode: null, title: 'Frieren', source: 'manual' });
  void queueUpdate(db, id, { progress: 1 });
  const failed = queueUpdate(db, id, { title: null as unknown as string });
  void queueUpdate(db, id, { notes: 'Great' });
  void queueUpdate(db, id, { progress: 2 });
  await expect(failed).rejects.toThrow();
  await pendingSaves();
  expect(await getItemById(db, id)).toMatchObject({ title: 'Frieren', progress: 2, notes: 'Great' });
});
