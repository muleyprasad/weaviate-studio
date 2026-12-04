import { useCallback, useEffect, useState } from 'react';
import { copyToClipboard } from '../utils/typeRenderers';

export type VectorValue = number[] | number[][];

/** Copies a full vector as JSON and reports success for a moment. */
export function useCopyVector(vector: VectorValue): { copied: boolean; copy: () => void } {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return undefined;
    }
    const timeoutId = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timeoutId);
  }, [copied]);

  const copy = useCallback(async () => {
    if (await copyToClipboard(JSON.stringify(vector))) {
      setCopied(true);
    }
  }, [vector]);

  return { copied, copy };
}
