/**
 * ReferencesSection - Cross-references of the object shown in the detail panel
 * Loads its own data, because table rows carry neither labels nor multi-target references
 */

import React, { useEffect, useState } from 'react';
import { ReferenceLink } from '../DataBrowser/ReferenceLink';
import { postMessageToExtension } from '../../utils/vscodeApi';
import type { ExtensionMessage, ObjectReferences, ReferencedObject } from '../../../types';
import type { ReferenceSchema } from '../../../../shared/references';

const PAGE_SIZE = 20;

interface ReferencesSectionProps {
  uuid: string;
  schema: ReferenceSchema[];
}

function ReferenceList({ references }: { references: ReferencedObject[] }) {
  const [visible, setVisible] = useState(PAGE_SIZE);
  return (
    <ul className="reference-list">
      {references.slice(0, visible).map((ref) => (
        <li key={`${ref.collection}/${ref.uuid}`}>
          <ReferenceLink reference={ref}>{ref.label ?? ref.uuid}</ReferenceLink>
          <span className="reference-target">
            {ref.collection} · {ref.uuid}
          </span>
        </li>
      ))}
      {references.length > visible && (
        <li>
          <button
            type="button"
            className="reference-link"
            onClick={() => setVisible(visible + PAGE_SIZE)}
          >
            Show more ({references.length - visible})
          </button>
        </li>
      )}
    </ul>
  );
}

export function ReferencesSection({ uuid, schema }: ReferencesSectionProps) {
  const [references, setReferences] = useState<ObjectReferences | null>(null);

  useEffect(() => {
    setReferences(null);
    const handleMessage = (event: MessageEvent<ExtensionMessage>) => {
      const message = event.data;
      if (message?.command === 'referencesLoaded' && message.uuid === uuid) {
        setReferences(message.references ?? {});
      }
    };
    window.addEventListener('message', handleMessage);
    postMessageToExtension({ command: 'getReferences', uuid });
    return () => window.removeEventListener('message', handleMessage);
  }, [uuid, schema]);

  const renderReferences = (name: string) => {
    if (!references) {
      return <span className="reference-target">Loading…</span>;
    }
    const loaded = references[name];
    if (!loaded) {
      return <span className="reference-target">Could not load these cross-references</span>;
    }
    return loaded.length > 0 ? (
      <ReferenceList key={uuid} references={loaded} />
    ) : (
      <span className="reference-target">None</span>
    );
  };

  return (
    <div className="detail-section references-section">
      <h3>Cross-references ({schema.length})</h3>
      {schema.map(({ name, targetCollections }) => (
        <div key={name} className="reference-group">
          <div className="reference-name">
            {name} → {targetCollections.join(' | ')}
            {references?.[name] && ` (${references[name].length})`}
          </div>
          {renderReferences(name)}
        </div>
      ))}
    </div>
  );
}
