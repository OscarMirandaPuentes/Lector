import { EMPTY_MANUAL_INPUT, validateManualInput } from './manual-input';

describe('validateManualInput', () => {
  it('requires a title and reports every invalid field', () => {
    const result = validateManualInput('book', { ...EMPTY_MANUAL_INPUT, isbn: '123', year: '99', total: 'x' });
    expect(result.ok === false && Object.keys(result.errors).sort()).toEqual(['isbn', 'title', 'total', 'year']);
  });

  it('builds a book with its ISBN and page count', () => {
    const result = validateManualInput('book', {
      ...EMPTY_MANUAL_INPUT,
      isbn: '978-0-307-47472-8',
      title: ' Dune ',
      creator: 'Frank Herbert',
      total: '412',
    });
    expect(result.ok && result.item).toMatchObject({
      barcode: '9780307474728',
      title: 'Dune',
      creators: ['Frank Herbert'],
      pageCount: 412,
      progressTotal: null,
      owned: true,
    });
  });

  it('completes the progress of a finished anime and marks it as not owned', () => {
    const result = validateManualInput('anime', {
      ...EMPTY_MANUAL_INPUT,
      title: 'Cowboy Bebop',
      total: '26',
      format: 'tv',
      status: 'completed',
    });
    expect(result.ok && result.item).toMatchObject({ progress: 26, progressTotal: 26, format: 'tv', owned: false });
  });

  it('ignores fields that the type does not have', () => {
    const result = validateManualInput('movie', { ...EMPTY_MANUAL_INPUT, title: 'Alien', isbn: 'bad', total: 'bad' });
    expect(result.ok && result.item).toMatchObject({ barcode: null, progressTotal: null });
  });
});
