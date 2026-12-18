import { boostRequestFromSearch } from '../boost';

const base = {
  enabled: true,
  weight: 0.5,
  depth: 100,
  condition: { kind: 'propertyValue' as const, property: ' likes ', modifier: 'log1p' as const },
};

describe('boostRequestFromSearch', () => {
  it('trims the property and keeps the blend settings', () => {
    expect(boostRequestFromSearch(base)).toEqual({
      weight: 0.5,
      depth: 100,
      condition: { kind: 'propertyValue', property: 'likes', modifier: 'log1p' },
    });
  });

  it('requires a property', () => {
    expect(() =>
      boostRequestFromSearch({ ...base, condition: { kind: 'filter', property: '  ' } })
    ).toThrow(/property/);
  });

  it('requires a value for a filter boost', () => {
    expect(() =>
      boostRequestFromSearch({
        ...base,
        condition: { kind: 'filter', property: 'status', value: ' ' },
      })
    ).toThrow(/value/);
  });

  it('requires a positive whole-number depth', () => {
    expect(() => boostRequestFromSearch({ ...base, depth: 0 })).toThrow(/depth/);
  });

  it('defaults a blank time-decay origin to now and keeps a valid decay', () => {
    expect(
      boostRequestFromSearch({
        ...base,
        condition: { kind: 'timeDecay', property: 'published', scale: '30d', decay: '0.5' },
      }).condition
    ).toMatchObject({ origin: 'now', decay: '0.5', scale: '30d' });
  });

  it('rejects a decay outside (0, 1]', () => {
    expect(() =>
      boostRequestFromSearch({
        ...base,
        condition: {
          kind: 'numericDecay',
          property: 'price',
          origin: '50',
          scale: '10',
          decay: '0',
        },
      })
    ).toThrow(/Decay/);
  });
});
