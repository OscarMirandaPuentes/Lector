// Text normalization for searches: lowercase and without accents,
// so "garcia marquez" finds "García Márquez".
// Uses its own table instead of String.normalize, to avoid depending on JS engine support.

const FOLD_MAP: Record<string, string> = {
  á: 'a', à: 'a', â: 'a', ä: 'a', ã: 'a', å: 'a',
  é: 'e', è: 'e', ê: 'e', ë: 'e',
  í: 'i', ì: 'i', î: 'i', ï: 'i',
  ó: 'o', ò: 'o', ô: 'o', ö: 'o', õ: 'o',
  ú: 'u', ù: 'u', û: 'u', ü: 'u',
  ñ: 'n', ç: 'c',
};

export function foldText(value: string): string {
  return value.toLowerCase().replace(/[áàâäãåéèêëíìîïóòôöõúùûüñç]/g, (char) => FOLD_MAP[char] ?? char);
}

// Key to compare titles from different sources: "Fate/Zero", "Fate-Zero" and "FATE ZERO" are the same.
// Symbols count as separators too: "Lucky☆Star" is "Lucky Star".
export function titleKey(value: string): string {
  return foldText(value).replace(/[\s\-_:;.,!?'"/\\()[\]&+*#~\u2010-\u2026\u2600-\u27bf\u2122\u00ae\u00a9]+/g, '');
}

// Search text of an item: title, subtitle, creators and barcode.
export function buildSearchText(parts: (string | null | undefined)[]): string {
  return foldText(parts.filter(Boolean).join(' '));
}
