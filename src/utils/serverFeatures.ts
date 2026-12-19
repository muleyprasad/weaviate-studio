/**
 * Request bodies for Weaviate features the installed client does not expose
 * as typed methods: incremental backups, API-key expiration, object TTL
 * updates, and vector-index choices on collection create.
 */

export interface ObjectTtlInput {
  enabled: boolean;
  /** creation and update require a positive TTL. A date property may use a negative offset. */
  basis: 'creation' | 'update' | 'property';
  defaultTTLSeconds: number;
  propertyName?: string;
  filterExpiredObjects?: boolean;
}

export function buildObjectTtlUpdate(input: ObjectTtlInput): {
  enabled: boolean;
  deleteOn?: string;
  defaultTTLSeconds?: number;
  filterExpiredObjects?: boolean;
} {
  if (!input.enabled) {
    return { enabled: false };
  }

  const seconds = input.defaultTTLSeconds;
  if (!Number.isFinite(seconds) || !Number.isInteger(seconds) || seconds === 0) {
    throw new Error('TTL must be a non-zero whole number of seconds');
  }
  if (input.basis !== 'property' && seconds < 0) {
    throw new Error('Creation and update TTLs must be a positive number of seconds');
  }

  const deleteOn =
    input.basis === 'creation'
      ? '_creationTimeUnix'
      : input.basis === 'update'
        ? '_lastUpdateTimeUnix'
        : input.propertyName?.trim();

  if (!deleteOn) {
    throw new Error('A date property name is required');
  }

  return {
    enabled: true,
    deleteOn,
    defaultTTLSeconds: seconds,
    ...(input.filterExpiredObjects !== undefined
      ? { filterExpiredObjects: input.filterExpiredObjects }
      : {}),
  };
}

export interface ObjectTtlFormState {
  enabled: boolean;
  basis: 'creation' | 'update' | 'property';
  defaultTTLSeconds: number;
  propertyName: string;
  filterExpiredObjects: boolean;
}

/**
 * The client remaps REST deleteOn when config is read:
 * `_creationTimeUnix` becomes `creationTime`, `_lastUpdateTimeUnix` becomes `updateTime`.
 * A date property keeps its name. The form has to accept both shapes.
 */
export function objectTtlFormFromConfig(ttl?: {
  enabled?: unknown;
  deleteOn?: unknown;
  defaultTTLSeconds?: unknown;
  filterExpiredObjects?: unknown;
}): ObjectTtlFormState {
  const deleteOn = typeof ttl?.deleteOn === 'string' ? ttl.deleteOn : '';
  let basis: ObjectTtlFormState['basis'] = 'creation';
  let propertyName = '';
  if (deleteOn === 'updateTime' || deleteOn === '_lastUpdateTimeUnix') {
    basis = 'update';
  } else if (deleteOn && deleteOn !== 'creationTime' && deleteOn !== '_creationTimeUnix') {
    basis = 'property';
    propertyName = deleteOn;
  }
  const seconds = ttl?.defaultTTLSeconds;
  return {
    enabled: ttl?.enabled === true,
    basis,
    defaultTTLSeconds: typeof seconds === 'number' && Number.isFinite(seconds) ? seconds : 86400,
    propertyName,
    filterExpiredObjects: ttl?.filterExpiredObjects === true,
  };
}

/** Body for PUT /v1/users/db/{id}/expiration. Empty input means "leave it unchanged". */
export function userExpirationBody(input: {
  expiresAt?: string;
  neverExpires?: boolean;
}): { expiresAt: string } | { neverExpires: true } | undefined {
  if (input.neverExpires) {
    return { neverExpires: true };
  }
  const raw = input.expiresAt?.trim();
  if (!raw) {
    return undefined;
  }
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) {
    throw new Error('Expiration time is not a valid date');
  }
  if (date.getTime() <= Date.now()) {
    throw new Error('Expiration time must be in the future');
  }
  return { expiresAt: date.toISOString() };
}

export interface BackupCreateInput {
  backupId: string;
  includeCollections?: string[];
  excludeCollections?: string[];
  cpuPercentage?: number;
  compressionLevel?: string;
  incrementalBaseBackupId?: string;
}

/** REST body for POST /v1/backups/{backend}. The base id uses the server's snake_case field. */
export function backupCreateBody(input: BackupCreateInput): Record<string, unknown> {
  const config: Record<string, unknown> = {};
  if (input.cpuPercentage !== undefined) {
    config.CPUPercentage = input.cpuPercentage;
  }
  if (input.compressionLevel) {
    config.CompressionLevel = input.compressionLevel;
  }

  const body: Record<string, unknown> = { id: input.backupId };
  if (Object.keys(config).length > 0) {
    body.config = config;
  }
  if (input.includeCollections && input.includeCollections.length > 0) {
    body.include = input.includeCollections;
  }
  if (input.excludeCollections && input.excludeCollections.length > 0) {
    body.exclude = input.excludeCollections;
  }
  const base = input.incrementalBaseBackupId?.trim();
  if (base) {
    if (base === input.backupId) {
      throw new Error('The base backup must be a different backup than the one being created');
    }
    body.incremental_base_backup_id = base;
  }
  return body;
}

