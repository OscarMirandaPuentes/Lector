import { isBookBarcode, isbn10to13, isValidIsbn10, isValidIsbn13, normalizeIsbn, toIsbn13 } from './isbn';

describe('normalizeIsbn', () => {
  it('quita guiones y espacios, y pasa la x a mayúscula', () => {
    expect(normalizeIsbn(' 978-0-307-47472-8 ')).toBe('9780307474728');
    expect(normalizeIsbn('0-8044-2957-x')).toBe('080442957X');
  });
});

describe('isValidIsbn13', () => {
  it('acepta ISBN-13 con dígito de control correcto', () => {
    expect(isValidIsbn13('9780307474728')).toBe(true);
    expect(isValidIsbn13('9788497592208')).toBe(true);
  });

  it('rechaza dígito de control incorrecto o longitud distinta', () => {
    expect(isValidIsbn13('9780307474729')).toBe(false);
    expect(isValidIsbn13('978030747472')).toBe(false);
  });
});

describe('isValidIsbn10', () => {
  it('acepta ISBN-10 válidos, incluido el que termina en X', () => {
    expect(isValidIsbn10('0307474720')).toBe(true);
    expect(isValidIsbn10('080442957X')).toBe(true);
  });

  it('rechaza ISBN-10 inválidos', () => {
    expect(isValidIsbn10('0307474721')).toBe(false);
    expect(isValidIsbn10('X307474720')).toBe(false);
  });
});

describe('isbn10to13', () => {
  it('convierte ISBN-10 a ISBN-13', () => {
    expect(isbn10to13('0307474720')).toBe('9780307474728');
    expect(isbn10to13('080442957X')).toBe('9780804429573');
  });
});

describe('isBookBarcode', () => {
  it('reconoce los prefijos de libro 978 y 979', () => {
    expect(isBookBarcode('9780307474728')).toBe(true);
    expect(isBookBarcode('9791032305690')).toBe(true);
  });

  it('rechaza ISMN (9790), revistas (977) y productos comunes', () => {
    expect(isBookBarcode('9790060115615')).toBe(false);
    expect(isBookBarcode('9770317847001')).toBe(false);
    expect(isBookBarcode('0045496590741')).toBe(false);
  });
});

describe('toIsbn13', () => {
  it('acepta ISBN-13 e ISBN-10 escritos a mano', () => {
    expect(toIsbn13('978-0-307-47472-8')).toBe('9780307474728');
    expect(toIsbn13('0-307-47472-0')).toBe('9780307474728');
  });

  it('devuelve null si no es un ISBN de libro', () => {
    expect(toIsbn13('hola')).toBeNull();
    expect(toIsbn13('0045496590741')).toBeNull();
    expect(toIsbn13('9780307474729')).toBeNull();
  });
});
