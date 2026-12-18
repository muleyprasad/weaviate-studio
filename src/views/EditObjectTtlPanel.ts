import * as vscode from 'vscode';
import * as fs from 'fs';

export interface ObjectTtlUpdateData {
  enabled: boolean;
  basis: 'creation' | 'update' | 'property';
  defaultTTLSeconds: number;
  propertyName?: string;
  filterExpiredObjects?: boolean;
}

export interface ObjectTtlInitData {
  enabled: boolean;
  basis: 'creation' | 'update' | 'property';
  defaultTTLSeconds: number;
  propertyName: string;
  filterExpiredObjects: boolean;
  readOnly: boolean;
}

/**
 * Small form to change a collection's object TTL. One panel per collection.
 */
export class EditObjectTtlPanel {
  private static readonly panels = new Map<string, EditObjectTtlPanel>();
  private readonly _panel: vscode.WebviewPanel;
  private readonly _extensionUri: vscode.Uri;
  private _disposables: vscode.Disposable[] = [];
  private readonly _connectionId: string;
  private readonly _collectionName: string;
  private _init: ObjectTtlInitData;

  private constructor(
    panel: vscode.WebviewPanel,
    extensionUri: vscode.Uri,
    connectionId: string,
    collectionName: string,
    init: ObjectTtlInitData,
    private readonly onSaveCallback: (data: ObjectTtlUpdateData) => Promise<void>
  ) {
    this._panel = panel;
    this._extensionUri = extensionUri;
    this._connectionId = connectionId;
    this._collectionName = collectionName;
    this._init = init;

    this._update();
    this._panel.onDidDispose(() => this.dispose(), null, this._disposables);
    this._panel.webview.onDidReceiveMessage(
      async (message) => this._handleMessage(message),
      null,
      this._disposables
    );
  }

  private static _key(connectionId: string, collectionName: string): string {
    return `${connectionId}:${collectionName}`;
  }

  public static createOrShow(
    extensionUri: vscode.Uri,
    connectionId: string,
    collectionName: string,
    init: ObjectTtlInitData,
    onSaveCallback: (data: ObjectTtlUpdateData) => Promise<void>
  ): EditObjectTtlPanel {
    const column = vscode.window.activeTextEditor
      ? vscode.window.activeTextEditor.viewColumn
      : undefined;

    const key = EditObjectTtlPanel._key(connectionId, collectionName);
    const existing = EditObjectTtlPanel.panels.get(key);
    if (existing) {
      existing._init = init;
      existing._panel.reveal(column);
      existing.postMessage({ command: 'initData', ...existing._payload() });
      return existing;
    }

    const panel = vscode.window.createWebviewPanel(
      'weaviateEditObjectTtl',
      `Object TTL: ${collectionName}`,
      column || vscode.ViewColumn.One,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [vscode.Uri.joinPath(extensionUri, 'dist', 'webview')],
      }
    );

    const instance = new EditObjectTtlPanel(
      panel,
      extensionUri,
      connectionId,
      collectionName,
      init,
      onSaveCallback
    );
    EditObjectTtlPanel.panels.set(key, instance);
    return instance;
  }

  public postMessage(message: any): void {
    this._panel.webview.postMessage(message);
  }

  private _payload() {
    return {
      connectionId: this._connectionId,
      collectionName: this._collectionName,
      ...this._init,
    };
  }

  private async _handleMessage(message: any): Promise<void> {
    switch (message?.command) {
      case 'ready':
        this.postMessage({ command: 'initData', ...this._payload() });
        break;
      case 'save':
        try {
          await this.onSaveCallback({
            enabled: !!message.enabled,
            basis:
              message.basis === 'update' || message.basis === 'property'
                ? message.basis
                : 'creation',
            defaultTTLSeconds: Number(message.defaultTTLSeconds),
            propertyName:
              typeof message.propertyName === 'string' ? message.propertyName : undefined,
            filterExpiredObjects:
              typeof message.filterExpiredObjects === 'boolean'
                ? message.filterExpiredObjects
                : undefined,
          });
          this.postMessage({ command: 'saved' });
          this.dispose();
        } catch (error) {
          this.postMessage({
            command: 'error',
            message: error instanceof Error ? error.message : String(error),
          });
        }
        break;
      case 'cancel':
        this.dispose();
        break;
      default:
        break;
    }
  }

  public dispose(): void {
    EditObjectTtlPanel.panels.delete(
      EditObjectTtlPanel._key(this._connectionId, this._collectionName)
    );
    this._panel.dispose();
    while (this._disposables.length) {
      this._disposables.pop()?.dispose();
    }
  }

  private _update(): void {
    this._panel.webview.html = this._getHtmlForWebview(this._panel.webview);
  }

  private _getHtmlForWebview(webview: vscode.Webview): string {
    const distPath = vscode.Uri.joinPath(this._extensionUri, 'dist', 'webview');
    const htmlPath = vscode.Uri.joinPath(distPath, 'editObjectTtl.html');

    let html = '';
    try {
      html = fs.readFileSync(htmlPath.fsPath, 'utf8');
    } catch (error) {
      console.error('Failed to read HTML file:', error);
      return `<!DOCTYPE html><html><body>
        <h1>Error loading Edit Object TTL panel</h1>
        <p>The webview bundle has not been built. Please run: npm run build:webview</p>
        </body></html>`;
    }

    html = html.replace(/(src|href)="([^"]+)"/g, (match, attr, assetPath) => {
      if (assetPath.startsWith('http') || assetPath.startsWith('//')) {
        return match;
      }
      const assetUri = webview.asWebviewUri(vscode.Uri.joinPath(distPath, assetPath));
      return `${attr}="${assetUri}"`;
    });

    const cspSource = webview.cspSource;
    html = html.replace(
      '<head>',
      `<head>
        <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'nonce-{{nonce}}' ${cspSource}; script-src 'nonce-{{nonce}}' ${cspSource}; img-src ${cspSource} https: data:; font-src ${cspSource}; connect-src ${cspSource};">`
    );

    const nonce = this._getNonce();
    html = html.replace(/{{nonce}}/g, nonce);
    return html;
  }

  private _getNonce(): string {
    let text = '';
    const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    for (let i = 0; i < 32; i++) {
      text += possible.charAt(Math.floor(Math.random() * possible.length));
    }
    return text;
  }
}
