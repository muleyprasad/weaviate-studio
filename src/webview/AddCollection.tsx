import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
// @ts-ignore - JSX component without type declarations
import Collection from 'weaviate-add-collection';
import { SelectCreateMode, CreationMode } from './components/SelectCreateMode';
import { FileUpload } from './components/FileUpload';
import { CloneCollection } from './components/CloneCollection';
import {
  getVscodeApi,
  WeaviateCollectionSchema,
  AvailableModules,
  ExtensionToWebviewMessage,
  SchemaLoadAction,
} from './vscodeApi';
import { applyVectorIndexChoices, type VectorIndexChoices } from '../utils/serverFeatures';

// Get VS Code API reference for messaging (shared across all components)
const vscode = getVscodeApi();

type AppMode = 'select' | CreationMode;

function AddCollectionWebview() {
  const [mode, setMode] = useState<AppMode>('select');
  const [initialSchema, setInitialSchema] = useState<WeaviateCollectionSchema | null>(null);
  const [availableModules, setAvailableModules] = useState<AvailableModules | null>(null);
  const [nodesNumber, setNodesNumber] = useState<number>(1);
  const [currentSchema, setCurrentSchema] = useState<WeaviateCollectionSchema | null>(null);
  const [hasCollections, setHasCollections] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [weaviateVersion, setWeaviateVersion] = useState<string | null>(null);
  const [readOnly, setReadOnly] = useState<boolean>(false);
  const [indexChoices, setIndexChoices] = useState<VectorIndexChoices>({
    indexType: 'default',
    filterStrategy: '',
    rqBits: '',
    rescoreFactor: '',
  });

  useEffect(() => {
    // Request initial data from extension
    if (vscode) {
      // Signal that the webview is ready to receive initial data
      try {
        vscode.postMessage({ command: 'ready' });
      } catch (e) {
        console.error('[AddCollection] Failed to post ready message', e);
      }
    }

    // Handle messages from the extension
    const messageHandler = (event: MessageEvent<ExtensionToWebviewMessage>) => {
      const message = event.data;

      switch (message.command) {
        case 'availableModules':
          // Use the modules object directly from the server metadata
          const modules = message.modules || {};
          setAvailableModules(modules);
          break;
        case 'initialSchema':
          setInitialSchema(message.schema);
          // If we receive an initial schema, go straight to fromScratch mode
          if (message.schema) {
            setMode('fromScratch');
          }
          break;
        case 'setReadOnly':
          setReadOnly(message.readOnly === true);
          break;
        case 'nodesNumber':
          setNodesNumber(message.nodesNumber || 1);
          break;
        case 'hasCollections':
          setHasCollections(message.hasCollections || false);
          break;
        case 'serverVersion':
          setWeaviateVersion(message.version || null);
          break;
        case 'error':
          setError(message.message || 'An error occurred');
          break;
      }
    };

    window.addEventListener('message', messageHandler);
    return () => window.removeEventListener('message', messageHandler);
  }, []);

  const handleModeSelect = (selectedMode: CreationMode) => {
    setError('');
    setMode(selectedMode);
  };

  const handleFileLoaded = (schema: WeaviateCollectionSchema, action: SchemaLoadAction) => {
    setError('');
    if (action === 'edit') {
      setInitialSchema(schema);
      setMode('fromScratch');
    } else if (action === 'create') {
      // Create directly without editing
      if (vscode) {
        vscode.postMessage({
          command: 'create',
          schema: schema,
        });
      }
    }
  };

  const schemaWithIndex = (schema: WeaviateCollectionSchema): WeaviateCollectionSchema | null => {
    try {
      return applyVectorIndexChoices(
        schema as unknown as Record<string, unknown>,
        indexChoices
      ) as unknown as WeaviateCollectionSchema;
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      return null;
    }
  };

  const handleCreate = () => {
    // Use the schema from the onChange/onSubmit callback
    if (currentSchema) {
      setError('');
      const schema = schemaWithIndex(currentSchema);
      if (!schema) {
        return;
      }
      if (vscode) {
        vscode.postMessage({
          command: 'create',
          schema,
        });
      }
    } else {
      setError('No schema found. Please fill in the collection details.');
    }
  };

  const handleSchemaChange = (schema: WeaviateCollectionSchema) => {
    // Store the schema whenever it changes
    setCurrentSchema(schema);
  };

  const handleSchemaSubmit = (schema: WeaviateCollectionSchema) => {
    const next = schemaWithIndex(schema);
    if (!next) {
      return;
    }
    if (vscode) {
      vscode.postMessage({
        command: 'create',
        schema: next,
      });
    }
  };

  const handleCancel = () => {
    if (vscode) {
      vscode.postMessage({ command: 'cancel' });
    }
  };

  const handleBack = () => {
    setError('');
    setMode('select');
    setInitialSchema(null);
  };

  // Render based on current mode
  if (mode === 'select') {
    return (
      <>
        {error && (
          <div
            style={{
              padding: '12px 16px',
              marginBottom: '20px',
              background: 'var(--vscode-inputValidation-errorBackground)',
              border: '1px solid var(--vscode-inputValidation-errorBorder)',
              borderRadius: '4px',
              color: 'var(--vscode-errorForeground)',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <span style={{ fontSize: '16px' }}>⚠️</span>
            <span>{error}</span>
            <button
              onClick={() => setError('')}
              style={{
                marginLeft: 'auto',
                background: 'transparent',
                border: 'none',
                color: 'inherit',
                cursor: 'pointer',
                fontSize: '16px',
                padding: '4px 8px',
              }}
              aria-label="Dismiss error"
            >
              ×
            </button>
          </div>
        )}
        <SelectCreateMode
          hasCollections={hasCollections}
          onSelectMode={handleModeSelect}
          onCancel={handleCancel}
        />
      </>
    );
  }

  if (mode === 'importFromFile') {
    return (
      <FileUpload
        onSchemaLoaded={handleFileLoaded}
        onBack={handleBack}
        onCancel={handleCancel}
        externalError={error}
      />
    );
  }

  if (mode === 'cloneExisting') {
    return (
      <CloneCollection
        onSchemaLoaded={handleFileLoaded}
        onBack={handleBack}
        onCancel={handleCancel}
        externalError={error}
      />
    );
  }

  // Default: fromScratch mode
  return (
    <div className="add-collection-container">
      <div className="add-collection-header">
        <h1>Add Weaviate Collection</h1>
      </div>

      {error && (
        <div
          style={{
            padding: '12px 16px',
            marginBottom: '20px',
            background: 'var(--vscode-inputValidation-errorBackground)',
            border: '1px solid var(--vscode-inputValidation-errorBorder)',
            borderRadius: '4px',
            color: 'var(--vscode-errorForeground)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <span style={{ fontSize: '16px' }}>⚠️</span>
          <span>{error}</span>
          <button
            onClick={() => setError('')}
            style={{
              marginLeft: 'auto',
              background: 'transparent',
              border: 'none',
              color: 'inherit',
              cursor: 'pointer',
              fontSize: '16px',
              padding: '4px 8px',
            }}
            aria-label="Dismiss error"
          >
            ×
          </button>
        </div>
      )}

      <div className="add-collection-content">
        <Collection
          key={initialSchema ? JSON.stringify(initialSchema) : 'empty'}
          initialJson={initialSchema}
          availableModules={availableModules}
          nodesNumber={nodesNumber}
          onChange={handleSchemaChange}
          onSubmit={handleSchemaSubmit}
          hideCreateButton={true}
          weaviateVersion={weaviateVersion}
        />
      </div>

      <div className="index-choices">
        <h2>Vector index</h2>
        <p>
          Leave this on Default to keep the package schema. HFresh is 1.38+, 4-bit RQ and PathSeer
          are 1.40+, and rescore factor is 1.41+.
        </p>
        <div className="index-choices-grid">
          <label>
            Index type
            <select
              value={indexChoices.indexType}
              onChange={(e) =>
                setIndexChoices({
                  ...indexChoices,
                  indexType: e.target.value as VectorIndexChoices['indexType'],
                })
              }
            >
              <option value="default">Default</option>
              <option value="hnsw">HNSW</option>
              <option value="hfresh">HFresh</option>
              <option value="flat">Flat</option>
            </select>
          </label>
          <label>
            Filter strategy
            <select
              value={indexChoices.filterStrategy || ''}
              disabled={indexChoices.indexType === 'hfresh' || indexChoices.indexType === 'flat'}
              onChange={(e) =>
                setIndexChoices({
                  ...indexChoices,
                  filterStrategy: e.target.value as VectorIndexChoices['filterStrategy'],
                })
              }
            >
              <option value="">Default</option>
              <option value="acorn">Acorn</option>
              <option value="sweeping">Sweeping</option>
              <option value="pathseer">PathSeer</option>
            </select>
          </label>
          <label>
            RQ bits
            <select
              value={indexChoices.rqBits || ''}
              onChange={(e) =>
                setIndexChoices({
                  ...indexChoices,
                  rqBits: e.target.value as VectorIndexChoices['rqBits'],
                })
              }
            >
              <option value="">None</option>
              <option value="1">1-bit</option>
              <option value="4">4-bit</option>
              <option value="8">8-bit</option>
            </select>
          </label>
          <label>
            Rescore factor
            <input
              type="text"
              value={indexChoices.rescoreFactor || ''}
              placeholder="optional"
              onChange={(e) => setIndexChoices({ ...indexChoices, rescoreFactor: e.target.value })}
            />
          </label>
        </div>
      </div>

      {readOnly && (
        <div className="readonly-banner">
          <span>⚠️</span>
          This connection is in read-only mode. Collection creation is disabled.
        </div>
      )}

      <div className="add-collection-actions">
        <button
          className="action-button action-button-primary"
          onClick={handleCreate}
          disabled={readOnly}
          title={readOnly ? 'This connection is in read-only mode' : undefined}
        >
          {readOnly ? '🔒 READONLY MODE' : 'Create Collection'}
        </button>
        <button className="action-button action-button-secondary" onClick={handleBack}>
          Back
        </button>
        <button className="action-button action-button-secondary" onClick={handleCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}

// Initialize the React app
const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(<AddCollectionWebview />);
}
