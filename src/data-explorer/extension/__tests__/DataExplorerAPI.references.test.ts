import { DataExplorerAPI } from '../DataExplorerAPI';

const UUID = '11111111-1111-4111-8111-111111111111';
const single = { name: 'watched', targetCollections: ['Video'] };
const multi = { name: 'related', targetCollections: ['Video', 'Book'] };
const rawObject = {
  uuid: UUID,
  properties: { name: 'ana' },
  references: { watched: { objects: [{ uuid: 'v1', properties: {} }] } },
};

function setup() {
  const query = {
    fetchObjects: jest.fn().mockResolvedValue({ objects: [rawObject] }),
    fetchObjectById: jest.fn().mockResolvedValue(rawObject),
    nearText: jest.fn().mockResolvedValue({ objects: [rawObject] }),
    hybrid: jest.fn().mockResolvedValue({ objects: [rawObject] }),
  };
  const collection = {
    query,
    aggregate: { overAll: jest.fn().mockResolvedValue({ totalCount: 1 }) },
    data: { update: jest.fn().mockResolvedValue(undefined) },
  };
  const client = { collections: { get: () => collection, use: () => collection } };
  return { api: new DataExplorerAPI(client as any), query, collection };
}

const expected = [{ linkOn: 'watched', returnProperties: [] }];
const params = { collectionName: 'Viewer', references: [single, multi] };

describe('DataExplorerAPI - cross-references', () => {
  beforeEach(() => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('requests single-target references only and keeps them out of properties', async () => {
    const { api, query } = setup();
    const { objects } = await api.fetchObjects(params);
    expect(query.fetchObjects.mock.calls[0][0].returnReferences).toEqual(expected);
    expect(objects[0].references).toEqual({ watched: [{ uuid: 'v1', collection: 'Video' }] });
    expect(objects[0].properties).toEqual({ name: 'ana' });
  });

  it('requests references on vector, hybrid and ID queries', async () => {
    const { api, query } = setup();
    await api.fetchObjects({ ...params, vectorSearch: { type: 'nearText', text: 'x' } as any });
    await api.fetchObjects({ ...params, vectorSearch: { type: 'hybrid', text: 'x' } as any });
    await api.fetchObjects({
      ...params,
      where: [{ id: 'f', path: 'id', operator: 'Equal', value: UUID, valueType: 'text' }] as any,
    });
    expect(query.nearText.mock.calls[0][1].returnReferences).toEqual(expected);
    expect(query.hybrid.mock.calls[0][1].returnReferences).toEqual(expected);
    expect(query.fetchObjectById.mock.calls[0][1].returnReferences).toEqual(expected);
  });

  it('does not request references unless asked to', async () => {
    const { api, query } = setup();
    await api.fetchObjects({ collectionName: 'Viewer' });
    expect(query.fetchObjects.mock.calls[0][0]).not.toHaveProperty('returnReferences');
  });

  it('still loads objects when a target collection no longer exists', async () => {
    const { api, query } = setup();
    query.fetchObjects
      .mockRejectedValueOnce(new Error('could not find class Video in schema'))
      .mockResolvedValueOnce({ objects: [{ ...rawObject, references: undefined }] });
    const { objects } = await api.fetchObjects(params);
    expect(query.fetchObjects.mock.calls[1][0]).not.toHaveProperty('returnReferences');
    expect(objects[0].uuid).toBe(UUID);
    expect(objects[0].references).toBeUndefined();
  });

  it('merges targets, labels objects and tolerates one missing target', async () => {
    const { api, query } = setup();
    const byTarget: Record<string, unknown> = {
      Video: { objects: [{ uuid: 'v1', properties: { title: 'Bread' } }] },
      Book: { objects: [{ uuid: 'b1', properties: {} }] },
    };
    query.fetchObjectById.mockImplementation(async (_id: string, options: any) => {
      const { linkOn, targetCollection } = options.returnReferences[0];
      if (!byTarget[targetCollection]) {
        throw new Error('could not find class');
      }
      return { uuid: UUID, references: { [linkOn]: byTarget[targetCollection] } };
    });
    const references = await api.getObjectReferences('Viewer', UUID, [
      { name: 'related', targetCollections: ['Video', 'Gone', 'Book'] },
      { name: 'broken', targetCollections: ['Gone'] },
    ]);
    expect(references).toEqual({
      related: [
        { uuid: 'v1', collection: 'Video', label: 'Bread' },
        { uuid: 'b1', collection: 'Book', label: undefined },
      ],
    });
  });
});

describe('DataExplorerAPI - selected vectors', () => {
  it.each([
    [undefined, true],
    [[], false],
    [['title'], ['title']],
    [['default'], true], // unnamed vectors cannot be requested by name
  ])('maps vectors %j to includeVector %j', async (vectors, includeVector) => {
    const { api, query } = setup();
    await api.fetchObjects({ collectionName: 'Viewer', vectors });
    expect(query.fetchObjects.mock.calls[0][0].includeVector).toEqual(includeVector);
  });

  it('loads vectors when exporting a page that was fetched without them', async () => {
    const { api, query, collection } = setup();
    (collection as any).filter = { byId: () => ({ containsAny: (ids: string[]) => ids }) };
    query.fetchObjects.mockResolvedValue({ objects: [{ uuid: UUID, vectors: { title: [1, 2] } }] });
    const result = await api.exportObjects({
      collectionName: 'Viewer',
      format: 'json',
      scope: 'currentPage',
      currentObjects: [{ uuid: UUID, properties: {} }],
      options: {
        includeVectors: true,
        includeMetadata: false,
        includeProperties: true,
        flattenNested: false,
      },
    });
    expect(JSON.parse(result.data)[0].vectors).toEqual({ title: [1, 2] });
  });
});
