// Mezcla de colecciones. La usa la importación de respaldos y la usará la sincronización con Google Drive.
// Reglas:
// - Los registros se identifican por id.
// - Gana la versión con updatedAt más reciente; a igualdad, se queda la local.
// - Los borrados lógicos (deletedAt) se tratan como un cambio más, así que se propagan.
// - Nunca quedan dos registros activos con el mismo código de barras: el entrante se omite.

import type { Item } from '@/lib/types';

export type MergeOperation = { kind: 'insert' | 'update'; item: Item };

export type MergePlan = {
  // En el mismo orden en que deben aplicarse.
  operations: MergeOperation[];
  skipped: Item[];
};

function isNewer(candidate: string, current: string): boolean {
  return Date.parse(candidate) > Date.parse(current);
}

export function planMerge(local: Item[], incoming: Item[]): MergePlan {
  const byId = new Map(local.map((item) => [item.id, item]));
  const activeBarcodes = new Map<string, string>();
  for (const item of local) {
    if (!item.deletedAt && item.barcode) activeBarcodes.set(item.barcode, item.id);
  }

  const plan: MergePlan = { operations: [], skipped: [] };
  for (const item of incoming) {
    const current = byId.get(item.id);
    if (current && !isNewer(item.updatedAt, current.updatedAt)) continue;

    if (!item.deletedAt && item.barcode) {
      const owner = activeBarcodes.get(item.barcode);
      if (owner && owner !== item.id) {
        plan.skipped.push(item);
        continue;
      }
    }

    // Actualiza el registro de códigos activos con la nueva versión.
    if (current?.barcode && activeBarcodes.get(current.barcode) === item.id) {
      activeBarcodes.delete(current.barcode);
    }
    if (!item.deletedAt && item.barcode) activeBarcodes.set(item.barcode, item.id);

    plan.operations.push({ kind: current ? 'update' : 'insert', item });
    byId.set(item.id, item);
  }
  return plan;
}
