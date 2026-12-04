/**
 * DataExplorerPanel - Main webview panel controller for the Data Explorer
 * Manages the VS Code webview panel lifecycle and message passing
 */

import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import * as crypto from 'crypto';
import type { WeaviateClient } from 'weaviate-client';
import { DataExplorerAPI } from './DataExplorerAPI';
import { safeJsonStringify } from '../../rag-chat/extension/utils';
import type {
  ExtensionMessage,
  WebviewMessage,
  WeaviateObject,
  CollectionConfig,
  AggregationParams,
  ExportParams,
  ImportParams,
  UpdateObjectParams,
  DeleteObjectParams,
} from '../types';
import { MAX_IMPORT_PAYLOAD_CHARS } from './importUtils';
import {
  assertImportUrlScheme,
  assertPublicImportHost,
  MAX_IMPORT_REDIRECTS,
} from './importUrlGuard';
import type { ReferenceSchema } from '../../shared/references';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Manages the Data Explorer webview panel
 */
export class DataExplorerPanel {
  public static currentPanel: DataExplorerPanel | undefined;
  private static panels: Map<string, DataExplorerPanel> = new Map();
  private static readonly QUERY_PROFILE_PREFERENCE_KEY = 'weaviate.queryProfileEnabled';

  private readonly _panel: vscode.WebviewPanel;
  private readonly _extensionUri: vscode.Uri;
  private readonly _connectionId: string;
  private readonly _collectionName: string;
  private _api: DataExplorerAPI | undefined;
  private _disposables: vscode.Disposable[] = [];
  private _exportAbortController: AbortController | undefined;
  private _messageQueue: WebviewMessage[] = [];
  private _isInitializing = false;
  private _selectedTenant: string | undefined;
  private _isMultiTenant = false;
  private _initialTargetUuid: string | undefined;
  private _references: ReferenceSchema[] = [];
  // Vectors selected as table columns; none until the webview asks for some
  private _vectors: string[] = [];

  private constructor(
    panel: vscode.WebviewPanel,
    extensionUri: vscode.Uri,
    connectionId: string,
    collectionName: string,
    private readonly getClient: () => WeaviateClient | undefined,
    targetUuid?: string,
    private readonly globalState?: vscode.Memento,
    private readonly isReadOnly?: () => boolean
  ) {
    this._panel = panel;
    this._extensionUri = extensionUri;
    this._connectionId = connectionId;
    this._collectionName = collectionName;
    this._initialTargetUuid = targetUuid;

    // Initialize API with client
    const client = this.getClient();
    if (client) {
      this._api = new DataExplorerAPI(client);
    } else {
      // Client not ready - send connecting state to webview
      this._isInitializing = true;
    }

    // Set the webview's initial HTML content
    this._update();

    // Listen for when the panel is disposed
    this._panel.onDidDispose(() => this.dispose(), null, this._disposables);

    // Handle messages from the webview
    this._panel.webview.onDidReceiveMessage(
      async (message: WebviewMessage) => {
        await this._handleMessage(message);
      },
      null,
      this._disposables
    );

    // Update API when panel becomes active (only if not already created)
    this._panel.onDidChangeViewState(
      () => {
        if (this._panel.visible) {
          const client = this.getClient();
          if (client && !this._api) {
            // Only create if doesn't exist
            this._api = new DataExplorerAPI(client);
            this._isInitializing = false;
            // Process queued messages
            this._processMessageQueue();
          }
        }
      },
      null,
      this._disposables
    );
  }

  /**
   * Creates or shows the Data Explorer panel for a collection
   */
  public static createOrShow(
    extensionUri: vscode.Uri,
    connectionId: string,
    collectionName: string,
    getClient: () => WeaviateClient | undefined,
    targetUuid?: string,
    globalState?: vscode.Memento,
    isReadOnly?: () => boolean
  ): DataExplorerPanel {
    const panelKey = `${connectionId}:${collectionName}`;
    const column = vscode.window.activeTextEditor?.viewColumn || vscode.ViewColumn.One;

    // Check if panel already exists for this collection
    const existingPanel = DataExplorerPanel.panels.get(panelKey);
    if (existingPanel) {
      existingPanel._panel.reveal(column);
      // Deep-link: navigate to specific object if provided
      if (targetUuid) {
        existingPanel.postMessage({ command: 'openObjectDetail', uuid: targetUuid });
      }
      return existingPanel;
    }

    // Create new panel
    const panel = vscode.window.createWebviewPanel(
      'weaviateDataExplorer',
      `Data Explorer: ${collectionName}`,
      column,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [
          vscode.Uri.joinPath(extensionUri, 'dist'),
          vscode.Uri.joinPath(extensionUri, 'out'),
        ],
      }
    );
    const iconPath = {
      light: vscode.Uri.joinPath(extensionUri, 'resources', 'icons', 'telescope.svg'),
      dark: vscode.Uri.joinPath(extensionUri, 'resources', 'icons', 'telescope-dark.svg'),
    };
    panel.iconPath = iconPath;

