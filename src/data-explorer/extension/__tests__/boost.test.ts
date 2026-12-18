import type { Collection } from 'weaviate-client';
import { toClientBoost } from '../boost';

const collection = {
  filter: {
    byProperty: () => ({
      equal: (value: unknown) => ({ operator: 'Equal', value }),
    }),
  },
} as unknown as Collection;

describe('toClientBoost', () => {
  it('sends time decay with an origin and the proto decayValue field', () => {
    const boost = toClientBoost(collection, {
      weight: 0.4,
      depth: 100,
      condition: {
        kind: 'timeDecay',
        property: 'published',
        scale: '30d',
        origin: 'now',
        curve: 'exponential',
        decay: '0.5',
      },
    });

    expect(boost.conditions[0].func).toEqual({
      type: 'timeDecay',
      property: 'published',
      scale: '30d',
      origin: 'now',
      curve: 'exponential',
      decayValue: 0.5,
    });
    expect(boost.conditions[0].func).not.toHaveProperty('decay');
  });

  it('sends numeric decayValue and keeps origin and scale as numbers', () => {
    const boost = toClientBoost(collection, {
      condition: {
        kind: 'numericDecay',
        property: 'price',
        origin: '49.99',
        scale: '10',
        decay: '0.5',
      },
    });

    expect(boost.conditions[0].func).toEqual({
      type: 'numericDecay',
      property: 'price',
      origin: 49.99,
      scale: 10,
      decayValue: 0.5,
    });
  });
});
