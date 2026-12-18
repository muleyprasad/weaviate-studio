import type { BoostConditionInput, BoostRequest } from '../../types';

export type { BoostConditionInput, BoostRequest };

export function boostRequestFromSearch(input: {
  enabled: boolean;
  weight: number;
  depth: number;
  condition: BoostConditionInput;
}): BoostRequest {
  if (!input.enabled) {
    throw new Error('Boost is not enabled');
  }
  const property = input.condition.property.trim();
  if (!property) {
    throw new Error('Boost needs a property name');
  }
  if (!Number.isFinite(input.weight)) {
    throw new Error('Boost weight must be a number');
  }
  if (!Number.isInteger(input.depth) || input.depth < 1) {
    throw new Error('Boost depth must be a whole number of at least 1');
  }

  const condition: BoostConditionInput = { ...input.condition, property };
  if (condition.kind === 'filter' && !condition.value?.trim()) {
    throw new Error('A filter boost needs a value to prefer');
  }
  if (condition.kind === 'timeDecay') {
    if (!condition.scale?.trim()) {
      throw new Error('Time decay needs a scale such as 30d');
    }
    if (!condition.origin?.trim()) {
      condition.origin = 'now';
    }
  }
  if (condition.kind === 'numericDecay') {
    if (condition.origin === undefined || condition.origin.trim() === '') {
      throw new Error('Numeric decay needs an origin');
    }
    const scale = Number(condition.scale);
    if (!condition.scale?.trim() || !Number.isFinite(scale) || scale <= 0) {
      throw new Error('Numeric decay needs a scale greater than 0');
    }
  }
  if (condition.kind === 'timeDecay' || condition.kind === 'numericDecay') {
    const rawDecay = condition.decay?.trim();
    if (rawDecay) {
      const decay = Number(rawDecay);
      if (!Number.isFinite(decay) || decay <= 0 || decay > 1) {
        throw new Error('Decay must be greater than 0 and at most 1');
      }
      condition.decay = rawDecay;
    } else {
      delete condition.decay;
    }
  }

  return {
    weight: input.weight,
    depth: input.depth,
    condition,
  };
}
