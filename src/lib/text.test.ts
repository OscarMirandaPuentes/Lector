import { buildSearchText, foldText } from './text';

describe('foldText', () => {
  it('pasa a minúsculas y quita tildes', () => {
    expect(foldText('Gabriel García Márquez')).toBe('gabriel garcia marquez');
    expect(foldText('PEQUEÑO PINGÜINO')).toBe('pequeno pinguino');
  });
});

describe('buildSearchText', () => {
  it('une las partes no vacías', () => {
    expect(buildSearchText(['Cien años de soledad', null, 'García Márquez', undefined, '9780307474728'])).toBe(
      'cien anos de soledad garcia marquez 9780307474728',
    );
  });
});
