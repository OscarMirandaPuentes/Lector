// Normalización de texto para búsquedas: minúsculas y sin tildes,
// así "garcia marquez" encuentra "García Márquez".
// Se usa una tabla propia en lugar de String.normalize para no depender del soporte del motor JS.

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

// Texto de búsqueda de un registro: título, subtítulo, creadores y código de barras.
export function buildSearchText(parts: (string | null | undefined)[]): string {
  return foldText(parts.filter(Boolean).join(' '));
}
