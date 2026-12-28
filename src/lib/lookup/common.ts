// Helpers shared by the API parsers.

export function clean(value?: string | null): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export function cleanList(values: (string | null | undefined)[]): string[] {
  return values.map((value) => clean(value)).filter((value): value is string => value !== null);
}

export function parseYear(value?: string | null): number | null {
  const match = value?.match(/\b(\d{4})\b/);
  return match ? Number(match[1]) : null;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' };

// AniList sends its descriptions with simple HTML.
export function htmlToText(value?: string | null): string | null {
  if (!value) return null;
  const text = value
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#?\w+);/g, (entity, name: string) => ENTITIES[name] ?? entity)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n');
  return clean(text);
}
