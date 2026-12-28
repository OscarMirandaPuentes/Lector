import { isBookBarcode, isbn10to13, isValidIsbn10, isValidIsbn13, normalizeIsbn, toIsbn13 } from './isbn';

describe('normalizeIsbn', () => {
  it('removes hyphens and spaces, and uppercases the x', () => {
    expect(normalizeIsbn(' 978-0-307-47472-8 ')).toBe('9780307474728');
    expect(normalizeIsbn('0-8044-2957-x')).toBe('080442957X');
  });
});

describe('isValidIsbn13', () => {
  it('accepts ISBN-13 with a correct check digit', () => {
    expect(isValidIsbn13('9780307474728')).toBe(true);
    expect(isValidIsbn13('9788497592208')).toBe(true);
  });

  it('rejects a wrong check digit or a different length', () => {
    expect(isValidIsbn13('9780307474729')).toBe(false);
    expect(isValidIsbn13('978030747472')).toBe(false);
  });
});

describe('isValidIsbn10', () => {
  it('accepts valid ISBN-10, including one ending in X', () => {
    expect(isValidIsbn10('0307474720')).toBe(true);
    expect(isValidIsbn10('080442957X')).toBe(true);
  });

  it('rejects invalid ISBN-10', () => {
    expect(isValidIsbn10('0307474721')).toBe(false);
    expect(isValidIsbn10('X307474720')).toBe(false);
  });
});

describe('isbn10to13', () => {
  it('converts ISBN-10 to ISBN-13', () => {
    expect(isbn10to13('0307474720')).toBe('9780307474728');
    expect(isbn10to13('080442957X')).toBe('9780804429573');
  });
});

describe('isBookBarcode', () => {
  it('recognizes the book prefixes 978 and 979', () => {
    expect(isBookBarcode('9780307474728')).toBe(true);
    expect(isBookBarcode('9791032305690')).toBe(true);
  });

  it('rejects ISMN (9790), magazines (977) and ordinary products', () => {
    expect(isBookBarcode('9790060115615')).toBe(false);
    expect(isBookBarcode('9770317847001')).toBe(false);
    expect(isBookBarcode('0045496590741')).toBe(false);
  });
});

describe('toIsbn13', () => {
  it('accepts hand-typed ISBN-13 and ISBN-10', () => {
    expect(toIsbn13('978-0-307-47472-8')).toBe('9780307474728');
    expect(toIsbn13('0-307-47472-0')).toBe('9780307474728');
  });

  it('returns null if it is not a book ISBN', () => {
    expect(toIsbn13('hello')).toBeNull();
    expect(toIsbn13('0045496590741')).toBeNull();
    expect(toIsbn13('9780307474729')).toBeNull();
  });
});
