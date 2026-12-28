import { buildSearchText, foldText, titleKey } from './text';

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
