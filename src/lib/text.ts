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

const SEPARATORS = /[\s\-_:;.,!?'"/\\()[\]&+*#~\u2010-\u2026\u2600-\u27bf\u2122\u00ae\u00a9]+/g;

// Key to compare titles from different sources: "Fate/Zero", "Fate-Zero" and "FATE ZERO" are the same.
// Symbols count as separators too: "Lucky☆Star" is "Lucky Star".
export function titleKey(value: string): string {
  return foldText(value).replace(SEPARATORS, '');
}

export type TitleWord = { key: string; end: number };

// Words of a title, with the same separators as titleKey. "end" is where each one ends in the original text.
export function titleWords(title: string): TitleWord[] {
  const words: TitleWord[] = [];
  let start = 0;
  const add = (end: number) => {
    if (end > start) words.push({ key: foldText(title.slice(start, end)), end });
  };
  for (const match of title.matchAll(SEPARATORS)) {
    add(match.index);
    start = match.index + match[0].length;
  }
  add(title.length);
  return words;
}

// They tell the parts of a series apart, but are not part of its name.
const PART_WORDS = new Set(['season', 'part', 'episode', 'chapter', 'volume', 'vol', 'cour', 'ova', 'ona', 'movie', 'film', 'special', 'specials']);

export function isPartWord(key: string): boolean {
  return PART_WORDS.has(key);
}

// "3", "03", "3rd" and "iii" are 3. Longer numbers are years or part of the name ("Blade Runner 2049").
export function partNumber(key: string): number | null {
  const digits = key.match(/^(\d{1,3})(st|nd|rd|th)?$/);
  if (digits) return Number(digits[1]);
  const roman = key.match(/^(x{0,3})(ix|iv|v?i{0,3})$/);
  if (!roman || key === '') return null;
  const [, tens, units] = roman;
  const value = units === 'ix' ? 9 : units === 'iv' ? 4 : units.replace('v', 'iiiii').length;
  return tens.length * 10 + value;
}

// How many words two titles share at the start.
export function sharedLength(a: string[], b: string[]): number {
  let length = 0;
  while (length < a.length && length < b.length && a[length] === b[length]) length++;
  return length;
}

// Number of each title in its series, after the words that all of them share: "Rocky", "Rocky II" and "Rocky III" are
// 1, 2 and 3. Null if the numbers do not put them in order: two titles have the same one, or more than one has none.
export function titleNumbers(titles: string[]): number[] | null {
  if (titles.length < 2) return null;
  const all = titles.map((title) => titleWords(title).map(({ key }) => key));
  const shared = Math.min(...all.map((words) => sharedLength(all[0], words)));
  const found = all.map((words) => {
    const word = words.slice(shared).find((key) => !isPartWord(key));
    return word === undefined ? null : partNumber(word);
  });
  if (found.filter((number) => number === null).length > 1) return null;
  const numbers = found.map((number) => number ?? 1);
  return new Set(numbers).size === numbers.length ? numbers : null;
}

// Search text of an item: title, subtitle, creators and barcode.
export function buildSearchText(parts: (string | null | undefined)[]): string {
  return foldText(parts.filter(Boolean).join(' '));
}
