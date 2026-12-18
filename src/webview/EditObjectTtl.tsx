import React, { useState, useEffect, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import './EditMultiTenancy.css';

let vscode: any;
try {
  vscode = window.acquireVsCodeApi();
} catch (error) {
  console.error('Failed to acquire VS Code API', error);
}

type TtlBasis = 'creation' | 'update' | 'property';

interface InitData {
  collectionName: string;
  enabled: boolean;
  basis: TtlBasis;
  defaultTTLSeconds: number;
  propertyName: string;
  filterExpiredObjects: boolean;
  readOnly: boolean;
}

function EditObjectTtlWebview() {
  const [collectionName, setCollectionName] = useState('');
  const [readOnly, setReadOnly] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [basis, setBasis] = useState<TtlBasis>('creation');
  const [seconds, setSeconds] = useState('86400');
  const [propertyName, setPropertyName] = useState('');
  const [filterExpired, setFilterExpired] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const applyInit = useCallback((data: InitData) => {
    setCollectionName(data.collectionName);
    setReadOnly(data.readOnly);
    setEnabled(data.enabled);
    setBasis(data.basis || 'creation');
    setSeconds(String(data.defaultTTLSeconds ?? 86400));
    setPropertyName(data.propertyName || '');
    setFilterExpired(data.filterExpiredObjects === true);
  }, []);

  useEffect(() => {
    const handler = (event: MessageEvent) => {
      const message = event.data;
      switch (message?.command) {
        case 'initData':
          applyInit(message as InitData);
          break;
        case 'saved':
          setIsSaving(false);
          break;
        case 'error':
          setIsSaving(false);
          setError(message.message ?? 'Unknown error');
          break;
        default:
          break;
      }
    };
    window.addEventListener('message', handler);
    vscode?.postMessage({ command: 'ready' });
    return () => window.removeEventListener('message', handler);
  }, [applyInit]);

  const handleSave = () => {
    setError(null);
    setIsSaving(true);
    vscode?.postMessage({
      command: 'save',
      enabled,
      basis,
      defaultTTLSeconds: Number(seconds),
      propertyName,
      filterExpiredObjects: filterExpired,
    });
  };

  return (
    <div className="mt-form">
      <h1>Edit Object TTL</h1>
      <p className="mt-collection-name">
        Collection <code>{collectionName || '…'}</code>
      </p>
      <p className="mt-collection-name">
        Expired objects are removed on the server schedule. The server needs
        OBJECTS_TTL_DELETE_SCHEDULE or it rejects this setting.
      </p>

      <label className="mt-option">
        <input
          type="checkbox"
          checked={enabled}
          disabled={readOnly || isSaving}
          onChange={(e) => setEnabled(e.target.checked)}
        />
        <span>
          <strong>Enable object TTL</strong>
          <span>
            Objects older than the TTL are deleted. Turning this off keeps existing objects.
          </span>
        </span>
      </label>

      {enabled && (
        <>
          <label className="mt-option">
            <span>
              <strong>Delete based on</strong>
              <select
                value={basis}
                disabled={readOnly || isSaving}
                onChange={(e) => setBasis(e.target.value as TtlBasis)}
              >
                <option value="creation">Creation time</option>
                <option value="update">Last update time</option>
                <option value="property">A date property</option>
              </select>
            </span>
          </label>

          {basis === 'property' && (
            <label className="mt-option">
              <span>
                <strong>Date property</strong>
                <input
                  type="text"
                  value={propertyName}
                  disabled={readOnly || isSaving}
                  placeholder="expiresAt"
                  onChange={(e) => setPropertyName(e.target.value)}
                />
              </span>
            </label>
          )}

          <label className="mt-option">
            <span>
              <strong>TTL in seconds</strong>
              <input
                type="number"
                value={seconds}
                disabled={readOnly || isSaving}
                onChange={(e) => setSeconds(e.target.value)}
              />
              <span>
                A positive whole number for creation or update time. The server default minimum is
                60 seconds, and those two options need timestamp indexing. A date property may use a
                negative offset. 86400 is one day.
              </span>
            </span>
          </label>

          <label className="mt-option">
            <input
              type="checkbox"
              checked={filterExpired}
              disabled={readOnly || isSaving}
              onChange={(e) => setFilterExpired(e.target.checked)}
            />
            <span>
              <strong>Hide expired objects from queries</strong>
              <span>
                Queries skip objects that are past the TTL before the cleanup job deletes them.
              </span>
            </span>
          </label>
        </>
      )}

      {error && <p className="mt-error">{error}</p>}

      <div className="mt-actions">
        <button
          type="button"
          className="mt-button mt-button--secondary"
          onClick={() => vscode?.postMessage({ command: 'cancel' })}
          disabled={isSaving}
        >
          Cancel
        </button>
        <button
          type="button"
          className="mt-button mt-button--primary"
          onClick={handleSave}
          disabled={readOnly || isSaving}
        >
          {isSaving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>
  );
}

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(<EditObjectTtlWebview />);
}
