/**
 * Cross-reference helpers shared by the extension host and the webviews.
 *
 * weaviate-client splits a collection's cross-references out of `properties`
 * into a separate `references` array, so anything that reads only `properties`
 * silently hides them.
 */

export interface ReferenceSchema {
  name: string;
  description?: string;
  targetCollections: string[];
}

/** Reads the references of a weaviate-client collection config. */
export function getReferences(config: unknown): ReferenceSchema[] {
  const references = (config as { references?: unknown } | null | undefined)?.references;
  if (!Array.isArray(references)) {
    return [];
  }
  return references.map((ref) => ({
    name: ref.name,
    ...(ref.description ? { description: ref.description } : {}),
    targetCollections: ref.targetCollections ?? [],
  }));
}

/** Converts references to the REST schema shape, where they are ordinary properties. */
export function referencesAsProperties(
  config: unknown
): Array<{ name: string; description?: string; dataType: string[] }> {
  return getReferences(config).map(({ targetCollections, ...rest }) => ({
    ...rest,
    dataType: targetCollections,
  }));
}
