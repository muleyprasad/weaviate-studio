/**
 * Data Explorer TypeScript Types
 * Defines interfaces for state management, API responses, and UI components
 */

import type { Vectors } from 'weaviate-client';
import type { ReferenceSchema } from '../../shared/references';

// Weaviate object structure
/** An object that a cross-reference points to */
export interface ReferencedObject {
  uuid: string;
  collection: string;
  label?: string;
}

/**
 * Referenced objects by reference property. A missing key means the references
 * were not loaded; an empty array means there are none.
 */
export type ObjectReferences = Record<string, ReferencedObject[]>;

export interface WeaviateObject {
  uuid: string;
  properties: Record<string, unknown>;
  // Kept out of `properties`, which the edit dialog sends back on save
  references?: ObjectReferences;
  metadata?: WeaviateObjectMetadata;
  vector?: number[];
  vectors?: Vectors;
}

export interface HybridExplainScoreDetails {
  // BM25/keyword search score components
  bm25?: number;
  keyword?: number;

  // Vector search score components
  vector?: number;
  nearText?: number;

  // Combined/final scores
  combined?: number;
  score?: number;

  // Additional metadata
  matchedTerms?: string[];
  keywords?: string[];
}

/**
 * Raw explainScore format from Weaviate API
 * Can be either a JSON string or an object with various field names
 */
export interface WeaviateExplainScoreRaw {
  bm25?: number;
  keyword?: number;
  vector?: number;
  nearText?: number;
  score?: number;
  matchedTerms?: string[];
  keywords?: string[];
}

export interface WeaviateObjectMetadata {
  uuid?: string;
  creationTime?: string;
  lastUpdateTime?: string;
  creationTimeUnix?: number;
  lastUpdateTimeUnix?: number;
  distance?: number;
  certainty?: number;
  score?: number;
  explainScore?: string | HybridExplainScoreDetails; // Can be string or structured object
}

// Tenant information
export interface TenantInfo {
  name: string;
  activityStatus?: string; // Can be ACTIVE, INACTIVE, HOT, COLD, FROZEN, UNFROZEN
}

// Collection schema types
export interface CollectionConfig {
  name: string;
  description?: string;
  properties?: PropertyConfig[];
  references?: ReferenceSchema[];
  vectorizerConfig?: unknown;
  generativeConfig?: unknown;
  replicationConfig?: unknown;
  invertedIndex?: unknown;
  multiTenancy?: unknown;
  shardingConfig?: unknown;
  vectorIndexConfig?: unknown;
}

export interface PropertyConfig {
  name: string;
  dataType: string[];
  description?: string;
  indexFilterable?: boolean;
  indexSearchable?: boolean;
  skipVectorisation?: boolean;
  tokenization?: string;
  nestedProperties?: PropertyConfig[];
}

// Pagination state
export interface PaginationState {
  currentPage: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

// Sort state
export interface SortState {
  field: string;
  direction: 'asc' | 'desc';
}

// Column configuration
export interface ColumnConfig {
  id: string;
  name: string;
  dataType: string;
  visible: boolean;
  pinned: boolean;
  width?: number;
  order: number;
}

// Data Explorer main state
export interface DataExplorerState {
  // Collection
  collectionName: string;
  schema: CollectionConfig | null;

  // Multi-tenancy
  availableTenants: TenantInfo[];
  selectedTenant: string | null;
  isMultiTenant: boolean;

  // Data
  objects: WeaviateObject[];
  totalCount: number;
  unfilteredTotalCount: number; // Total count without filters applied
  loading: boolean;
  error: string | null;

  // Pagination
  currentPage: number;
  pageSize: number;

