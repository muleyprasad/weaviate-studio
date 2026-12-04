/**
 * VectorsSection - Vectors of the object shown in the detail panel
 * Loads them for this object only, because table rows carry just the selected vector columns
 */

import React, { useEffect, useState } from 'react';
import { VectorView } from './VectorView';
import { postMessageToExtension } from '../../utils/vscodeApi';
import type { ExtensionMessage, WeaviateObject } from '../../../types';

export function VectorsSection({ object }: { object: WeaviateObject }) {
  const { uuid } = object;
  const [vectors, setVectors] = useState<WeaviateObject['vectors'] | null>(null);
  const [failed, setFailed] = useState(false);

  // Depends on the object, not just its UUID, so an edit reloads the vectors
  useEffect(() => {
    setVectors(null);
    setFailed(false);
    const handleMessage = (event: MessageEvent<ExtensionMessage>) => {
      const message = event.data;
      if (message?.command === 'vectorsLoaded' && message.uuid === uuid) {
        setVectors(message.vectors ?? null);
        setFailed(!message.vectors);
      }
    };
    window.addEventListener('message', handleMessage);
    postMessageToExtension({ command: 'getVectors', uuid });
    return () => window.removeEventListener('message', handleMessage);
  }, [object, uuid]);

  const entries = Object.entries(vectors ?? {});
  const status = failed
    ? 'Could not load the vectors'
    : !vectors
      ? 'Loading…'
      : entries.length === 0
        ? 'None'
        : null;

  return (
    <div className="detail-section vector-section">
      <h3>Vectors</h3>
      {status && <span className="reference-target">{status}</span>}
      {entries.map(([name, vector]) => (
        <VectorView key={`${uuid}/${name}`} name={name} vector={vector} />
      ))}
    </div>
  );
}
