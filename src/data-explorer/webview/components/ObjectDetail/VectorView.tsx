/**
 * VectorView - Preview of one vector, with the full value copied on click
 */

import React from 'react';
import { useCopyVector, type VectorValue } from '../../hooks/useCopyVector';

const PREVIEW_LENGTH = 5;

interface VectorViewProps {
  name: string;
  vector: VectorValue;
}

export function VectorView({ name, vector }: VectorViewProps) {
  const { copied, copy } = useCopyVector(vector);

  const preview = vector
    .slice(0, PREVIEW_LENGTH)
    .map((v) => (typeof v === 'number' ? v.toFixed(4) : String(v)))
    .join(', ');
  const remaining = vector.length - PREVIEW_LENGTH;

  return (
    <div className="vector-display">
      <div className="vector-header">
        <span className="vector-name">{name}</span>
        <span className="vector-dims">[{vector.length} dimensions]</span>
        <button
          type="button"
          className="copy-vector-btn"
          onClick={copy}
          aria-label={copied ? `Vector ${name} copied` : `Copy vector ${name}`}
        >
          <span
            className={`codicon ${copied ? 'codicon-check' : 'codicon-copy'}`}
            aria-hidden="true"
          ></span>
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      {/* Mouse shortcut; the button above covers keyboard and screen readers */}
      <div className="vector-preview" onClick={copy} title="Click to copy the full vector">
        <code>
          [{preview}
          {remaining > 0 && `, ... (${remaining} more)`}]
        </code>
      </div>
    </div>
  );
}
