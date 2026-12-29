// Item with default values for tests.

import type { Item } from '@/lib/types';

export function makeItem(overrides: Partial<Item> = {}): Item {
  return {
    id: 'a',
    type: 'book',
    barcode: null,
    title: 'Book',
    subtitle: null,
    creators: [],
    publisher: null,
    platforms: [],
    platform: null,
    releaseYear: null,
    pageCount: null,
    language: null,
    description: null,
    coverUrl: null,
    source: 'manual',
    sourceId: null,
    condition: null,
    notes: null,
    status: null,
    format: null,
    progress: null,
    progressTotal: null,
    rating: null,
    startedAt: null,
    finishedAt: null,
    owned: true,
    groupId: null,
    groupTitle: null,
    steamAppId: null,
    achievements: null,
    achievementsTotal: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    deletedAt: null,
    ...overrides,
  };
}