export type VectorIndexTypeChoice = 'default' | 'hnsw' | 'hfresh' | 'flat';

export interface VectorIndexChoices {
  indexType: VectorIndexTypeChoice;
  /** HNSW only. PathSeer is Weaviate 1.40+. */
  filterStrategy?: '' | 'acorn' | 'sweeping' | 'pathseer';
  /** Rotational quantization width. 4-bit is GA in 1.40. */
  rqBits?: '' | '1' | '4' | '8';
  /** Bounded rescoring, Weaviate 1.41. */
  rescoreFactor?: string;
}

export function applyVectorIndexChoices<T extends Record<string, unknown>>(
  schema: T,
  choices: VectorIndexChoices
): T {
  const indexConfig: Record<string, unknown> = {};
  const type = choices.indexType;
  const strategy = choices.filterStrategy;
  if (strategy && type !== 'hfresh' && type !== 'flat') {
    indexConfig.filterStrategy = strategy;
  }
  if (choices.rqBits === '1' || choices.rqBits === '4' || choices.rqBits === '8') {
    // REST /v1/schema shape (what the client's own create path sends): a
    // top-level `rq` block, not the client-side `quantizer: { type }` form.
    indexConfig.rq = { enabled: true, bits: Number(choices.rqBits) };
  }
  const factorRaw = choices.rescoreFactor?.trim();
  if (factorRaw) {
    const factor = Number(factorRaw);
    if (!Number.isFinite(factor) || factor <= 0) {
      throw new Error('Rescore factor must be a positive number');
    }
    indexConfig.rescoreFactor = factor;
  }

  if (type === 'default' && Object.keys(indexConfig).length === 0) {
    return schema;
  }

  const next: Record<string, unknown> = { ...schema };
  const named = next.vectorConfig;
  if (named && typeof named === 'object') {
    const vectorConfig: Record<string, unknown> = { ...(named as Record<string, unknown>) };
    for (const name of Object.keys(vectorConfig)) {
      const entry = {
        ...((vectorConfig[name] as Record<string, unknown> | undefined) || {}),
      };
      if (type !== 'default') {
        entry.vectorIndexType = type;
      }
      if (Object.keys(indexConfig).length > 0) {
        entry.vectorIndexConfig = {
          ...((entry.vectorIndexConfig as Record<string, unknown> | undefined) || {}),
          ...indexConfig,
        };
      }
      vectorConfig[name] = entry;
    }
    next.vectorConfig = vectorConfig;
    return next as T;
  }

  if (type !== 'default') {
    next.vectorIndexType = type;
  }
  if (Object.keys(indexConfig).length > 0) {
    next.vectorIndexConfig = {
      ...((next.vectorIndexConfig as Record<string, unknown> | undefined) || {}),
      ...indexConfig,
    };
  }
  return next as T;
}

/** Short tree description for a named vector's index, quantizer, and filter strategy. */
export function describeVectorIndex(value: unknown): string | undefined {
  if (!value || typeof value !== 'object') {
    return undefined;
  }
  const record = value as Record<string, any>;
  // Accept both the client config shape (`indexType` / `indexConfig`, which is
  // what the tree passes) and the REST schema shape (`vectorIndexType` /
  // `vectorIndexConfig`).
  const index = record.indexConfig || record.vectorIndexConfig || record.vectorIndex;
  const type = record.indexType || record.vectorIndexType || index?.type;
  const quantizer = index?.quantizer || restQuantizer(index);
  const bits = quantizer?.bits;
  const quant = quantizer?.type
    ? bits !== undefined && bits !== null
      ? `${quantizer.type}-${bits}`
      : String(quantizer.type)
    : undefined;
  const strategy = index?.filterStrategy;
  const factor = index?.rescoreFactor;
  const parts = [
    type,
    quant,
    strategy,
    factor !== undefined && factor !== null ? `rescore ${factor}` : undefined,
  ].filter((part) => typeof part === 'string' && part.length > 0);
  return parts.length > 0 ? parts.join(' · ') : undefined;
}

/** Reads the enabled quantizer from a REST `vectorIndexConfig` (pq/bq/sq/rq blocks). */
function restQuantizer(index: any): { type: string; bits?: number } | undefined {
  if (!index || typeof index !== 'object') {
    return undefined;
  }
  for (const type of ['pq', 'bq', 'sq', 'rq']) {
    const block = index[type];
    if (block && typeof block === 'object' && block.enabled === true) {
      return { type, bits: typeof block.bits === 'number' ? block.bits : undefined };
    }
  }
  return undefined;
}
