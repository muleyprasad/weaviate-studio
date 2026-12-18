import type { CollectionConfig } from '../../types';

/** All table columns of a collection: UUID, then properties, then cross-references. */
export function getColumnNames(schema: CollectionConfig | null): string[] {
  return [
    'uuid',
    ...(schema?.properties ?? []).map((p) => p.name),
    ...(schema?.references ?? []).map((r) => r.name),
  ];
}

/** Column label. Cross-references also show what they point to, e.g. "watched → Video". */
export function getColumnLabel(column: string, schema: CollectionConfig | null): string {
  if (column === 'uuid') {
    return 'ID';
  }
  const reference = schema?.references?.find((ref) => ref.name === column);
  return reference ? `${column} → ${reference.targetCollections.join(' | ')}` : column;
}
