// Utilidades de ISBN. Funciones puras, con pruebas en isbn.test.ts.

// Quita guiones, espacios y cualquier carácter que no sea dígito o X.
export function normalizeIsbn(input: string): string {
  return input.toUpperCase().replace(/[^0-9X]/g, '');
}

// Dígito de control EAN-13 a partir de los 12 primeros dígitos.
function ean13CheckDigit(first12: string): number {
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(first12[i]) * (i % 2 === 0 ? 1 : 3);
  }
  return (10 - (sum % 10)) % 10;
}

export function isValidIsbn13(code: string): boolean {
  return /^\d{13}$/.test(code) && ean13CheckDigit(code) === Number(code[12]);
}

export function isValidIsbn10(code: string): boolean {
  if (!/^\d{9}[\dX]$/.test(code)) return false;
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    const value = code[i] === 'X' ? 10 : Number(code[i]);
    sum += value * (10 - i);
  }
  return sum % 11 === 0;
}

export function isbn10to13(isbn10: string): string {
  const first12 = `978${isbn10.slice(0, 9)}`;
  return `${first12}${ean13CheckDigit(first12)}`;
}

// Un código de barras es de libro si es un EAN-13 válido con prefijo 978 o 979.
// El prefijo 9790 es ISMN (partituras), no libros.
export function isBookBarcode(code: string): boolean {
  if (!isValidIsbn13(code)) return false;
  return code.startsWith('978') || (code.startsWith('979') && !code.startsWith('9790'));
}

// Convierte lo escaneado o escrito por el usuario (ISBN-13 o ISBN-10, con o sin guiones)
// a un ISBN-13 de libro. Devuelve null si no es un ISBN válido.
export function toIsbn13(input: string): string | null {
  const code = normalizeIsbn(input);
  if (code.length === 13) return isBookBarcode(code) ? code : null;
  if (code.length === 10 && isValidIsbn10(code)) return isbn10to13(code);
  return null;
}
