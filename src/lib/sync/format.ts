// Export file format. It is also the future sync format
// for Google Drive: if it changes, raise EXPORT_SCHEMA_VERSION (CLAUDE.md).

import { cleanPhysical, convertOldPhysical } from '@/lib/physical';
import {
  cleanPhysicalPlatforms,
  cleanPlatforms,
  convertOldCopies,
  convertOldPlatform,
  convertXboxText,
} from '@/lib/platforms';
import { cleanSeasonFinishes, cleanSeasonRatings, isCalendarDate, isFinishDate, ITEM_FORMATS, ITEM_STATUSES, ITEM_TYPES } from '@/lib/tracking';
import type { Item, ItemCondition, ItemSource } from '@/lib/types';

// 1: books only. 2: adds status, format, progress, rating, dates and ownership for every type.
// 3: adds groups. 4: adds Steam achievements. 5: adds the platforms of a game. 6: adds the order and cover of a group.
// 7: adds the volumes of a manga, and the finish date can be only a year.
// 8: adds the formats of the physical copies.
// 9: adds the Xbox mark, the "up to date" status and the ratings of the seasons of a series.
// 10: adds the "skipped" status.
// 11: adds the systems of a game (PS5, PS4...), on which ones it is physical, and when each season was finished.
export const EXPORT_SCHEMA_VERSION = 11;
// Older files are still accepted: the fields they lack get their default value.
const SUPPORTED_VERSIONS: unknown[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, EXPORT_SCHEMA_VERSION];

export type ExportFile = {
  app: 'lector';
  schemaVersion: typeof EXPORT_SCHEMA_VERSION;
  exportedAt: string;
  items: Item[];
};

export class ExportFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ExportFormatError';
  }
}

export function buildExport(items: Item[], now: Date = new Date()): ExportFile {
  return { app: 'lector', schemaVersion: EXPORT_SCHEMA_VERSION, exportedAt: now.toISOString(), items };
}

const ITEM_SOURCES: ItemSource[] = [
  'google_books',
  'open_library',
  'igdb',
  'anilist',
  'tmdb',
  'steam',
  'psn',
  'playnite',
  'manual',
];
const ITEM_CONDITIONS: ItemCondition[] = ['new', 'used'];

function str(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function count(value: unknown, max = Number.MAX_SAFE_INTEGER): number | null {
  const parsed = num(value);
  return parsed !== null && Number.isInteger(parsed) && parsed >= 0 && parsed <= max ? parsed : null;
}

function isDate(value: unknown): value is string {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value));
}

// Version from which Xbox is a mark. Before, it was a text.
const XBOX_VERSION = 9;

// Validates an imported item. Strict with required fields and tolerant with optional ones.
function parseItem(value: unknown, version: number): Item | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  const id = str(v.id);
  const title = str(v.title);
  const type = ITEM_TYPES.find((t) => t === v.type);
  const source = ITEM_SOURCES.find((s) => s === v.source) ?? 'manual';
  if (!id || !title || !type || !isDate(v.createdAt) || !isDate(v.updatedAt)) return null;
  const platform = str(v.platform);
  const owned = typeof v.owned === 'boolean' ? v.owned : true;
  const steamAppId = str(v.steamAppId);
  const barcode = str(v.barcode);
  const marks = !Array.isArray(v.platforms)
    ? convertOldPlatform({ type, owned, source, steamAppId, platform })
    : version < XBOX_VERSION
      ? convertXboxText({ type, owned, platforms: cleanPlatforms(v.platforms), platform })
      : { platforms: cleanPlatforms(v.platforms), platform };
  const physical = Array.isArray(v.physical) ? cleanPhysical(type, v.physical) : convertOldPhysical({ type, owned, barcode });

  return {
    id,
    type,
    barcode,
    title,
    subtitle: str(v.subtitle),
    creators: Array.isArray(v.creators) ? v.creators.filter((c): c is string => typeof c === 'string') : [],
    publisher: str(v.publisher),
    ...marks,
    physicalPlatforms: Array.isArray(v.physicalPlatforms)
      ? cleanPhysicalPlatforms(marks.platforms, v.physicalPlatforms)
      : convertOldCopies({ type, platforms: marks.platforms, physical }),
    physical,
    releaseYear: num(v.releaseYear),
    pageCount: num(v.pageCount),
    language: str(v.language),
    description: str(v.description),
    coverUrl: str(v.coverUrl),
    source,
    sourceId: str(v.sourceId),
    condition: ITEM_CONDITIONS.find((c) => c === v.condition) ?? null,
    notes: str(v.notes),
    status: ITEM_STATUSES.find((s) => s === v.status) ?? null,
    format: ITEM_FORMATS.find((f) => f === v.format) ?? null,
    progress: count(v.progress),
    progressTotal: count(v.progressTotal),
    rating: count(v.rating, 100),
    seasonRatings: Array.isArray(v.seasonRatings) ? cleanSeasonRatings(type, v.seasonRatings) : [],
    seasonFinishes: Array.isArray(v.seasonFinishes) ? cleanSeasonFinishes(type, v.seasonFinishes) : [],
    startedAt: isCalendarDate(v.startedAt) ? v.startedAt : null,
    finishedAt: isFinishDate(v.finishedAt) ? v.finishedAt : null,
    owned,
    groupId: str(v.groupId),
    groupTitle: str(v.groupTitle),
    groupOrder: count(v.groupOrder),
    groupCoverUrl: str(v.groupCoverUrl),
    volume: count(v.volume),
    volumesTotal: count(v.volumesTotal),
    steamAppId,
    achievements: count(v.achievements),
    achievementsTotal: count(v.achievementsTotal),
    createdAt: v.createdAt,
    updatedAt: v.updatedAt,
    deletedAt: isDate(v.deletedAt) ? v.deletedAt : null,
  };
}

// Reads the text of an exported file. Throws ExportFormatError with a message for the user.
export function parseExport(text: string): Item[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new ExportFormatError('The file is not valid JSON.');
  }
  if (typeof data !== 'object' || data === null) {
    throw new ExportFormatError('The file is not a Lector export.');
  }
  const file = data as Record<string, unknown>;
  if (file.app !== 'lector' || !Array.isArray(file.items)) {
    throw new ExportFormatError('The file is not a Lector export.');
  }
  if (!SUPPORTED_VERSIONS.includes(file.schemaVersion)) {
    throw new ExportFormatError(`Unsupported file version (${String(file.schemaVersion)}).`);
  }

  const version = Number(file.schemaVersion);
  const items = file.items.map((value) => parseItem(value, version));
  if (items.some((item) => item === null)) {
    throw new ExportFormatError('The file has incomplete or damaged items.');
  }
  return items as Item[];
}
