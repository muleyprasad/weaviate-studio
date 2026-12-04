/**
 * ReferenceCell - Table cell for a cross-reference property
 */

import React from 'react';
import { ReferenceLink } from './ReferenceLink';
import type { ReferencedObject } from '../../../types';

const MAX_LINKS = 2;

interface ReferenceCellProps {
  /** Undefined when the table query did not load this reference */
  references?: ReferencedObject[];
}

export function ReferenceCell({ references }: ReferenceCellProps) {
  if (!references) {
    return <span className="cell-value cell-null">Open to view</span>;
  }
  if (references.length === 0) {
    return <span className="cell-value cell-null">—</span>;
  }
  return (
    <span className="cell-value cell-reference">
      {references.slice(0, MAX_LINKS).map((ref) => (
        <ReferenceLink key={ref.uuid} reference={ref}>
          {ref.uuid.slice(0, 8)}
        </ReferenceLink>
      ))}
      {references.length > MAX_LINKS && <span>+{references.length - MAX_LINKS}</span>}
    </span>
  );
}
