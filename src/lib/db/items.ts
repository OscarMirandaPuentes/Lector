// Item repository. The only place that writes SQL (CLAUDE.md).

import { randomUUID } from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import type { ImportPlan } from '@/lib/import/plan';
import { cleanPhysical } from '@/lib/physical';
import { cleanPhysicalPlatforms, cleanPlatforms } from '@/lib/platforms';
import { planMerge } from '@/lib/sync/merge';
import { buildSearchText, foldText, titleKey } from '@/lib/text';
import { cleanSeasonFinishes, cleanSeasonRatings } from '@/lib/tracking';
import type {
  Item,
  ItemCondition,
  ItemFormat,
  ItemPatch,
  ItemSource,
  ItemStatus,
  ItemType,
  NewItemInput,
} from '@/lib/types';

type ItemRow = {
  id: string;
  type: string;
  barcode: string | null;
  title: string;
  subtitle: string | null;
  creators: string;
  publisher: string | null;
  platforms: string;
  platform: string | null;
  physical_platforms: string;
  physical: string;
  release_year: number | null;
  page_count: number | null;
  language: string | null;
  description: string | null;
  cover_url: string | null;
  source: string;
  source_id: string | null;
  condition: string | null;
  notes: string | null;
  status: string | null;
  format: string | null;
  progress: number | null;
  progress_total: number | null;
  rating: number | null;
  season_ratings: string;
  season_finishes: string;
  started_at: string | null;
  finished_at: string | null;
  owned: number;
  group_id: string | null;
  group_title: string | null;
  group_order: number | null;
  group_cover_url: string | null;
  volume: number | null;
  volumes_total: number | null;
  steam_app_id: string | null;
  achievements: number | null;
  achievements_total: number | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

const COLUMNS =
  'id, type, barcode, title, subtitle, creators, publisher, platforms, platform, physical_platforms, physical, release_year, ' +
  'page_count, language, description, cover_url, source, source_id, condition, notes, status, format, progress, progress_total, rating, ' +
  'season_ratings, season_finishes, started_at, finished_at, owned, group_id, group_title, group_order, group_cover_url, ' +
  'volume, volumes_total, steam_app_id, achievements, achievements_total, created_at, updated_at, deleted_at';

function parseList(value: string): unknown[] {
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function parseTextList(value: string): string[] {
  return parseList(value).filter((entry): entry is string => typeof entry === 'string');
}

function fromRow(row: ItemRow): Item {
  const platforms = cleanPlatforms(parseTextList(row.platforms));
  return {
    id: row.id,
    type: row.type as ItemType,
    barcode: row.barcode,
    title: row.title,
    subtitle: row.subtitle,
    creators: parseTextList(row.creators),
    publisher: row.publisher,
    platforms,
    platform: row.platform,
    physicalPlatforms: cleanPhysicalPlatforms(platforms, parseTextList(row.physical_platforms)),
    physical: cleanPhysical(row.type as ItemType, parseTextList(row.physical)),
    releaseYear: row.release_year,
    pageCount: row.page_count,
    language: row.language,
    description: row.description,
    coverUrl: row.cover_url,
    source: row.source as ItemSource,
    sourceId: row.source_id,
    condition: row.condition as ItemCondition | null,
    notes: row.notes,
    status: row.status as ItemStatus | null,
    format: row.format as ItemFormat | null,
    progress: row.progress,
    progressTotal: row.progress_total,
    rating: row.rating,
    seasonRatings: cleanSeasonRatings(row.type as ItemType, parseList(row.season_ratings)),
    seasonFinishes: cleanSeasonFinishes(row.type as ItemType, parseList(row.season_finishes)),
    startedAt: row.started_at,
    finishedAt: row.finished_at,
    owned: row.owned === 1,
    groupId: row.group_id,
    groupTitle: row.group_title,
    groupOrder: row.group_order,
    groupCoverUrl: row.group_cover_url,
    volume: row.volume,
    volumesTotal: row.volumes_total,
    steamAppId: row.steam_app_id,
    achievements: row.achievements,
    achievementsTotal: row.achievements_total,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

function searchTextOf(item: Item): string {
  return buildSearchText([item.title, item.subtitle, ...item.creators, item.publisher, item.barcode]);
}

// Values in the same order as COLUMNS, plus the local-only columns.
function insertParams(item: Item, rawJson: string | null, fetchedAt: string | null) {
  return [
    item.id,
    item.type,
    item.barcode,
    item.title,
    item.subtitle,
    JSON.stringify(item.creators),
    item.publisher,
    JSON.stringify(item.platforms),
    item.platform,
    JSON.stringify(item.physicalPlatforms),
    JSON.stringify(item.physical),
    item.releaseYear,
    item.pageCount,
    item.language,
    item.description,
    item.coverUrl,
    item.source,
    item.sourceId,
    item.condition,
    item.notes,
    item.status,
    item.format,
    item.progress,
    item.progressTotal,
    item.rating,
    JSON.stringify(item.seasonRatings),
    JSON.stringify(item.seasonFinishes),
    item.startedAt,
    item.finishedAt,
    item.owned ? 1 : 0,
    item.groupId,
    item.groupTitle,
    item.groupOrder,
    item.groupCoverUrl,
    item.volume,
    item.volumesTotal,
    item.steamAppId,
    item.achievements,
    item.achievementsTotal,
    item.createdAt,
    item.updatedAt,
    item.deletedAt,
    rawJson,
    searchTextOf(item),
    fetchedAt,
  ];
}

// fetchedAt is when the data came from the API; null if it is unknown.
async function insertRow(
  db: SQLiteDatabase,
  item: Item,
  rawJson: string | null,
  fetchedAt: string | null,
): Promise<void> {
  const params = insertParams(item, rawJson, fetchedAt);
  await db.runAsync(
    `INSERT INTO items (${COLUMNS}, raw_json, search_text, fetched_at)
     VALUES (${params.map(() => '?').join(', ')})`,
    params,
  );
}

// Replaces every syncable field; keeps raw_json.
async function replaceRow(db: SQLiteDatabase, item: Item): Promise<void> {
  await db.runAsync(
    `UPDATE items SET type = ?, barcode = ?, title = ?, subtitle = ?, creators = ?, publisher = ?, platforms = ?,
       platform = ?, physical_platforms = ?, physical = ?, release_year = ?, page_count = ?, language = ?, description = ?, cover_url = ?, source = ?, source_id = ?,
       condition = ?, notes = ?, status = ?, format = ?, progress = ?, progress_total = ?, rating = ?, season_ratings = ?, season_finishes = ?,
       started_at = ?, finished_at = ?, owned = ?, group_id = ?, group_title = ?, group_order = ?,
       group_cover_url = ?, volume = ?, volumes_total = ?, steam_app_id = ?, achievements = ?, achievements_total = ?,
       created_at = ?, updated_at = ?, deleted_at = ?, search_text = ?
     WHERE id = ?`,
    [
      item.type,
      item.barcode,
      item.title,
      item.subtitle,
      JSON.stringify(item.creators),
      item.publisher,
      JSON.stringify(item.platforms),
      item.platform,
      JSON.stringify(item.physicalPlatforms),
      JSON.stringify(item.physical),
      item.releaseYear,
      item.pageCount,
      item.language,
      item.description,
      item.coverUrl,
      item.source,
      item.sourceId,
      item.condition,
      item.notes,
      item.status,
      item.format,
      item.progress,
      item.progressTotal,
      item.rating,
      JSON.stringify(item.seasonRatings),
      JSON.stringify(item.seasonFinishes),
      item.startedAt,
      item.finishedAt,
      item.owned ? 1 : 0,
      item.groupId,
      item.groupTitle,
      item.groupOrder,
      item.groupCoverUrl,
      item.volume,
      item.volumesTotal,
      item.steamAppId,
      item.achievements,
      item.achievementsTotal,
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

export async function findActiveBySource(
  db: SQLiteDatabase,
  type: ItemType,
  source: ItemSource,
  sourceId: string,
): Promise<Item | null> {
  const row = await db.getFirstAsync<ItemRow>(
    `SELECT ${COLUMNS} FROM items WHERE type = ? AND source = ? AND source_id = ? AND deleted_at IS NULL`,
    [type, source, sourceId],
  );
  return row ? fromRow(row) : null;
}

// Where each item came from, to know which results of a search are already in the collection.
export type SavedRef = Pick<Item, 'id' | 'type' | 'source' | 'sourceId' | 'barcode'>;

export async function listSavedRefs(db: SQLiteDatabase): Promise<SavedRef[]> {
  return db.getAllAsync<SavedRef>(
    `SELECT id, type, source, source_id AS sourceId, barcode FROM items
     WHERE deleted_at IS NULL AND (source_id IS NOT NULL OR barcode IS NOT NULL)`,
  );
}

// Active item of the same type whose title or subtitle matches any of the given titles.
export async function findSimilarTitle(
  db: SQLiteDatabase,
  type: ItemType,
  titles: (string | null | undefined)[],
): Promise<Item | null> {
  const wanted = new Set(titles.map((title) => titleKey(title ?? '')).filter(Boolean));
  const rows = await db.getAllAsync<{ id: string; title: string; subtitle: string | null }>(
    'SELECT id, title, subtitle FROM items WHERE type = ? AND deleted_at IS NULL',
    [type],
  );
  const match = rows.find((row) => wanted.has(titleKey(row.title)) || wanted.has(titleKey(row.subtitle ?? '')));
  return match ? getItemById(db, match.id) : null;
}

// Items from a source whose data was fetched before the given time, or at an unknown time.
export async function listStaleItems(
  db: SQLiteDatabase,
  source: ItemSource,
  before: string,
  limit: number,
): Promise<Item[]> {
  const rows = await db.getAllAsync<ItemRow>(
    `SELECT ${COLUMNS} FROM items
     WHERE source = ? AND source_id IS NOT NULL AND deleted_at IS NULL AND (fetched_at IS NULL OR fetched_at < ?)
     ORDER BY fetched_at ASC LIMIT ?`,
    [source, before, limit],
  );
  return rows.map(fromRow);
}

export async function markFetched(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('UPDATE items SET fetched_at = ? WHERE id = ?', [nowIso(), id]);
}

// The list of episodes of an item, as text. It is only a copy of what the catalog says, so updated_at stays.
export async function getEpisodesText(db: SQLiteDatabase, id: string): Promise<string | null> {
  const row = await db.getFirstAsync<{ episodes: string | null }>('SELECT episodes FROM items WHERE id = ?', [id]);
  return row?.episodes ?? null;
}

export async function saveEpisodesText(db: SQLiteDatabase, id: string, text: string): Promise<void> {
  await db.runAsync('UPDATE items SET episodes = ? WHERE id = ?', [text, id]);
}

// The seasons of a series, as text. The same kind of copy.
export async function getSeasonsText(db: SQLiteDatabase, id: string): Promise<string | null> {
  const row = await db.getFirstAsync<{ seasons: string | null }>('SELECT seasons FROM items WHERE id = ?', [id]);
  return row?.seasons ?? null;
}

export async function saveSeasonsText(db: SQLiteDatabase, id: string, text: string): Promise<void> {
  await db.runAsync('UPDATE items SET seasons = ? WHERE id = ?', [text, id]);
}

// Both copies are asked again to the catalog when they are needed.
export async function clearCatalogCopies(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('UPDATE items SET episodes = NULL, seasons = NULL WHERE id = ?', [id]);
}

const placeholders = (values: unknown[]) => values.map(() => '?').join(', ');

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

// A book whose group has a manga is one of its volumes.
const IS_VOLUME = `(items.type = 'book' AND EXISTS (SELECT 1 FROM items AS manga WHERE manga.type = 'manga'
  AND manga.group_id = items.group_id AND manga.deleted_at IS NULL))`;

export type ItemFilter = {
  type?: ItemType | null;
  status?: ItemStatus | null;
  search?: string;
  // The volumes of a manga have its type, so they are found with it and not among the books.
  followSeries?: boolean;
  // The newest ones, up to this number.
  limit?: number;
};

// Active items that match the filter, newest first. The Collection has more filters, in lib/filters.ts.
// The search ignores case and accents (see lib/text.ts).
export async function listItems(db: SQLiteDatabase, filter: ItemFilter = {}): Promise<Item[]> {
  const conditions = ['deleted_at IS NULL'];
  const params: (string | number | null)[] = [];
  if (filter.type) {
    const withVolumes = filter.type === 'manga' ? `OR ${IS_VOLUME}` : `AND NOT ${IS_VOLUME}`;
    conditions.push(`(type = ? ${filter.followSeries ? withVolumes : ''})`);
    params.push(filter.type);
  }
  if (filter.status) {
    conditions.push('status = ?');
    params.push(filter.status);
  }
  const term = foldText((filter.search ?? '').trim());
  if (term) {
    conditions.push("search_text LIKE ? ESCAPE '\\'");
    params.push(`%${escapeLike(term)}%`);
  }
  if (filter.limit !== undefined) params.push(filter.limit);
  const rows = await db.getAllAsync<ItemRow>(
    `SELECT ${COLUMNS} FROM items WHERE ${conditions.join(' AND ')} ORDER BY created_at DESC, title ASC
     ${filter.limit === undefined ? '' : 'LIMIT ?'}`,
    params,
  );
  return rows.map(fromRow);
}

// Active items of a group (see lib/groups.ts).
export async function listGroup(db: SQLiteDatabase, groupId: string): Promise<Item[]> {
  const rows = await db.getAllAsync<ItemRow>(
    `SELECT ${COLUMNS} FROM items WHERE group_id = ? AND deleted_at IS NULL`,
    [groupId],
  );
  return rows.map(fromRow);
}

// Active games linked to any of these Steam apps.
export async function listSteamGames(db: SQLiteDatabase, appIds: string[]): Promise<Item[]> {
  if (appIds.length === 0) return [];
  const marks = placeholders(appIds);
  const rows = await db.getAllAsync<ItemRow>(
    `SELECT ${COLUMNS} FROM items
     WHERE type = 'game' AND deleted_at IS NULL
       AND ((source = 'steam' AND source_id IN (${marks})) OR steam_app_id IN (${marks}))`,
    [...appIds, ...appIds],
  );
  return rows.map(fromRow);
}

// Last active item added manually; the starting point for the next volume of a series.
export async function getLastManualItem(db: SQLiteDatabase, type: ItemType): Promise<Item | null> {
  const row = await db.getFirstAsync<ItemRow>(
    `SELECT ${COLUMNS} FROM items
     WHERE type = ? AND source = 'manual' AND deleted_at IS NULL
     ORDER BY created_at DESC LIMIT 1`,
    [type],
  );
  return row ? fromRow(row) : null;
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
    platforms: input.platforms ?? [],
    platform: input.platform ?? null,
    physicalPlatforms: input.physicalPlatforms ?? [],
    physical: input.physical ?? [],
    releaseYear: input.releaseYear ?? null,
    pageCount: input.pageCount ?? null,
    language: input.language ?? null,
    description: input.description ?? null,
    coverUrl: input.coverUrl ?? null,
    source: input.source,
    sourceId: input.sourceId ?? null,
    condition: input.condition ?? null,
    notes: input.notes ?? null,
    status: input.status ?? null,
    format: input.format ?? null,
    progress: input.progress ?? null,
    progressTotal: input.progressTotal ?? null,
    rating: input.rating ?? null,
    seasonRatings: input.seasonRatings ?? [],
    seasonFinishes: input.seasonFinishes ?? [],
    startedAt: input.startedAt ?? null,
    finishedAt: input.finishedAt ?? null,
    owned: input.owned ?? true,
    groupId: input.groupId ?? null,
    groupTitle: input.groupTitle ?? null,
    groupOrder: input.groupOrder ?? null,
    groupCoverUrl: input.groupCoverUrl ?? null,
    volume: input.volume ?? null,
    volumesTotal: input.volumesTotal ?? null,
    steamAppId: input.steamAppId ?? null,
    achievements: input.achievements ?? null,
    achievementsTotal: input.achievementsTotal ?? null,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
  await insertRow(db, item, input.rawJson ?? null, input.source === 'manual' ? null : now);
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
  await softDeleteItems(db, [id]);
}

// All of them or, if something fails, none.
export async function softDeleteItems(db: SQLiteDatabase, ids: string[]): Promise<void> {
  const now = nowIso();
  await db.runAsync(
    `UPDATE items SET deleted_at = ?, updated_at = ? WHERE id IN (${placeholders(ids)}) AND deleted_at IS NULL`,
    [now, now, ...ids],
  );
}

// Reverts softDeleteItems. Fails if another item with the same barcode or source was saved in the meantime.
export async function restoreItems(db: SQLiteDatabase, ids: string[]): Promise<void> {
  await db.runAsync(`UPDATE items SET deleted_at = NULL, updated_at = ? WHERE id IN (${placeholders(ids)})`, [
    nowIso(),
    ...ids,
  ]);
}

// Empties the library for good. The only place that removes rows: soft-deleted items would block
// importing an older backup again, because the deletion is newer than the backup.
export async function eraseAllItems(db: SQLiteDatabase): Promise<void> {
  await db.runAsync('DELETE FROM items');
}

// Every item, including deleted ones: soft deletes are synced too.
export async function exportAllItems(db: SQLiteDatabase): Promise<Item[]> {
  const rows = await db.getAllAsync<ItemRow>(`SELECT ${COLUMNS} FROM items ORDER BY created_at ASC`);
  return rows.map(fromRow);
}

// Saves an import from a store (lib/import/) all at once: if something fails, nothing changes.
export async function applyImport(db: SQLiteDatabase, plan: ImportPlan): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const entry of plan.add) await insertItem(db, entry);
    for (const { item, patch } of plan.update) await updateItem(db, item.id, patch);
  });
}

export type ImportSummary = { inserted: number; updated: number; skipped: number };

export async function importItems(db: SQLiteDatabase, incoming: Item[]): Promise<ImportSummary> {
  const plan = planMerge(await exportAllItems(db), incoming);
  await db.withTransactionAsync(async () => {
    for (const operation of plan.operations) {
      if (operation.kind === 'insert') await insertRow(db, operation.item, null, null);
      else await replaceRow(db, operation.item);
    }
  });
  return {
    inserted: plan.operations.filter((operation) => operation.kind === 'insert').length,
    updated: plan.operations.filter((operation) => operation.kind === 'update').length,
    skipped: plan.skipped.length,
  };
}
