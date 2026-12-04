/**
 * DetailPanel - Slide-out panel for viewing object details
 * Shows full object data with all properties and metadata
 */

import React, { useCallback, useEffect, useRef } from 'react';
import { PropertyView } from './PropertyView';
import { ReferencesSection } from './ReferencesSection';
import { useDataState } from '../../context';
import { copyToClipboard, formatAbsoluteTime, formatRelativeTime } from '../../utils/typeRenderers';
import type { WeaviateObject } from '../../../types';

interface DetailPanelProps {
  object: WeaviateObject | null;
  onClose: () => void;
  onFindSimilar?: (uuid: string) => void;
  onEdit?: (uuid: string) => void;
  onDelete?: (uuid: string) => void;
}

export const DetailPanel = React.memo(function DetailPanel({
  object,
  onClose,
  onFindSimilar,
  onEdit,
  onDelete,
}: DetailPanelProps) {
  const dataState = useDataState();
  const panelRef = useRef<HTMLDivElement>(null);
  const [showCopiedUuid, setShowCopiedUuid] = React.useState(false);
  // Two-step delete confirmation, matching the table row actions
  const [confirmingDelete, setConfirmingDelete] = React.useState(false);

  useEffect(() => {
    setConfirmingDelete(false);
  }, [object?.uuid]);

  // Handle escape key to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  // Focus trap
  useEffect(() => {
    if (object && panelRef.current) {
      panelRef.current.focus();
    }
  }, [object]);

  const handleCopyUuid = useCallback(async () => {
    if (!object) {
      return;
    }

    const success = await copyToClipboard(object.uuid);
    if (success) {
      setShowCopiedUuid(true);
      setTimeout(() => setShowCopiedUuid(false), 1500);
    }
  }, [object]);

  const handleBackdropClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.target === e.currentTarget) {
        onClose();
      }
    },
    [onClose]
  );

  const handleFindSimilar = useCallback(() => {
    if (object && onFindSimilar) {
      onFindSimilar(object.uuid);
    }
  }, [object, onFindSimilar]);

  const handleDeleteConfirm = useCallback(() => {
    if (!object || !onDelete) {
      return;
    }
    setConfirmingDelete(false);
    onDelete(object.uuid);
    onClose();
  }, [object, onDelete, onClose]);

  if (!object) {
    return null;
  }

  // Get property entries
  const propertyEntries = Object.entries(object.properties || {});

  // Get data type hints from schema
  const getDataType = (propName: string): string | undefined => {
    const prop = dataState.schema?.properties?.find((p) => p.name === propName);
    return prop?.dataType?.[0];
  };

  // Format metadata times
  const createdAt = object.metadata?.creationTime || object.metadata?.creationTimeUnix;
  const updatedAt = object.metadata?.lastUpdateTime || object.metadata?.lastUpdateTimeUnix;

  return (
    <div
      className="detail-panel-overlay"
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-label="Object details"
    >
      <div className="detail-panel" ref={panelRef} tabIndex={-1} role="document">
        {/* Header */}
        <div className="detail-panel-header">
          <h2>Object Details</h2>
          <button
            type="button"
            className="close-btn"
            onClick={onClose}
            title="Close panel"
            aria-label="Close details panel"
          >
            <span className="codicon codicon-close" aria-hidden="true"></span>
          </button>
        </div>

        {/* UUID section */}
        <div className="detail-section uuid-section">
          <div className="uuid-display">
            <label>UUID</label>
            <div className="uuid-value-row">
              <code className="uuid-value">{object.uuid}</code>
              <button
                type="button"
                className="copy-uuid-btn"
                onClick={handleCopyUuid}
                title={showCopiedUuid ? 'Copied' : 'Copy UUID'}
                aria-label={showCopiedUuid ? 'UUID copied to clipboard' : 'Copy UUID to clipboard'}
              >
                <span
                  className={`codicon ${showCopiedUuid ? 'codicon-check' : 'codicon-copy'}`}
                  aria-hidden="true"
                ></span>
              </button>
            </div>
          </div>
        </div>

        {/* Metadata section */}
        <div className="detail-section metadata-section">
          <h3>Metadata</h3>
          <div className="metadata-grid">
            {createdAt && (
              <div className="metadata-item">
                <label>Created</label>
                <span title={formatAbsoluteTime(createdAt)}>{formatRelativeTime(createdAt)}</span>
              </div>
            )}
            {updatedAt && (
              <div className="metadata-item">
                <label>Updated</label>
                <span title={formatAbsoluteTime(updatedAt)}>{formatRelativeTime(updatedAt)}</span>
              </div>
            )}
            {object.metadata?.distance !== undefined && (
              <div className="metadata-item">
                <label>Distance</label>
                <span>{object.metadata.distance.toFixed(4)}</span>
              </div>
            )}
            {object.metadata?.certainty !== undefined && (
              <div className="metadata-item">
                <label>Certainty</label>
                <span>{(object.metadata.certainty * 100).toFixed(2)}%</span>
              </div>
            )}
          </div>
        </div>

        {/* Properties section */}
        <div className="detail-section properties-section">
          <h3>Properties ({propertyEntries.length})</h3>
          <div className="properties-list">
            {propertyEntries.length === 0 ? (
              <div className="no-properties">No properties</div>
            ) : (
              propertyEntries.map(([name, value]) => (
                <PropertyView key={name} name={name} value={value} dataType={getDataType(name)} />
              ))
            )}
          </div>
        </div>

        {/* References section */}
        {!!dataState.schema?.references?.length && (
          <ReferencesSection uuid={object.uuid} schema={dataState.schema.references} />
        )}

        {/* Vector section */}
        {(object.vector || object.vectors) && (
          <div className="detail-section vector-section">
            <h3>Vectors</h3>
            {object.vector && (
              <div className="vector-display">
                <div className="vector-header">
                  <span className="vector-name">default</span>
                  <span className="vector-dims">[{object.vector.length} dimensions]</span>
                </div>
                <div className="vector-preview">
                  <code>
                    [
                    {object.vector
                      .slice(0, 5)
                      .map((v) => v.toFixed(4))
                      .join(', ')}
                    {object.vector.length > 5 && `, ... (${object.vector.length - 5} more)`}]
                  </code>
                </div>
              </div>
            )}
            {object.vectors &&
              Object.entries(object.vectors).map(([name, vector]) => (
                <div key={name} className="vector-display">
                  <div className="vector-header">
                    <span className="vector-name">{name}</span>
                    <span className="vector-dims">[{vector.length} dimensions]</span>
                  </div>
                  <div className="vector-preview">
                    <code>
                      [
                      {vector
                        .slice(0, 5)
                        .map((v) => (typeof v === 'number' ? v.toFixed(4) : String(v)))
                        .join(', ')}
                      {vector.length > 5 && `, ... (${vector.length - 5} more)`}]
                    </code>
                  </div>
                </div>
              ))}
          </div>
        )}

        {/* Actions */}
        <div className="detail-panel-actions">
          {onEdit && (
            <button
              type="button"
              className="action-btn primary"
              onClick={() => onEdit(object.uuid)}
              disabled={dataState.readOnly}
              title={
                dataState.readOnly
                  ? 'Editing is disabled on read-only connections'
                  : 'Edit this object'
              }
              aria-label="Edit object"
            >
              <span className="codicon codicon-edit" aria-hidden="true"></span>
              Edit
            </button>
          )}
          {onDelete &&
            (confirmingDelete ? (
              <>
                <button
                  type="button"
                  className="action-btn danger"
                  onClick={handleDeleteConfirm}
                  title="Delete this object permanently"
                  aria-label="Confirm delete"
                >
                  <span className="codicon codicon-check" aria-hidden="true"></span>
                  Confirm delete
                </button>
                <button
                  type="button"
                  className="action-btn secondary"
                  onClick={() => setConfirmingDelete(false)}
                  aria-label="Cancel delete"
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                className="action-btn danger"
                onClick={() => setConfirmingDelete(true)}
                disabled={dataState.readOnly}
                title={
                  dataState.readOnly
                    ? 'Deleting is disabled on read-only connections'
                    : 'Delete this object'
                }
                aria-label="Delete object"
              >
                <span className="codicon codicon-trash" aria-hidden="true"></span>
                Delete
              </button>
            ))}
          {onFindSimilar && (
            <button
              type="button"
              className="action-btn secondary"
              onClick={handleFindSimilar}
              title="Find objects similar to this one"
            >
              <span className="codicon codicon-search" aria-hidden="true"></span>
              Find Similar
            </button>
          )}
          <button type="button" className="action-btn secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
});
