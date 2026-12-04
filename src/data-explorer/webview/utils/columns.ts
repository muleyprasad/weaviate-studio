import type { CollectionConfig } from '../../types';

// Property names cannot contain a colon, so this prefix never clashes with one
const VECTOR_PREFIX = 'vector:';

/** Vector name of a vector column, or undefined for any other column. */
export function getVectorName(column: string): string | undefined {
  return column.startsWith(VECTOR_PREFIX) ? column.slice(VECTOR_PREFIX.length) : undefined;
}

/** Names of the vectors selected as columns. Only these are downloaded with the table. */
export function getSelectedVectors(visibleColumns: string[]): string[] {
  return visibleColumns.map(getVectorName).filter((name): name is string => name !== undefined);
}

/** Columns shown by default: UUID, then properties, then cross-references. */
export function getColumnNames(schema: CollectionConfig | null): string[] {
  return [
    'uuid',
    ...(schema?.properties ?? []).map((p) => p.name),
    ...(schema?.references ?? []).map((r) => r.name),
  ];
}

/** Every column that can be shown, including vectors, which are opt-in. */
export function getAllColumnNames(schema: CollectionConfig | null): string[] {
  const vectors = schema?.vectorizerConfig;
  const names =
    vectors && typeof vectors === 'object' && !Array.isArray(vectors) ? Object.keys(vectors) : [];
  return [...getColumnNames(schema), ...names.map((name) => `${VECTOR_PREFIX}${name}`)];
}

/** Column label. Cross-references also show what they point to, e.g. "watched → Video". */
export function getColumnLabel(column: string, schema: CollectionConfig | null): string {
  if (column === 'uuid') {
    return 'ID';
  }
  const vectorName = getVectorName(column);
  if (vectorName !== undefined) {
    return `Vector: ${vectorName}`;
  }
  const reference = schema?.references?.find((ref) => ref.name === column);
  return reference ? `${column} → ${reference.targetCollections.join(' | ')}` : column;
}
