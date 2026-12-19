import {
  applyVectorIndexChoices,
  backupCreateBody,
  buildObjectTtlUpdate,
  describeVectorIndex,
  objectTtlFormFromConfig,
  userExpirationBody,
} from '../serverFeatures';

describe('buildObjectTtlUpdate', () => {
  it('disables TTL without a duration', () => {
    expect(
      buildObjectTtlUpdate({ enabled: false, basis: 'creation', defaultTTLSeconds: 0 })
    ).toEqual({ enabled: false });
  });

  it('expires objects a fixed time after creation', () => {
    expect(
      buildObjectTtlUpdate({ enabled: true, basis: 'creation', defaultTTLSeconds: 3600 })
    ).toEqual({
      enabled: true,
      deleteOn: '_creationTimeUnix',
      defaultTTLSeconds: 3600,
    });
  });

  it('expires objects from a date property, including a negative offset', () => {
    expect(
      buildObjectTtlUpdate({
        enabled: true,
        basis: 'property',
        propertyName: ' expiresAt ',
        defaultTTLSeconds: -300,
        filterExpiredObjects: true,
      })
    ).toEqual({
      enabled: true,
      deleteOn: 'expiresAt',
      defaultTTLSeconds: -300,
      filterExpiredObjects: true,
    });
  });

  it('rejects a non-positive creation TTL', () => {
    expect(() =>
      buildObjectTtlUpdate({ enabled: true, basis: 'update', defaultTTLSeconds: -1 })
    ).toThrow(/positive/);
  });

  it('requires a property name for a date-property TTL', () => {
    expect(() =>
      buildObjectTtlUpdate({ enabled: true, basis: 'property', defaultTTLSeconds: 60 })
    ).toThrow(/property name/);
  });
});

describe('objectTtlFormFromConfig', () => {
  it('reads the client names for creation and update time', () => {
    expect(
      objectTtlFormFromConfig({
        enabled: true,
        deleteOn: 'creationTime',
        defaultTTLSeconds: 3600,
        filterExpiredObjects: true,
      })
    ).toMatchObject({ basis: 'creation', propertyName: '', defaultTTLSeconds: 3600 });
    expect(
      objectTtlFormFromConfig({ enabled: true, deleteOn: 'updateTime', defaultTTLSeconds: 120 })
    ).toMatchObject({ basis: 'update', propertyName: '' });
  });

  it('also accepts the raw server deleteOn values', () => {
    expect(objectTtlFormFromConfig({ deleteOn: '_creationTimeUnix' }).basis).toBe('creation');
    expect(objectTtlFormFromConfig({ deleteOn: '_lastUpdateTimeUnix' }).basis).toBe('update');
  });

  it('keeps a date property name', () => {
    expect(
      objectTtlFormFromConfig({ enabled: true, deleteOn: 'expiresAt', defaultTTLSeconds: -60 })
    ).toEqual({
      enabled: true,
      basis: 'property',
      defaultTTLSeconds: -60,
      propertyName: 'expiresAt',
      filterExpiredObjects: false,
    });
  });
});

describe('userExpirationBody', () => {
  it('leaves expiration unchanged when the form is empty', () => {
    expect(userExpirationBody({})).toBeUndefined();
  });

  it('clears expiration when never-expires is set', () => {
    expect(userExpirationBody({ neverExpires: true, expiresAt: '2030-01-01T00:00' })).toEqual({
      neverExpires: true,
    });
  });

  it('sends a future time as UTC', () => {
    const body = userExpirationBody({ expiresAt: '2030-06-01T12:00' });
    expect(body).toEqual({ expiresAt: new Date('2030-06-01T12:00').toISOString() });
  });

  it('rejects a time that has already passed', () => {
    expect(() => userExpirationBody({ expiresAt: '2000-01-01T00:00:00Z' })).toThrow(/future/);
  });
});

describe('backupCreateBody', () => {
  it('names the base backup for an incremental create', () => {
    expect(
      backupCreateBody({
        backupId: 'incremental-1',
        includeCollections: ['Article'],
        cpuPercentage: 40,
        incrementalBaseBackupId: ' base ',
      })
    ).toEqual({
      id: 'incremental-1',
      include: ['Article'],
      config: { CPUPercentage: 40 },
      incremental_base_backup_id: 'base',
    });
  });

  it('omits the base id for a full backup', () => {
    expect(backupCreateBody({ backupId: 'full' })).toEqual({ id: 'full' });
  });

  it('rejects a base backup that is the new backup', () => {
    expect(() => backupCreateBody({ backupId: 'same', incrementalBaseBackupId: 'same' })).toThrow(
      /different backup/
    );
  });
});

describe('applyVectorIndexChoices', () => {
  it('leaves the schema alone when every choice is the server default', () => {
    const schema = { class: 'Article' };
    expect(applyVectorIndexChoices(schema, { indexType: 'default' })).toBe(schema);
  });

  it('sets HFresh, 4-bit RQ, and a rescore factor on a single vector', () => {
    expect(
      applyVectorIndexChoices(
        { class: 'Article' },
        { indexType: 'hfresh', rqBits: '4', rescoreFactor: '1.5', filterStrategy: 'pathseer' }
      )
    ).toEqual({
      class: 'Article',
      vectorIndexType: 'hfresh',
      vectorIndexConfig: {
        rq: { enabled: true, bits: 4 },
        rescoreFactor: 1.5,
      },
    });
  });

  it('applies PathSeer and RQ to every named vector', () => {
    expect(
      applyVectorIndexChoices(
        { class: 'Article', vectorConfig: { title: { vectorIndexType: 'hnsw' }, body: {} } },
        { indexType: 'hnsw', filterStrategy: 'pathseer', rqBits: '8' }
      )
    ).toEqual({
      class: 'Article',
      vectorConfig: {
        title: {
          vectorIndexType: 'hnsw',
          vectorIndexConfig: { filterStrategy: 'pathseer', rq: { enabled: true, bits: 8 } },
        },
        body: {
          vectorIndexType: 'hnsw',
          vectorIndexConfig: { filterStrategy: 'pathseer', rq: { enabled: true, bits: 8 } },
        },
      },
    });
  });

  it('rejects a rescore factor that is not a positive number', () => {
    expect(() =>
      applyVectorIndexChoices({ class: 'Article' }, { indexType: 'hnsw', rescoreFactor: '0' })
    ).toThrow(/Rescore factor/);
  });
});

describe('describeVectorIndex', () => {
  it('summarizes type, quantizer width, strategy, and rescore factor', () => {
    expect(
      describeVectorIndex({
        vectorIndexType: 'hnsw',
        vectorIndexConfig: {
          filterStrategy: 'pathseer',
          quantizer: { type: 'rq', bits: 4 },
          rescoreFactor: 2,
        },
      })
    ).toBe('hnsw · rq-4 · pathseer · rescore 2');
  });

  it('reads the client config shape the tree passes', () => {
    expect(
      describeVectorIndex({
        vectorizer: { name: 'none' },
        indexType: 'hnsw',
        indexConfig: { filterStrategy: 'acorn', quantizer: { type: 'rq', bits: 8 } },
      })
    ).toBe('hnsw · rq-8 · acorn');
  });

  it('reads an enabled REST quantizer block', () => {
    expect(
      describeVectorIndex({
        vectorIndexType: 'hnsw',
        vectorIndexConfig: { rq: { enabled: true, bits: 4 }, pq: { enabled: false } },
      })
    ).toBe('hnsw · rq-4');
  });

  it('returns nothing when the vector has no index details', () => {
    expect(describeVectorIndex({ vectorizer: { name: 'none' } })).toBeUndefined();
  });
});
