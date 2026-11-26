import { describe, expect, test } from 'vitest';
import { stableUuid } from './stableId';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe('stableUuid', () => {
  test('returns a valid UUID', async () => {
    expect(await stableUuid('user-1:sample')).toMatch(UUID);
  });

  test('is the same for the same seed, so repeated imports overwrite instead of duplicating', async () => {
    expect(await stableUuid('user-1:sample')).toBe(await stableUuid('user-1:sample'));
  });

  test('differs for different users or resumes', async () => {
    const a = await stableUuid('user-1:sample');
    expect(await stableUuid('user-2:sample')).not.toBe(a);
    expect(await stableUuid('user-1:other')).not.toBe(a);
  });
});
