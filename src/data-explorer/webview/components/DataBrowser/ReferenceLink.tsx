/**
 * ReferenceLink - Opens a cross-referenced object in its collection's Data Explorer
 */

import React from 'react';
import { postMessageToExtension } from '../../utils/vscodeApi';
import type { ReferencedObject } from '../../../types';

interface ReferenceLinkProps {
  reference: ReferencedObject;
  children: React.ReactNode;
}

export function ReferenceLink({ reference, children }: ReferenceLinkProps) {
  const { uuid, collection } = reference;
  return (
    <button
      type="button"
      className="reference-link"
      title={`Open ${collection} ${uuid}`}
      onClick={(e) => {
        e.stopPropagation();
        postMessageToExtension({ command: 'openReference', collectionName: collection, uuid });
      }}
      // Table rows handle Enter and Space themselves
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.stopPropagation();
        }
      }}
    >
      {children}
    </button>
  );
}
