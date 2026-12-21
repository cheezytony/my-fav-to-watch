import { ADD_ENTRIES_SCHEMA, ADD_STATUS_OPTIONS, DEFAULT_ADD_STATUS, STATUS_OPTIONS } from '../schemas';

describe('adding to the library', () => {
  it('starts at not watched yet, offered first, with every watched status still there to pick', () => {
    expect(DEFAULT_ADD_STATUS).toBe('unwatched');
    expect(ADD_STATUS_OPTIONS[0]).toEqual({ value: 'unwatched', label: 'Not yet' });
    expect(ADD_STATUS_OPTIONS.slice(1)).toEqual(STATUS_OPTIONS);
  });

  it('takes an add that leaves the status at its default', async () => {
    await expect(
      ADD_ENTRIES_SCHEMA.validate({ itemIds: ['tmm_954'], status: DEFAULT_ADD_STATUS, rating: 0, note: '', isPublic: true }),
    ).resolves.toEqual(expect.objectContaining({ status: 'unwatched' }));
  });
});
