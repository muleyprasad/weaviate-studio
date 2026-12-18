import type { Collection } from 'weaviate-client';
import type { BoostRequest } from '../types';

/**
 * Turn the webview's boost request into the object weaviate-client 3.14 serializes.
 * A filter condition is a real client filter plus `type: 'filter'`, which the
 * serializer strips before encoding.
 */
export function toClientBoost(
  collection: Collection,
  request: BoostRequest
): {
  weight?: number;
  depth?: number;
  conditions: Array<{ func: Record<string, unknown>; weight?: number }>;
} {
  const condition = request.condition;
  let func: Record<string, unknown>;

  switch (condition.kind) {
    case 'filter':
      func = {
        ...(collection.filter
          .byProperty(condition.property)
          .equal(condition.value ?? '') as object),
        type: 'filter',
      };
      break;
    case 'propertyValue':
      func = {
        type: 'propertyValue',
        property: condition.property,
        ...(condition.modifier ? { modifier: condition.modifier } : {}),
      };
      break;
    case 'timeDecay':
      func = {
        type: 'timeDecay',
        property: condition.property,
        scale: condition.scale,
        ...(condition.origin ? { origin: condition.origin } : {}),
        ...(condition.curve ? { curve: condition.curve } : {}),
        ...(condition.decay !== undefined ? { decay: condition.decay } : {}),
      };
      break;
    case 'numericDecay':
      func = {
        type: 'numericDecay',
        property: condition.property,
        origin: Number(condition.origin),
        scale: Number(condition.scale),
        ...(condition.curve ? { curve: condition.curve } : {}),
        ...(condition.decay !== undefined ? { decay: condition.decay } : {}),
      };
      break;
    default:
      throw new Error('Unknown boost condition');
  }

  return {
    weight: request.weight,
    depth: request.depth,
    conditions: [{ func, ...(condition.weight !== undefined ? { weight: condition.weight } : {}) }],
  };
}
