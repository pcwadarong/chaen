// @vitest-environment node

import { vi } from 'vitest';

import {
  bumpPublicCacheVersion,
  readPublicCacheVersion,
} from '@/shared/lib/cache/public-cache-version';
import { createTestDatabase } from '@/shared/lib/test/test-database';

let testDatabase = createTestDatabase();

vi.mock('@/shared/lib/db/client', () => ({
  getDb: () => testDatabase.database,
}));

describe('public cache version', () => {
  beforeEach(() => {
    testDatabase = createTestDatabase();
  });

  it('starts at 0 and goes up by one on each bump, even when bumps overlap', async () => {
    expect(await readPublicCacheVersion()).toBe(0);

    await bumpPublicCacheVersion();
    await Promise.all([bumpPublicCacheVersion(), bumpPublicCacheVersion()]);

    expect(await readPublicCacheVersion()).toBe(3);
  });

  it('throws when the row is missing so the worker skips the cache', async () => {
    testDatabase.sqlite.exec('DELETE FROM public_cache_version');

    await expect(readPublicCacheVersion()).rejects.toThrow();
  });
});