  // UI
  visibleColumns: string[];
  pinnedColumns: string[];
  columnWidths: Record<string, number>;
  columnOrder: string[];
  sortBy: SortState | null;
  selectedRows: Set<string>; // UUIDs
  selectedObjectId: string | null; // For detail panel
  showDetailPanel: boolean;
  showColumnManager: boolean;
}

// Action types for reducer
export type DataExplorerAction =
  | { type: 'SET_COLLECTION'; payload: { name: string; schema: CollectionConfig } }
  | { type: 'SET_DATA'; payload: { objects: WeaviateObject[]; total: number } }
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_ERROR'; payload: string | null }
  | { type: 'SET_PAGE'; payload: number }
  | { type: 'SET_PAGE_SIZE'; payload: number }
  | { type: 'SET_VISIBLE_COLUMNS'; payload: string[] }
  | { type: 'TOGGLE_COLUMN'; payload: string }
  | { type: 'SET_PINNED_COLUMNS'; payload: string[] }
  | { type: 'TOGGLE_PIN_COLUMN'; payload: string }
  | { type: 'SET_COLUMN_WIDTH'; payload: { column: string; width: number } }
  | { type: 'SET_COLUMN_ORDER'; payload: string[] }
  | { type: 'TOGGLE_ROW_SELECTION'; payload: string }
  | { type: 'SELECT_ALL_ROWS'; payload: boolean }
  | { type: 'CLEAR_SELECTION' }
  | { type: 'SET_SORT'; payload: SortState | null }
  | { type: 'SELECT_OBJECT'; payload: string | null }
  | { type: 'TOGGLE_DETAIL_PANEL'; payload?: boolean }
  | { type: 'TOGGLE_COLUMN_MANAGER'; payload?: boolean }
  | { type: 'RESET_STATE' };

// Filter types for Phase 2
export type FilterOperator =
  | 'Equal'
  | 'NotEqual'
  | 'GreaterThan'
  | 'GreaterThanEqual'
  | 'LessThan'
  | 'LessThanEqual'
  | 'Like'
  | 'ContainsAny'
  | 'ContainsAll'
  | 'IsNull'
  | 'IsNotNull';

export interface FilterCondition {
  id: string;
  path: string;
  operator: FilterOperator;
  value: unknown;
  valueType?: 'text' | 'number' | 'boolean' | 'date';
}

// Filter match mode for combining filters
export type FilterMatchMode = 'AND' | 'OR';

// =====================================================
// Query Profiling Types (Weaviate ≥ 1.36.9)
// =====================================================

export interface SearchProfile {
  details: Record<string, string>;
}

export interface ShardProfile {
  name: string;
  node: string;
  searches: Record<string, SearchProfile>;
}

export interface QueryProfile {
  shards: ShardProfile[];
}

// Vector search types for Phase 3
export type VectorSearchType = 'none' | 'nearText' | 'nearVector' | 'nearObject' | 'hybrid';

// Multi-target vector search types
export type JoinStrategy = 'minimum' | 'sum' | 'average' | 'manual-weights' | 'relative-score';

export interface MultiTargetPayload {
  combination: JoinStrategy;
  targetVectors: string[];
  weights?: Record<string, number>;
}

export interface NamedVectorInfo {
  name: string;
  vectorizerName: string;
  vectorizerConfig: unknown;
  indexType: string;
  indexConfig: unknown;
  isMuvera: boolean;
  isMultiVector: boolean;
  properties?: string[];
}

export type BoostKind = 'filter' | 'propertyValue' | 'timeDecay' | 'numericDecay';
export type BoostCurve = 'exponential' | 'gaussian' | 'linear';
export type BoostModifier = 'log1p' | 'sqrt';

export interface BoostConditionInput {
  kind: BoostKind;
  property: string;
  value?: string;
  modifier?: BoostModifier;
  scale?: string;
  origin?: string;
  curve?: BoostCurve;
  /** Optional falloff at one scale of distance. A number in (0, 1], kept as text while typing. */
  decay?: string;
  weight?: number;
}

/** Serializable boost. The extension host turns a filter into a client Filter. */
export interface BoostRequest {
  weight?: number;
  depth?: number;
  condition: BoostConditionInput;
}

// MMR diversity selection (Weaviate ≥ 1.39)
// Mirrors `DiversityConfig` in weaviate-client: { type: 'mmr', limit?, balance? }
export interface MmrDiversityOptions {
  type: 'mmr';
  balance?: number; // 0 = max diversity, 1 = max relevance (default 0.5)
  limit?: number; // Candidate pool size MMR re-ranks (server default when omitted)
}

export interface VectorSearchParams {
  type: VectorSearchType;
  // nearText parameters
  text?: string;
  // nearVector parameters
  vector?: number[];
  // nearObject parameters
  objectId?: string;
  // Common parameters
  certainty?: number;
  distance?: number;
  distanceMetric?: string;
  targetVector?: string | MultiTargetPayload;
  // MMR diversity selection (Weaviate ≥ 1.39, near-* and hybrid)
  diversity?: MmrDiversityOptions;
  // Boost rescoring (Weaviate ≥ 1.39)
  boost?: BoostRequest;
  // Hybrid search parameters
  alpha?: number; // 0 = pure BM25, 1 = pure vector
  fusionType?: 'rankedFusion' | 'relativeScoreFusion';
  properties?: string[]; // Which properties to search in
}

// Fetch params for API
export interface FetchObjectsParams {
  collectionName: string;
  tenant?: string; // For multi-tenant collections
  limit?: number;
  offset?: number;
  properties?: string[];
  sortBy?: SortState;
  where?: FilterCondition[]; // Phase 2: Filter support
  matchMode?: FilterMatchMode; // Phase 2: AND/OR logic
  vectorSearch?: VectorSearchParams; // Phase 3: Vector search support
  queryProfile?: boolean; // Query profiling (Weaviate ≥ 1.36.9)
  references?: ReferenceSchema[]; // Cross-references to resolve (none by default)
  vectors?: string[]; // Names of the vectors to return (all by default)
}

// Fetch response type
export interface FetchObjectsResponse {
  objects: WeaviateObject[];
  total: number;
  unfilteredTotal?: number; // Total count without filters (only set when filters are active)
  queryProfile?: QueryProfile; // Query profiling data (when requested)
}

// Message types for extension <-> webview communication
export type ExtensionMessageCommand =
  | 'init'
  | 'objectsLoaded'
  | 'schemaLoaded'
  | 'objectDetailLoaded'
  | 'error'
  | 'updateData'
  | 'refresh'
  | 'connectionStatus' // Connection state updates
  // Multi-tenancy
  | 'tenantsLoaded'
  | 'tenantChanged'
  // Phase 5: Aggregations and Export
  | 'aggregationsLoaded'
  | 'exportComplete'
  | 'exportProgress'
  | 'exportCancelled'
  // Phase 6: Import and row actions
  | 'importComplete'
  | 'objectUpdated'
  | 'objectDeleted'
  | 'readOnlyChanged'
  // Integration: deep-link to a specific object from external panels
  | 'openObjectDetail'
  // Cross-references
  | 'referencesLoaded'
  // Vectors of a single object
  | 'vectorsLoaded';

export type WebviewMessageCommand =
  | 'initialize'
  | 'fetchObjects'
  | 'getSchema'
  | 'getObjectDetail'
  | 'refresh'
  // Cross-references
  | 'getReferences'
  | 'openReference'
  // Vectors of a single object
  | 'getVectors'
  // Multi-tenancy
  | 'getTenants'
  | 'setTenant'
  // Query profiling preference
  | 'setQueryProfilePreference'
  // Phase 5: Aggregations and Export
  | 'getAggregations'
  | 'exportObjects'
  | 'cancelExport'
  // Phase 6: Import and row actions
  | 'importObjects'
  | 'updateObject'
  | 'deleteObject'
  // Integration
  | 'openRagChat';

export interface ExtensionMessage {
  command: ExtensionMessageCommand;
  data?: unknown;
  error?: string;
  collectionName?: string;
  objects?: WeaviateObject[];
  schema?: CollectionConfig;
  object?: WeaviateObject;
  total?: number;
  unfilteredTotal?: number; // Total count without filters
  requestId?: string; // Match with request ID
  // Connection status
  status?: 'connecting' | 'connected' | 'disconnected';
  message?: string;
  // Multi-tenancy
  tenants?: TenantInfo[];
  tenant?: string;
  isMultiTenant?: boolean;
  // Server metadata
  serverVersion?: string;
  // Query profiling
  queryProfile?: QueryProfile;
  // Phase 5: Aggregations and Export
  aggregations?: AggregationResult;
  exportResult?: ExportResult;
  exportProgress?: {
    current: number;
    total: number;
    phase: 'fetching' | 'formatting' | 'complete';
  };
  // Integration
  uuid?: string; // For openObjectDetail deep-link, referencesLoaded and vectorsLoaded
  vectors?: Vectors;
  references?: ObjectReferences;
  // Phase 6: Import and row actions
  importResult?: ImportResult;
  readOnly?: boolean; // Connection read-only state (schemaLoaded/init)
}

export interface WebviewMessage {
  command: WebviewMessageCommand;
  collectionName?: string;
  uuid?: string;
  limit?: number;
  offset?: number;
  properties?: string[];
  sortBy?: SortState;
  where?: FilterCondition[]; // Phase 2: Filter conditions
  matchMode?: FilterMatchMode; // Phase 2: AND/OR logic
  vectors?: string[]; // Names of the vectors to return with the table
  vectorSearch?: VectorSearchParams; // Phase 3: Vector search parameters
  requestId?: string; // For tracking and cancelling requests
  // Multi-tenancy
  tenant?: string;
  // Query profiling
  queryProfile?: boolean;
  queryProfileEnabled?: boolean;
  // Phase 5: Aggregations and Export
  aggregationParams?: AggregationParams;
  exportParams?: ExportParams;
  // Phase 6: Import and row actions
  importParams?: ImportParams;
  updateObjectParams?: UpdateObjectParams;
  deleteObjectParams?: DeleteObjectParams;
  // Integration: openRagChat carries active filters to pass to RAG Chat
  activeFilters?: FilterCondition[];
  filterMatchMode?: FilterMatchMode;
  // Integration: openInDataExplorer may carry a target UUID for deep-link scroll
  targetUuid?: string;
}

// Property data types enumeration
export enum PropertyDataType {
  TEXT = 'text',
  STRING = 'string',
  INT = 'int',
  NUMBER = 'number',
  BOOLEAN = 'boolean',
  DATE = 'date',
  UUID = 'uuid',
  GEO_COORDINATES = 'geoCoordinates',
  PHONE_NUMBER = 'phoneNumber',
  BLOB = 'blob',
  OBJECT = 'object',
  OBJECT_ARRAY = 'object[]',
  TEXT_ARRAY = 'text[]',
  INT_ARRAY = 'int[]',
  NUMBER_ARRAY = 'number[]',
  BOOLEAN_ARRAY = 'boolean[]',
  DATE_ARRAY = 'date[]',
  UUID_ARRAY = 'uuid[]',
}

// Cell render value type
export interface CellRenderValue {
  displayValue: string;
  fullValue: unknown;
  dataType: string;
  isExpandable: boolean;
  itemCount?: number;
}

// VS Code API type
export interface VSCodeAPI {
  postMessage: (message: WebviewMessage) => void;
  getState: () => unknown;
  setState: (state: unknown) => void;
}

// Note: Window.acquireVsCodeApi is declared elsewhere in the project

// =====================================================
// Phase 5: Aggregation Types
// =====================================================

/**
 * Represents a failure during property aggregation
 */
export interface AggregationFailure {
  property: string;
  error: string;
  type?: string; // The property type that failed
}

/**
 * Result of aggregation queries for collection insights
 */
export interface AggregationResult {
  totalCount: number;

