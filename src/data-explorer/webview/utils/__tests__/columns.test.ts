import { getAllColumnNames, getColumnLabel, getColumnNames, getSelectedVectors } from '../columns';

describe('getColumnLabel', () => {
  const schema = {
    name: 'Viewer',
    references: [{ name: 'watched', targetCollections: ['Video', 'Book'] }],
  };

  it('shows the target collections of cross-references only', () => {
    expect(getColumnLabel('watched', schema)).toBe('watched → Video | Book');
    expect(getColumnLabel('name', schema)).toBe('name');
    expect(getColumnLabel('uuid', schema)).toBe('ID');
  });
});

describe('vector columns', () => {
  const schema = { name: 'Viewer', vectorizerConfig: { title: {}, image: {} } };

  it('are available but not shown by default', () => {
    expect(getColumnNames(schema)).toEqual(['uuid']);
    expect(getAllColumnNames(schema)).toEqual(['uuid', 'vector:title', 'vector:image']);
    expect(getColumnLabel('vector:title', schema)).toBe('Vector: title');
  });

  it('yield the vector names to download', () => {
    expect(getSelectedVectors(['uuid', 'vector:image'])).toEqual(['image']);
    expect(getSelectedVectors([])).toEqual([]);
  });
});
