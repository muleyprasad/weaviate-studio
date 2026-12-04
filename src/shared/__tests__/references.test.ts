import { getReferences, referencesAsProperties } from '../references';

describe('references', () => {
  it('converts references to REST properties, keeping every target', () => {
    const config = { references: [{ name: 'related', targetCollections: ['Video', 'Book'] }] };
    expect(referencesAsProperties(config)).toEqual([
      { name: 'related', dataType: ['Video', 'Book'] },
    ]);
  });

  it('handles configs without references', () => {
    expect(getReferences(undefined)).toEqual([]);
    expect(getReferences({})).toEqual([]);
  });
});