  // Categorical properties (text with low cardinality)
  topValues?: PropertyTopValues[];

  // Numeric properties
  numericStats?: PropertyNumericStats[];

  // Date properties
  dateRange?: PropertyDateRange[];

  // Boolean properties
  booleanCounts?: PropertyBooleanCounts[];

  // Properties that failed to aggregate
  aggregationFailures?: AggregationFailure[];
}

/**
 * Top values breakdown for categorical/text properties
 */
export interface PropertyTopValues {
  property: string;
  values: Array<{
    value: string;
    count: number;
    percentage: number;
  }>;
}

/**
 * Numeric statistics for number/int properties
 */
export interface PropertyNumericStats {
  property: string;
  count: number;
  min: number;
  max: number;
  mean: number;
  median?: number;
  sum?: number;
}

/**
 * Date range for date properties
 */
export interface PropertyDateRange {
  property: string;
  earliest: string;
  latest: string;
}

/**
 * Boolean counts for boolean properties
 */
export interface PropertyBooleanCounts {
  property: string;
  trueCount: number;
  falseCount: number;
  truePercentage: number;
  falsePercentage: number;
}

// =====================================================
// Phase 5: Export Types
// =====================================================

/**
 * Export format options
 */
export type ExportFormat = 'json' | 'csv';

/**
 * Export scope options
 */
export type ExportScope = 'currentPage' | 'filtered' | 'all';

/**
 * Options for exporting data
 * Note: scope and format are specified at the ExportParams level, not here
 */
export interface ExportOptions {
  includeMetadata: boolean; // UUID, creationTime, updateTime
  includeVectors: boolean;
  flattenNested: boolean; // Convert nested objects to dot notation
  includeProperties: boolean;
}

/**
 * Result of an export operation
 */
export interface ExportResult {
  filename: string; // e.g., "Articles_2025-01-22_filtered.json"
  data: string; // File content
  objectCount: number;
  format: ExportFormat;
  isTruncated?: boolean; // Whether export was limited to max objects
  totalCount?: number; // Total count if export was truncated
  truncationLimit?: number; // The limit that was applied
}

/**
 * Parameters for export API call
 */
export interface ExportParams {
  collectionName: string;
  scope: ExportScope;
  format: ExportFormat;
  options: ExportOptions;
  currentObjects?: WeaviateObject[]; // For currentPage scope
  where?: FilterCondition[]; // For filtered scope
  matchMode?: FilterMatchMode;
  tenant?: string; // For multi-tenant collections
}

/**
 * Import source options (Phase 6)
 * file: content read from a local file in the webview
 * url: remote URL fetched by the extension host
 * paste: raw text pasted into the dialog
 */
export type ImportSource = 'file' | 'url' | 'paste';

/**
 * Import payload format
 */
export type ImportFormat = 'json' | 'csv';

/**
 * A single parsed object ready for insert
 */
export interface ImportObject {
  id?: string;
  properties: Record<string, unknown>;
  vector?: number[];
  /** Named vectors, e.g. `{ default: [...] }` */
  vectors?: Record<string, number[]>;
}

/**
 * Parameters for import API call.
 * The webview sends raw text (or a URL); parsing happens in the extension host.
 */
export interface ImportParams {
  collectionName: string;
  source: ImportSource;
  format: ImportFormat;
  /** Raw payload text for file/paste sources; the URL for url source */
  payload: string;
  tenant?: string; // For multi-tenant collections
}

/**
 * Result of an import operation
 */
export interface ImportResult {
  collectionName: string;
  importedCount: number;
  failedCount: number;
  /** Capped list of human-readable failure reasons */
  errors: string[];
}

/**
 * Parameters for updating a single object (Phase 6)
 */
export interface UpdateObjectParams {
  collectionName: string;
  uuid: string;
  properties: Record<string, unknown>;
  tenant?: string;
}

/**
 * Parameters for deleting a single object (Phase 6)
 */
export interface DeleteObjectParams {
  collectionName: string;
  uuid: string;
  tenant?: string;
}

/**
 * Parameters for aggregation API call
 */
export interface AggregationParams {
  collectionName: string;
  where?: FilterCondition[];
  matchMode?: FilterMatchMode;
  properties?: string[]; // Limit to specific properties
  tenant?: string; // For multi-tenant collections
}
