/**
 * VectorCell - Table cell for a vector column, copied on click
 */

import React from 'react';
import { useCopyVector, type VectorValue } from '../../hooks/useCopyVector';

function CopyableVector({ vector }: { vector: VectorValue }) {
  const { copied, copy } = useCopyVector(vector);
  return (
    <button
      type="button"
      className="reference-link"
      title="Copy the full vector"
      onClick={(e) => {
        e.stopPropagation();
        copy();
      }}
      // Table rows handle Enter and Space themselves
      onKeyDown={(e) => e.stopPropagation()}
    >
      {copied ? 'Copied' : `[${vector.length} dims]`}
    </button>
  );
}

export function VectorCell({ vector }: { vector?: VectorValue }) {
  return vector?.length ? (
    <CopyableVector vector={vector} />
  ) : (
    <span className="cell-value cell-null">—</span>
  );
}
