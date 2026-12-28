// Ayudas para colecciones por tomos (manga, cómics, sagas).
// Funciones puras, con pruebas en series.test.ts.

import type { Item } from '@/lib/types';

// Números de más de 3 dígitos no se tratan como tomo, para no confundirlos con años ("1984").
const MAX_VOLUME_DIGITS = 3;

// Sube en uno el último número del título: "Chainsaw Man 3" pasa a "Chainsaw Man 4".
// Conserva los ceros a la izquierda ("Vol. 09" pasa a "Vol. 10").
// Devuelve null si el título no termina en un número de tomo reconocible.
export function nextVolumeTitle(title: string): string | null {
  const match = title.match(/^(.*?)(\d+)(\D*)$/);
  if (!match) return null;
  const [, before, digits, after] = match;
  if (digits.length > MAX_VOLUME_DIGITS) return null;
  const next = String(Number(digits) + 1).padStart(digits.length, '0');
  return `${before}${next}${after}`;
}

export type BookDraft = {
  title: string;
  author: string;
  publisher: string;
};

// Borrador para el siguiente libro a partir del último agregado a mano.
// El título solo se propone si tiene número de tomo; autor y editorial se copian siempre.
export function draftFromPrevious(previous: Item): BookDraft {
  return {
    title: nextVolumeTitle(previous.title) ?? '',
    author: previous.creators.join(', '),
    publisher: previous.publisher ?? '',
  };
}
