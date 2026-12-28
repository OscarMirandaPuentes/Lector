// Formato del archivo de exportación. Es también el formato de sincronización futura
// con Google Drive: si cambia, se sube EXPORT_SCHEMA_VERSION (CLAUDE.md).

import type { Item, ItemCondition, ItemSource, ItemType } from '@/lib/types';

export const EXPORT_SCHEMA_VERSION = 1;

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

const ITEM_TYPES: ItemType[] = ['book', 'game'];
const ITEM_SOURCES: ItemSource[] = ['google_books', 'open_library', 'igdb', 'manual'];
const ITEM_CONDITIONS: ItemCondition[] = ['new', 'used'];

function str(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function isDate(value: unknown): value is string {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value));
}

// Valida un registro importado. Estricto con los campos obligatorios y tolerante con los opcionales.
function parseItem(value: unknown): Item | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  const id = str(v.id);
  const title = str(v.title);
  const type = ITEM_TYPES.find((t) => t === v.type);
  const source = ITEM_SOURCES.find((s) => s === v.source) ?? 'manual';
  if (!id || !title || !type || !isDate(v.createdAt) || !isDate(v.updatedAt)) return null;

  return {
    id,
    type,
    barcode: str(v.barcode),
    title,
    subtitle: str(v.subtitle),
    creators: Array.isArray(v.creators) ? v.creators.filter((c): c is string => typeof c === 'string') : [],
    publisher: str(v.publisher),
    platform: str(v.platform),
    releaseYear: num(v.releaseYear),
    pageCount: num(v.pageCount),
    language: str(v.language),
    description: str(v.description),
    coverUrl: str(v.coverUrl),
    source,
    sourceId: str(v.sourceId),
    condition: ITEM_CONDITIONS.find((c) => c === v.condition) ?? null,
    notes: str(v.notes),
    createdAt: v.createdAt,
    updatedAt: v.updatedAt,
    deletedAt: isDate(v.deletedAt) ? v.deletedAt : null,
  };
}

// Lee el texto de un archivo exportado. Lanza ExportFormatError con un mensaje para el usuario.
export function parseExport(text: string): Item[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new ExportFormatError('El archivo no es un JSON válido.');
  }
  if (typeof data !== 'object' || data === null) {
    throw new ExportFormatError('El archivo no es una exportación de Lector.');
  }
  const file = data as Record<string, unknown>;
  if (file.app !== 'lector' || !Array.isArray(file.items)) {
    throw new ExportFormatError('El archivo no es una exportación de Lector.');
  }
  if (file.schemaVersion !== EXPORT_SCHEMA_VERSION) {
    throw new ExportFormatError(`Versión de archivo no compatible (${String(file.schemaVersion)}).`);
  }

  const items = file.items.map(parseItem);
  if (items.some((item) => item === null)) {
    throw new ExportFormatError('El archivo tiene registros incompletos o dañados.');
  }
  return items as Item[];
}