    const dataExplorerPanel = new DataExplorerPanel(
      panel,
      extensionUri,
      connectionId,
      collectionName,
      getClient,
      targetUuid,
      globalState,
      isReadOnly
    );

    DataExplorerPanel.panels.set(panelKey, dataExplorerPanel);
    DataExplorerPanel.currentPanel = dataExplorerPanel;

    return dataExplorerPanel;
  }

  /**
   * Sends a message to the webview
   */
  public postMessage(message: ExtensionMessage): void {
    this._panel.webview.postMessage(message);
  }

  /**
   * Disposes the panel
   */
  public dispose(): void {
    const panelKey = `${this._connectionId}:${this._collectionName}`;
    DataExplorerPanel.panels.delete(panelKey);

    if (DataExplorerPanel.currentPanel === this) {
      DataExplorerPanel.currentPanel = undefined;
    }

    this._panel.dispose();

    while (this._disposables.length) {
      const disposable = this._disposables.pop();
      if (disposable) {
        disposable.dispose();
      }
    }
  }

  /**
   * Gets the connection ID for this panel
   */
  public getConnectionId(): string {
    return this._connectionId;
  }

  /**
   * Gets the collection name for this panel
   */
  public getCollectionName(): string {
    return this._collectionName;
  }

  /**
   * Whether the backing connection is read-only.
   * Live lookup so toggles apply to open panels; never throws.
   */
  private _isConnectionReadOnly(): boolean {
    if (!this.isReadOnly) {
      // Unknown connection state: treat it as read-only so writes fail closed.
      return true;
    }
    try {
      return this.isReadOnly() === true;
    } catch {
      return true;
    }
  }

  /**
   * Blocks a write when the connection is read-only.
   * Returns true when the caller must stop.
   */
  private _blockWriteIfReadOnly(requestId?: string): boolean {
    if (!this._isConnectionReadOnly()) {
      return false;
    }
    this.postMessage({
      command: 'error',
      error: 'Connection is read-only. Disable read-only mode to modify data.',
      requestId,
    });
    return true;
  }

  /**
   * Closes all panels for a specific connection
   */
  public static closeForConnection(connectionId: string): void {
    DataExplorerPanel.panels.forEach((panel, key) => {
      if (key.startsWith(`${connectionId}:`)) {
        panel.dispose();
      }
    });
  }

  /**
   * Updates the read-only state in every open Data Explorer for a connection.
   */
  public static updateReadOnlyForConnection(connectionId: string, readOnly: boolean): void {
    DataExplorerPanel.panels.forEach((panel, key) => {
      if (key.startsWith(`${connectionId}:`)) {
        panel.postMessage({ command: 'readOnlyChanged', readOnly });
      }
    });
  }

  /**
   * Handles messages from the webview
   */
  private async _handleMessage(message: WebviewMessage): Promise<void> {
    // If client not ready, try to initialize or queue the message
    if (!this._api) {
      const client = this.getClient();
      if (client) {
        // Client became available - initialize now
        this._api = new DataExplorerAPI(client);
        this._isInitializing = false;
        // Process any queued messages
        this._processMessageQueue();
      } else {
        // Still not ready - queue the message and notify user
        this._messageQueue.push(message);
        if (!this._isInitializing) {
          this._isInitializing = true;
          this.postMessage({
            command: 'connectionStatus',
            status: 'connecting',
            message: 'Connecting to Weaviate...',
          });
        }
        return;
      }
    }

    try {
      switch (message.command) {
        case 'initialize':
          this._vectors = [];
          await this._handleInitialize();
          break;

        case 'fetchObjects':
          await this._handleFetchObjects(message);
          break;

        case 'getSchema':
          await this._handleGetSchema();
          break;

        case 'getTenants':
          await this._handleGetTenants();
          break;

        case 'setTenant':
          await this._handleSetTenant(message);
          break;

        case 'setQueryProfilePreference':
          if (typeof message.queryProfileEnabled !== 'boolean') {
            this.postMessage({
              command: 'error',
              error: 'Invalid query profiling preference',
            });
            return;
          }
          await this.globalState?.update(
            DataExplorerPanel.QUERY_PROFILE_PREFERENCE_KEY,
            message.queryProfileEnabled
          );
          break;

        case 'getObjectDetail':
          // Validate uuid field
          if (!message.uuid || typeof message.uuid !== 'string') {
            this.postMessage({
              command: 'error',
              error: 'Invalid getObjectDetail message: missing or invalid uuid',
            });
            return;
          }
          // Validate UUID format
          if (!UUID_PATTERN.test(message.uuid)) {
            this.postMessage({
              command: 'error',
              error: 'Invalid UUID format',
            });
            return;
          }
          await this._handleGetObjectDetail(message.uuid);
          break;

        case 'refresh':
          await this._handleInitialize();
          break;

        // Phase 5: Aggregations and Export
        case 'getAggregations':
          await this._handleGetAggregations(message);
          break;

        case 'exportObjects':
          await this._handleExportObjects(message);
          break;

        case 'cancelExport':
          this._handleCancelExport(message);
          break;

        // Phase 6: Import and row actions
        case 'importObjects':
          await this._handleImportObjects(message);
          break;

        case 'updateObject':
          await this._handleUpdateObject(message);
          break;

        case 'deleteObject':
          await this._handleDeleteObject(message);
          break;

        // Cross-references
        case 'getReferences':
          await this._handleGetReferences(message);
          break;

        case 'getVectors':
          await this._handleGetVectors(message);
          break;

        case 'openReference':
          await this._handleOpenReference(message);
          break;

        case 'openRagChat':
          // Open RAG Chat for this collection, passing active filters if any
          // Pass forceNew: false so it doesn't destroy an existing panel and clear history
          await vscode.commands.executeCommand('weaviate.openRagChat', {
            connectionId: this._connectionId,
            collectionName: this._collectionName,
            inheritedFilters: message.activeFilters,
            inheritedFilterMatchMode: message.filterMatchMode,
            forceNew: false,
          });
          break;

        default:
          console.warn(`Unknown command received: ${message.command}`);
          this.postMessage({
            command: 'error',
            error: `Unknown command: ${message.command}`,
          });
          break;
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      console.error('DataExplorerPanel error:', error);
      this.postMessage({
        command: 'error',
        error: errorMessage,
      });
    }
  }

  /**
   * Handles initialization request
   */
  private async _handleInitialize(): Promise<void> {
    if (!this._api) {
      this.postMessage({
        command: 'error',
        error: 'Weaviate connection lost. Please reconnect.',
      });
      return;
    }

    // Get schema and server version
    const [schema, serverVersion] = await Promise.all([
      this._api.getCollectionSchema(this._collectionName),
      this._api.getServerVersion().catch(() => null),
    ]);

    this._isMultiTenant = !!(schema.multiTenancy as any)?.enabled;
    this._references = schema.references ?? [];

    // If multi-tenant, get tenants immediately and send everything together
    if (this._isMultiTenant) {
      try {
        const tenants = await this._api.getTenants(this._collectionName);
        tenants.sort((a, b) => a.name.localeCompare(b.name));

        // Send schema and tenants together
        this.postMessage({
          command: 'schemaLoaded',
          schema,
          collectionName: this._collectionName,
          isMultiTenant: true,
          tenants,
          serverVersion: serverVersion || undefined,
          readOnly: this._isConnectionReadOnly(),
        });

        // Do NOT fetch objects - wait for tenant selection
        return;
      } catch (error) {
        console.error('Error getting tenants:', error);
        this.postMessage({
          command: 'error',
          error: 'Failed to load tenants for multi-tenant collection',
        });
        return;
      }
    }

    // For non-multi-tenant collections, proceed normally
    this.postMessage({
      command: 'schemaLoaded',
      schema,
      collectionName: this._collectionName,
      isMultiTenant: false,
      serverVersion: serverVersion || undefined,
      readOnly: this._isConnectionReadOnly(),
    });

    // Fetch initial objects for non-multi-tenant collections
    const result = await this._api.fetchObjects({
      collectionName: this._collectionName,
      limit: 20,
      offset: 0,
      references: this._references,
      vectors: this._vectors,
    });

    this.postMessage({
      command: 'objectsLoaded',
      objects: result.objects,
      total: result.total,
      unfilteredTotal: result.unfilteredTotal,
    });
  }

  /**
   * Handles fetch objects request
   */
  private async _handleFetchObjects(message: WebviewMessage): Promise<void> {
    if (!this._api) {
      this.postMessage({
        command: 'error',
        error: 'Weaviate connection lost. Please reconnect.',
        requestId: message.requestId,
      });
      return;
    }

    try {
      // For multi-tenant collections, ensure a tenant is selected
      // Silently ignore the request if no tenant is selected - modal will be shown
      if (this._isMultiTenant && !this._selectedTenant && !message.tenant) {
        return;
      }

      // Use stored tenant if available, otherwise use message tenant
      const tenantToUse = this._selectedTenant || message.tenant;

      this._vectors = message.vectors ?? this._vectors;

      const result = await this._api.fetchObjects({
        collectionName: this._collectionName,
        tenant: tenantToUse,
        limit: message.limit || 20,
        offset: message.offset || 0,
        properties: message.properties,
        sortBy: message.sortBy,
        where: message.where, // Pass filter conditions to API
        matchMode: message.matchMode, // Pass AND/OR logic to API
        vectorSearch: message.vectorSearch, // Pass vector search params to API
        queryProfile: message.queryProfile, // Pass query profiling flag to API
        references: this._references,
        vectors: message.vectorSearch ? [] : this._vectors,
      });

      this.postMessage({
        command: 'objectsLoaded',
        objects: result.objects,
        total: result.total,
        unfilteredTotal: result.unfilteredTotal,
        queryProfile: result.queryProfile,
        requestId: message.requestId, // Echo back request ID
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Vector search failed';
      console.error('DataExplorerPanel fetch error:', error);
      this.postMessage({
        command: 'error',
        error: errorMessage,
        requestId: message.requestId, // Echo back request ID for error too
      });
    }
  }

  /**
   * Handles get schema request
   */
  private async _handleGetSchema(): Promise<void> {
    if (!this._api) {
      this.postMessage({
        command: 'error',
        error: 'Weaviate connection lost. Please reconnect.',
      });
      return;
    }

    const schema = await this._api.getCollectionSchema(this._collectionName);
    this._references = schema.references ?? [];
    this.postMessage({
      command: 'schemaLoaded',
      schema,
      collectionName: this._collectionName,
      readOnly: this._isConnectionReadOnly(),
    });
  }

  /**
   * Resolves the cross-references of one object for the detail panel
   */
  private async _handleGetReferences(message: WebviewMessage): Promise<void> {
    const { uuid } = message;
    if (!this._api || !uuid || !UUID_PATTERN.test(uuid)) {
      return;
    }
    const references = await this._api.getObjectReferences(
      this._collectionName,
      uuid,
      this._references,
      this._selectedTenant
    );
    this.postMessage({ command: 'referencesLoaded', uuid, references });
  }

  /**
   * Loads the vectors of one object for the detail panel
   */
  private async _handleGetVectors(message: WebviewMessage): Promise<void> {
    const { uuid } = message;
    if (!this._api || !uuid || !UUID_PATTERN.test(uuid)) {
      return;
    }
    const object = await this._api
      .getObjectByUuid(this._collectionName, uuid, this._selectedTenant)
      .catch(() => null);
    this.postMessage({
      command: 'vectorsLoaded',
      uuid,
      vectors: object ? (object.vectors ?? {}) : undefined,
    });
  }

  /**
   * Opens a referenced object in its own collection's Data Explorer
   */
  private async _handleOpenReference(message: WebviewMessage): Promise<void> {
    const { uuid, collectionName } = message;
    const isTarget = this._references.some((ref) =>
      ref.targetCollections.some((target) => target === collectionName)
    );
    if (!isTarget || !uuid || !UUID_PATTERN.test(uuid)) {
      this.postMessage({ command: 'error', error: 'Invalid cross-reference' });
      return;
    }
    await vscode.commands.executeCommand('weaviate.openDataExplorer', {
      connectionId: this._connectionId,
      collectionName,
      targetUuid: uuid,
    });
  }

  /**
   * Handles get object detail request
   */
  private async _handleGetObjectDetail(uuid: string): Promise<void> {
    if (!this._api) {
      this.postMessage({
        command: 'error',
        error: 'Weaviate connection lost. Please reconnect.',
      });
      return;
    }

    const object = await this._api.getObjectByUuid(
      this._collectionName,
      uuid,
      this._selectedTenant
    );
    this.postMessage({
      command: 'objectDetailLoaded',
      object,
    });
  }
  /**
   * Handles get tenants request for multi-tenant collections
   */
  private async _handleGetTenants(): Promise<void> {
    if (!this._api) {
      this.postMessage({
        command: 'error',
        error: 'Weaviate connection lost. Please reconnect.',
      });
      return;
    }

    try {
      const schema = await this._api.getCollectionSchema(this._collectionName);
      const isMultiTenant = !!(schema.multiTenancy as any)?.enabled;

      if (!isMultiTenant) {
        this.postMessage({
          command: 'tenantsLoaded',
          tenants: [],
          isMultiTenant: false,
        });
        return;
      }

      const tenants = await this._api.getTenants(this._collectionName);
      tenants.sort((a, b) => a.name.localeCompare(b.name));
      this.postMessage({
        command: 'tenantsLoaded',
        tenants,
        isMultiTenant: true,
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to get tenants';
      console.error('DataExplorerPanel get tenants error:', error);
      this.postMessage({
        command: 'error',
        error: errorMessage,
      });
    }
  }

  /**
   * Handles set tenant request - updates the selected tenant and reloads data
   */
  private async _handleSetTenant(message: WebviewMessage): Promise<void> {
    if (!this._api) {
      this.postMessage({
        command: 'error',
        error: 'Weaviate connection lost. Please reconnect.',
      });
      return;
    }

    try {
      // Store the selected tenant
      this._selectedTenant = message.tenant;

      // Fetch initial objects with the new tenant
      const result = await this._api.fetchObjects({
        collectionName: this._collectionName,
        tenant: message.tenant,
        references: this._references,
        vectors: this._vectors,
      });

      this.postMessage({
        command: 'tenantChanged',
        tenant: message.tenant,
        objects: result.objects,
        total: result.total,
        unfilteredTotal: result.unfilteredTotal,
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to set tenant';
      console.error('DataExplorerPanel set tenant error:', error);
      this.postMessage({
        command: 'error',
        error: errorMessage,
      });
    }
  }
  // =====================================================
  // Phase 5: Aggregation and Export Handlers
  // =====================================================

  /**
   * Handles get aggregations request
   */
  private async _handleGetAggregations(message: WebviewMessage): Promise<void> {
    if (!this._api) {
      this.postMessage({
        command: 'error',
        error: 'Weaviate connection lost. Please reconnect.',
        requestId: message.requestId,
      });
      return;
    }

    try {
      const params: AggregationParams = message.aggregationParams || {
        collectionName: this._collectionName,
      };

      // Ensure collection name is set
      params.collectionName = this._collectionName;

      const aggregations = await this._api.getAggregations(params);

      this.postMessage({
        command: 'aggregationsLoaded',
        aggregations,
        requestId: message.requestId,
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to get aggregations';
      console.error('DataExplorerPanel aggregations error:', error);
      this.postMessage({
        command: 'error',
        error: errorMessage,
        requestId: message.requestId,
      });
    }
  }

  /**
   * Handles export objects request
   */
  private async _handleExportObjects(message: WebviewMessage): Promise<void> {
    if (!this._api) {
      this.postMessage({
        command: 'error',
        error: 'Weaviate connection lost. Please reconnect.',
        requestId: message.requestId,
      });
      return;
    }

    // Create abort controller for this export
    this._exportAbortController = new AbortController();

    try {
      const params: ExportParams = message.exportParams || {
        collectionName: this._collectionName,
        scope: 'currentPage',
        format: 'json',
        options: {
          includeMetadata: true,
          includeVectors: false,
          flattenNested: false,
          includeProperties: true,
        },
      };

      // Ensure collection name is set
      params.collectionName = this._collectionName;

      // Ensure tenant is set if we have a selected tenant
      if (this._selectedTenant) {
        params.tenant = this._selectedTenant;
      }

      const exportResult = await this._api.exportObjects(
        params,
        this._exportAbortController.signal
      );

      // Show save dialog with proper default path
      const fileExtension = exportResult.format === 'json' ? 'json' : 'csv';
      const filters: Record<string, string[]> = {};
      if (exportResult.format === 'json') {
        filters['JSON Files'] = ['json'];
      } else {
        filters['CSV Files'] = ['csv'];
      }
      filters['All Files'] = ['*'];

      // Use workspace folder or home directory as default location
      const defaultFolder =
        vscode.workspace.workspaceFolders?.[0]?.uri || vscode.Uri.file(require('os').homedir());
      const defaultUri = vscode.Uri.joinPath(defaultFolder, exportResult.filename);

      const uri = await vscode.window.showSaveDialog({
        defaultUri,
        filters,
      });

      if (uri) {
        // Write file
        await vscode.workspace.fs.writeFile(uri, Buffer.from(exportResult.data, 'utf-8'));

        // Show success message
        vscode.window.showInformationMessage(
          `Exported ${exportResult.objectCount} objects to ${path.basename(uri.fsPath)}`
        );

        // Send success back to webview
        this.postMessage({
          command: 'exportComplete',
          requestId: message.requestId,
        });
      } else {
        // User cancelled the save dialog
        this.postMessage({
          command: 'error',
          error: 'Export cancelled',
          requestId: message.requestId,
        });
      }
    } catch (error) {
      // Check if it was a cancellation
      if (error instanceof Error && error.message === 'Export cancelled') {
        this.postMessage({
          command: 'exportCancelled',
          requestId: message.requestId,
        });
      } else {
        const errorMessage = error instanceof Error ? error.message : 'Export failed';
        console.error('DataExplorerPanel export error:', error);
        this.postMessage({
          command: 'error',
          error: errorMessage,
          requestId: message.requestId,
        });
      }
    } finally {
      // Clean up abort controller
      this._exportAbortController = undefined;
    }
  }

  /**
   * Handles cancel export request
   */
  private _handleCancelExport(message: WebviewMessage): void {
    if (this._exportAbortController) {
      console.log('Cancelling export...');
      this._exportAbortController.abort();
      // The abort will be caught in _handleExportObjects and send exportCancelled message
    } else {
      // No active export
      this.postMessage({
        command: 'exportCancelled',
        requestId: message.requestId,
      });
    }
  }

  /**
   * Handles import objects request (Phase 6).
   * For url sources the host fetches the payload; file/paste text arrives inline.
   */
  private async _handleImportObjects(message: WebviewMessage): Promise<void> {
    if (!this._api) {
      this.postMessage({
        command: 'error',
        error: 'Weaviate connection lost. Please reconnect.',
        requestId: message.requestId,
      });
      return;
    }
    if (this._blockWriteIfReadOnly(message.requestId)) {
      return;
    }

    try {
      const params: ImportParams = {
        collectionName: this._collectionName,
        source: message.importParams?.source || 'paste',
        format: message.importParams?.format || 'json',
        payload: message.importParams?.payload || '',
      };

      if (this._selectedTenant) {
        params.tenant = this._selectedTenant;
      }

      if (params.source === 'url') {
        params.payload = await this._fetchImportUrl(params.payload);
      }

      const importResult = await this._api.importObjects(params);

      vscode.window.showInformationMessage(
        `Imported ${importResult.importedCount} object${importResult.importedCount === 1 ? '' : 's'}` +
          (importResult.failedCount > 0 ? ` (${importResult.failedCount} failed)` : '') +
          ` into ${this._collectionName}`
      );

      this.postMessage({
        command: 'importComplete',
        importResult,
        requestId: message.requestId,
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Import failed';
      console.error('DataExplorerPanel import error:', error);
      this.postMessage({
        command: 'error',
        error: errorMessage,
        requestId: message.requestId,
      });
    }
  }

  /**
   * Fetches an import payload from a remote URL with timeout and size cap.
   */
  private async _fetchImportUrl(url: string): Promise<string> {
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      throw new Error('Invalid import URL');
    }
    assertImportUrlScheme(parsed);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    try {
      let current = parsed;

      // Follow redirects by hand so every hop is re-validated: fetch's own
      // redirect handling would happily land on localhost or a metadata IP.
      for (let hop = 0; hop <= MAX_IMPORT_REDIRECTS; hop += 1) {
        await assertPublicImportHost(current);

        const response = await fetch(current.toString(), {
          signal: controller.signal,
          redirect: 'manual',
        });

        if (response.status >= 300 && response.status < 400) {
          const location = response.headers?.get?.('location');
          if (!location) {
            throw new Error('Import URL redirect is missing a Location header');
          }
          try {
            current = new URL(location, current);
          } catch {
            throw new Error('Import URL redirect target is invalid');
          }
          assertImportUrlScheme(current);
          continue;
        }

        if (!response.ok) {
          throw new Error(`Import URL returned ${response.status} ${response.statusText}`);
        }

        return await this._readImportResponse(response);
      }

      throw new Error(`Import URL exceeded ${MAX_IMPORT_REDIRECTS} redirects`);
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error('Import URL request timed out after 30s');
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  /**
   * Reads an import response body, enforcing the payload size cap.
   */
  private async _readImportResponse(response: Response): Promise<string> {
    const maxPayloadBytes = MAX_IMPORT_PAYLOAD_CHARS * 4;
    const contentLength = response.headers?.get?.('content-length');
    if (contentLength && Number(contentLength) > maxPayloadBytes) {
      throw new Error('Import payload exceeds the 10 MB limit');
    }

    // Some test/runtime fetch implementations do not expose a body stream.
    // Keep the fallback bounded by validating the resulting text.
    if (!response.body) {
      const text = await response.text();
      if (text.length > MAX_IMPORT_PAYLOAD_CHARS) {
        throw new Error('Import payload exceeds the 10 MB limit');
      }
      return text;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let text = '';
    let byteLength = 0;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }

        byteLength += value.byteLength;
        if (byteLength > maxPayloadBytes) {
          await reader.cancel().catch(() => undefined);
          throw new Error('Import payload exceeds the 10 MB limit');
        }

        text += decoder.decode(value, { stream: true });
        if (text.length > MAX_IMPORT_PAYLOAD_CHARS) {
          await reader.cancel().catch(() => undefined);
          throw new Error('Import payload exceeds the 10 MB limit');
        }
      }

      text += decoder.decode();
      if (text.length > MAX_IMPORT_PAYLOAD_CHARS) {
        throw new Error('Import payload exceeds the 10 MB limit');
      }
      return text;
    } finally {
      reader.releaseLock();
    }
  }

  /**
   * Handles single-object update request (Phase 6)
   */
  private async _handleUpdateObject(message: WebviewMessage): Promise<void> {
    if (!this._api) {
      this.postMessage({
        command: 'error',
        error: 'Weaviate connection lost. Please reconnect.',
        requestId: message.requestId,
      });
      return;
    }
    if (this._blockWriteIfReadOnly(message.requestId)) {
      return;
    }

    try {
      const params: UpdateObjectParams = {
        collectionName: this._collectionName,
        uuid: message.updateObjectParams?.uuid || message.uuid || '',
        properties: message.updateObjectParams?.properties || {},
      };
      if (this._selectedTenant) {
        params.tenant = this._selectedTenant;
      }

      const result = await this._api.updateObject(params);
      this.postMessage({
        command: 'objectUpdated',
        uuid: result.uuid,
        requestId: message.requestId,
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Update failed';
      console.error('DataExplorerPanel update error:', error);
      this.postMessage({
        command: 'error',
        error: errorMessage,
        requestId: message.requestId,
      });
    }
  }

  /**
   * Handles single-object delete request (Phase 6)
   */
  private async _handleDeleteObject(message: WebviewMessage): Promise<void> {
    if (!this._api) {
      this.postMessage({
        command: 'error',
        error: 'Weaviate connection lost. Please reconnect.',
        requestId: message.requestId,
      });
      return;
    }
    if (this._blockWriteIfReadOnly(message.requestId)) {
      return;
    }

    try {
      const params: DeleteObjectParams = {
        collectionName: this._collectionName,
        uuid: message.deleteObjectParams?.uuid || message.uuid || '',
      };
      if (this._selectedTenant) {
        params.tenant = this._selectedTenant;
      }

      const result = await this._api.deleteObject(params);
      this.postMessage({
        command: 'objectDeleted',
        uuid: result.uuid,
        requestId: message.requestId,
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Delete failed';
      console.error('DataExplorerPanel delete error:', error);
      this.postMessage({
        command: 'error',
        error: errorMessage,
        requestId: message.requestId,
      });
    }
  }

  /**
   * Updates the webview HTML content
   */
  private _update(): void {
    const webview = this._panel.webview;
    this._panel.webview.html = this._getHtmlForWebview(webview);
  }

  /**
   * Generates the HTML content for the webview
   */
  private _getHtmlForWebview(webview: vscode.Webview): string {
    const distPath = vscode.Uri.joinPath(this._extensionUri, 'dist', 'webview');
    const htmlPath = path.join(distPath.fsPath, 'data-explorer.html');

    let html: string;
    try {
      html = fs.readFileSync(htmlPath, 'utf8');
    } catch {
      // Fallback HTML if bundle is not built
      return `<!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Data Explorer</title>
          <style>
            body {
              font-family: var(--vscode-font-family);
              background-color: var(--vscode-editor-background);
              color: var(--vscode-editor-foreground);
              padding: 20px;
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
              height: 100vh;
              margin: 0;
            }
            .error-container {
              text-align: center;
              max-width: 500px;
            }
            h1 { color: var(--vscode-errorForeground); }
            p { color: var(--vscode-descriptionForeground); }
            code {
              background-color: var(--vscode-textCodeBlock-background);
              padding: 2px 6px;
              border-radius: 3px;
            }
          </style>
        </head>
        <body>
          <div class="error-container">
            <h1>Data Explorer Not Built</h1>
            <p>The Data Explorer webview bundle has not been built yet.</p>
            <p>Please run: <code>npm run build:webview</code></p>
          </div>
        </body>
        </html>`;
    }

    // Replace asset paths with webview URIs
    html = html.replace(/(src|href)="([^"]+)"/g, (match, attr, assetPath) => {
      if (assetPath.startsWith('http') || assetPath.startsWith('//')) {
        return match;
      }
      const assetUri = webview.asWebviewUri(vscode.Uri.joinPath(distPath, assetPath));
      return `${attr}="${assetUri}"`;
    });

    // Add CSP
    const cspSource = webview.cspSource;
    html = html.replace(
      '<head>',
      `<head>
        <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'nonce-{{nonce}}' ${cspSource}; script-src 'nonce-{{nonce}}' ${cspSource}; img-src ${cspSource} https: data:; font-src ${cspSource}; connect-src ${cspSource};">`
    );

    // Replace nonce placeholder with validation
    const nonce = this._getNonce();
    const noncePlaceholderCount = (html.match(/{{nonce}}/g) || []).length;
    html = html.replace(/{{nonce}}/g, nonce);

    // Validate all placeholders were replaced
    const remainingPlaceholders = (html.match(/{{nonce}}/g) || []).length;
    if (remainingPlaceholders > 0) {
      throw new Error(
        `CSP nonce replacement incomplete: ${remainingPlaceholders} placeholders remain unreplaced.`
      );
    }
    if (noncePlaceholderCount === 0) {
      throw new Error(
        'CSP nonce replacement: No {{nonce}} placeholders found in HTML. Expected at least 2.'
      );
    }

    // Inject initial data
    // Bug 2 fix: escape <, >, & so a malicious connection name can't break out of the <script> tag.
    const initScript = `
      <script nonce="${nonce}">
        window.initialData = ${safeJsonStringify({
          collectionName: this._collectionName,
          connectionId: this._connectionId,
          targetUuid: this._initialTargetUuid ?? null,
          readOnly: this._isConnectionReadOnly(),
          queryProfileEnabled:
            this.globalState?.get<boolean>(DataExplorerPanel.QUERY_PROFILE_PREFERENCE_KEY, false) ??
            false,
        })};
      </script>
    `;
    html = html.replace('</head>', `${initScript}</head>`);

    return html;
  }

  /**
   * Processes queued messages after client becomes available
   */
  private async _processMessageQueue(): Promise<void> {
    if (this._messageQueue.length === 0) {
      return;
    }

    console.log(`Processing ${this._messageQueue.length} queued messages`);

    // Notify webview that connection is ready
    this.postMessage({
      command: 'connectionStatus',
      status: 'connected',
      message: 'Connected to Weaviate',
    });

    // Process all queued messages
    const queue = [...this._messageQueue];
    this._messageQueue = [];

    for (const message of queue) {
      try {
        await this._handleMessage(message);
      } catch (error) {
        console.error('Error processing queued message:', error);
        this.postMessage({
          command: 'error',
          error: error instanceof Error ? error.message : 'Failed to process queued message',
          requestId: message.requestId,
        });
      }
    }
  }

  /**
   * Generates a cryptographically secure nonce for CSP
   */
  private _getNonce(): string {
    return crypto.randomBytes(16).toString('base64');
  }
}
