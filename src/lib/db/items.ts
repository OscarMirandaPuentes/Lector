// Repositorio de registros. Es el único lugar que escribe SQL (CLAUDE.md).

import { randomUUID } from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import { planMerge } from '@/lib/sync/merge';
import { buildSearchText, foldText } from '@/lib/text';
import type { Item, ItemCondition, ItemPatch, ItemSource, ItemType, NewItemInput } from '@/lib/types';

type ItemRow = {
  id: string;
  type: string;
  barcode: string | null;
  title: string;
  subtitle: string | null;
  creators: string;
  publisher: string | null;
  platform: string | null;
  release_year: number | null;
  page_count: number | null;
  language: string | null;
  description: string | null;
  cover_url: string | null;
  source: string;
  source_id: string | null;
  condition: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

const COLUMNS =
  'id, type, barcode, title, subtitle, creators, publisher, platform, release_year, page_count, language, ' +
  'description, cover_url, source, source_id, condition, notes, created_at, updated_at, deleted_at';

function parseCreators(value: string): string[] {
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((c): c is string => typeof c === 'string') : [];
  } catch {
    return [];
  }
}

function fromRow(row: ItemRow): Item {
  return {
    id: row.id,
    type: row.type as ItemType,
    barcode: row.barcode,
    title: row.title,
    subtitle: row.subtitle,
    creators: parseCreators(row.creators),
    publisher: row.publisher,
    platform: row.platform,
    releaseYear: row.release_year,
    pageCount: row.page_count,
    language: row.language,
    description: row.description,
    coverUrl: row.cover_url,
    source: row.source as ItemSource,
    sourceId: row.source_id,
    condition: row.condition as ItemCondition | null,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

function searchTextOf(item: Item): string {
  return buildSearchText([item.title, item.subtitle, ...item.creators, item.publisher, item.barcode]);
}

// Valores en el mismo orden que COLUMNS, más raw_json y search_text.
function insertParams(item: Item, rawJson: string | null) {
  return [
    item.id,
    item.type,
    item.barcode,
    item.title,
    item.subtitle,
    JSON.stringify(item.creators),
    item.publisher,
    item.platform,
    item.releaseYear,
    item.pageCount,
    item.language,
    item.description,
    item.coverUrl,
    item.source,
    item.sourceId,
    item.condition,
    item.notes,
    item.createdAt,
    item.updatedAt,
    item.deletedAt,
    rawJson,
    searchTextOf(item),
  ];
}

async function insertRow(db: SQLiteDatabase, item: Item, rawJson: string | null): Promise<void> {
  await db.runAsync(
    `INSERT INTO items (${COLUMNS}, raw_json, search_text)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    insertParams(item, rawJson),
  );
}

// Reemplaza todos los campos sincronizables; conserva raw_json.
async function replaceRow(db: SQLiteDatabase, item: Item): Promise<void> {
  await db.runAsync(
    `UPDATE items SET type = ?, barcode = ?, title = ?, subtitle = ?, creators = ?, publisher = ?, platform = ?,
       release_year = ?, page_count = ?, language = ?, description = ?, cover_url = ?, source = ?, source_id = ?,
       condition = ?, notes = ?, created_at = ?, updated_at = ?, deleted_at = ?, search_text = ?
     WHERE id = ?`,
    [
      item.type,
      item.barcode,
      item.title,
      item.subtitle,
      JSON.stringify(item.creators),
      item.publisher,
      item.platform,
      item.releaseYear,
      item.pageCount,
      item.language,
      item.description,
      item.coverUrl,
      item.source,
      item.sourceId,
      item.condition,
      item.notes,
      item.createdAt,
      item.updatedAt,
      item.deletedAt,
      searchTextOf(item),
      item.id,
    ],
  );
}

function nowIso(): string {
  return new Date().toISOString();
}

export async function getItemById(db: SQLiteDatabase, id: string): Promise<Item | null> {
  const row = await db.getFirstAsync<ItemRow>(`SELECT ${COLUMNS} FROM items WHERE id = ?`, [id]);
  return row ? fromRow(row) : null;
}

export async function findActiveByBarcode(db: SQLiteDatabase, barcode: string): Promise<Item | null> {
  const row = await db.getFirstAsync<ItemRow>(
    `SELECT ${COLUMNS} FROM items WHERE barcode = ? AND deleted_at IS NULL`,
    [barcode],
  );
  return row ? fromRow(row) : null;
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

// Registros activos de un tipo, del más reciente al más antiguo.
// La búsqueda ignora mayúsculas y tildes (ver lib/text.ts).
export async function listItems(db: SQLiteDatabase, type: ItemType, search = ''): Promise<Item[]> {
  const term = foldText(search.trim());
  if (!term) {
    const rows = await db.getAllAsync<ItemRow>(
      `SELECT ${COLUMNS} FROM items WHERE type = ? AND deleted_at IS NULL ORDER BY created_at DESC`,
      [type],
    );
    return rows.map(fromRow);
  }
  const rows = await db.getAllAsync<ItemRow>(
    `SELECT ${COLUMNS} FROM items
     WHERE type = ? AND deleted_at IS NULL AND search_text LIKE ? ESCAPE '\\'
     ORDER BY created_at DESC`,
    [type, `%${escapeLike(term)}%`],
  );
  return rows.map(fromRow);
}

// Último registro activo agregado a mano; sirve de base para el siguiente tomo de una serie.
export async function getLastManualItem(db: SQLiteDatabase, type: ItemType): Promise<Item | null> {
  const row = await db.getFirstAsync<ItemRow>(
    `SELECT ${COLUMNS} FROM items
     WHERE type = ? AND source = 'manual' AND deleted_at IS NULL
     ORDER BY created_at DESC LIMIT 1`,
    [type],
  );
  return row ? fromRow(row) : null;
}

export async function countActiveItems(db: SQLiteDatabase, type: ItemType): Promise<number> {
  const row = await db.getFirstAsync<{ total: number }>(
    'SELECT COUNT(*) AS total FROM items WHERE type = ? AND deleted_at IS NULL',
    [type],
  );
  return row?.total ?? 0;
}

export async function insertItem(db: SQLiteDatabase, input: NewItemInput): Promise<Item> {
  const now = nowIso();
  const item: Item = {
    id: randomUUID(),
    type: input.type,
    barcode: input.barcode,
    title: input.title,
    subtitle: input.subtitle ?? null,
    creators: input.creators ?? [],
    publisher: input.publisher ?? null,
    platform: input.platform ?? null,
    releaseYear: input.releaseYear ?? null,
    pageCount: input.pageCount ?? null,
    language: input.language ?? null,
    description: input.description ?? null,
    coverUrl: input.coverUrl ?? null,
    source: input.source,
    sourceId: input.sourceId ?? null,
    condition: input.condition ?? null,
    notes: input.notes ?? null,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
  await insertRow(db, item, input.rawJson ?? null);
  return item;
}

export async function updateItem(db: SQLiteDatabase, id: string, patch: ItemPatch): Promise<Item | null> {
  const current = await getItemById(db, id);
  if (!current) return null;
  const next: Item = { ...current, ...patch, updatedAt: nowIso() };
  await replaceRow(db, next);
  return next;
}

export async function softDeleteItem(db: SQLiteDatabase, id: string): Promise<void> {
  const now = nowIso();
  await db.runAsync('UPDATE items SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL', [
    now,
    now,
    id,
  ]);
}

// Deshace un borrado lógico. Falla si mientras tanto se guardó otro registro con el mismo código.
export async function restoreItem(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('UPDATE items SET deleted_at = NULL, updated_at = ? WHERE id = ?', [nowIso(), id]);
}

// Todos los registros, incluidos los borrados: los borrados lógicos también se sincronizan.
export async function exportAllItems(db: SQLiteDatabase): Promise<Item[]> {
  const rows = await db.getAllAsync<ItemRow>(`SELECT ${COLUMNS} FROM items ORDER BY created_at ASC`);
  return rows.map(fromRow);
}

export type ImportSummary = { inserted: number; updated: number; skipped: number };

export async function importItems(db: SQLiteDatabase, incoming: Item[]): Promise<ImportSummary> {
  const plan = planMerge(await exportAllItems(db), incoming);
  await db.withTransactionAsync(async () => {
    for (const operation of plan.operations) {
      if (operation.kind === 'insert') await insertRow(db, operation.item, null);
      else await replaceRow(db, operation.item);
    }
  });
  return {
    inserted: plan.operations.filter((operation) => operation.kind === 'insert').length,
    updated: plan.operations.filter((operation) => operation.kind === 'update').length,
    skipped: plan.skipped.length,
  };
}
