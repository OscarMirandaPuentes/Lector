// ISBN utilities. Pure functions, tested in isbn.test.ts.

// Removes hyphens, spaces and any character that is not a digit or X.
export function normalizeIsbn(input: string): string {
  return input.toUpperCase().replace(/[^0-9X]/g, '');
}

// EAN-13 check digit computed from the first 12 digits.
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

// A barcode belongs to a book if it is a valid EAN-13 with prefix 978 or 979.
// Prefix 9790 is ISMN (sheet music), not books.
export function isBookBarcode(code: string): boolean {
  if (!isValidIsbn13(code)) return false;
  return code.startsWith('978') || (code.startsWith('979') && !code.startsWith('9790'));
}

// Converts what the user scanned or typed (ISBN-13 or ISBN-10, with or without hyphens)
// to a book ISBN-13. Returns null if it is not a valid ISBN.
export function toIsbn13(input: string): string | null {
  const code = normalizeIsbn(input);
  if (code.length === 13) return isBookBarcode(code) ? code : null;
  if (code.length === 10 && isValidIsbn10(code)) return isbn10to13(code);
  return null;
}
