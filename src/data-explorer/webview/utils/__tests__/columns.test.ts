import { getColumnLabel } from '../columns';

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
