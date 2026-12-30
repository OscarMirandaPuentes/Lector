import { buildSearchText, foldText, partNumber, titleKey, titleNumbers } from './text';

describe('foldText', () => {
  it('lowercases and removes accents', () => {
    expect(foldText('Gabriel García Márquez')).toBe('gabriel garcia marquez');
    expect(foldText('PEQUEÑO PINGÜINO')).toBe('pequeno pinguino');
  });
});

describe('titleKey', () => {
  it('ignores punctuation, spaces, case and trademark signs', () => {
    expect(titleKey('Fate/Zero')).toBe(titleKey('Fate-Zero'));
    expect(titleKey('DARK SOULS\u2122 III')).toBe(titleKey('Dark Souls III'));
    expect(titleKey('Persona 4')).not.toBe(titleKey('Persona 5'));
  });
});

describe('buildSearchText', () => {
  it('joins the non-empty parts', () => {
    expect(buildSearchText(['Cien años de soledad', null, 'García Márquez', undefined, '9780307474728'])).toBe(
      'cien anos de soledad garcia marquez 9780307474728',
    );
  });
});

describe('partNumber', () => {
  it('reads digits, ordinals and roman numerals', () => {
    const words = ['3', '03', '2nd', '112', 'i', 'iv', 'v', 'viii', 'ix', 'x', 'xiv', 'xxi'];
    expect(words.map(partNumber)).toEqual([3, 3, 2, 112, 1, 4, 5, 8, 9, 10, 14, 21]);
  });

  it('leaves out years and words', () => {
    expect(['2049', 'iiii', 'vix', 'dune', ''].map(partNumber)).toEqual([null, null, null, null, null]);
  });
});

describe('titleNumbers', () => {
  it('numbers the titles after the words that they share', () => {
    expect(titleNumbers(['Dimension W, Vol. 2', 'DIMENSION W 01', 'Dimension W 9'])).toEqual([2, 1, 9]);
    expect(titleNumbers(['Star Wars: Episode IV - A New Hope', 'Star Wars: Episode I'])).toEqual([4, 1]);
    // The 2 of "1/2" is part of the name.
    expect(titleNumbers(['Ranma 1/2 (2024) 2nd Season', 'Ranma 1/2 (2024)'])).toEqual([2, 1]);
    expect(titleNumbers(['Final Fantasy X-2', 'Final Fantasy X'])).toEqual([2, 1]);
  });

  it('counts a single title without a number as the first one', () => {
    expect(titleNumbers(['Dark Souls II', 'Dark Souls: Remastered', 'Dark Souls III'])).toEqual([2, 1, 3]);
    expect(titleNumbers(['Alien', 'Alien 3', 'Aliens'])).toBeNull();
    expect(titleNumbers(['Rocky', 'Rocky I'])).toBeNull();
  });

  it('does not use numbers that are repeated or that look like a year', () => {
    expect(titleNumbers(['Persona 3', 'Persona 3 Portable', 'Persona 5'])).toBeNull();
    expect(titleNumbers(['Blade Runner', 'Blade Runner 2049'])).toBeNull();
    expect(titleNumbers(['Dune'])).toBeNull();
  });
});
