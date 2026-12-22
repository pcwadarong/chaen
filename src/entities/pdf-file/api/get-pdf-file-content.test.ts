// @vitest-environment node

import { unstable_cacheTag } from 'next/cache';
import { vi } from 'vitest';

import { getPdfFileContent } from '@/entities/pdf-file/api/get-pdf-file-content';
import { resumeContents } from '@/shared/lib/db/schema';
import { createTestDatabase } from '@/shared/lib/test/test-database';

let testDatabase = createTestDatabase();

vi.mock('@/shared/lib/db/client', () => ({
  getDb: () => testDatabase.database,
}));

vi.mock('next/cache', () => ({
  unstable_cacheLife: vi.fn(),
  unstable_cacheTag: vi.fn(),
}));

const row = (locale: string, title: string) => ({
  body: `${title} 본문`,
  description: '',
  locale,
  title,
  updatedAt: '2026-03-30T00:00:00.000Z',
});

describe('getPdfFileContent', () => {
  beforeEach(() => {
    testDatabase = createTestDatabase();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('returns the row for the requested locale and tags the cache by kind', async () => {
    await testDatabase.database
      .insert(resumeContents)
      .values([row('en', 'Resume'), row('ko', '이력서')]);

    const result = await getPdfFileContent({ locale: 'en-US' });

    expect(result).toEqual({
      body: 'Resume 본문',
      description: '',
      locale: 'en',
      title: 'Resume',
      updated_at: '2026-03-30T00:00:00.000Z',
    });
    expect(unstable_cacheTag).toHaveBeenCalledWith(
      'pdf-files',
      'pdf-file-content',
      'pdf-file-content:resume',
    );
  });

  it('falls back along the locale chain when the requested locale is missing', async () => {
    await testDatabase.database.insert(resumeContents).values(row('ko', '이력서'));

    expect((await getPdfFileContent({ locale: 'fr' }))?.title).toBe('이력서');
  });

  it('returns null when nothing is published or the read fails', async () => {
    expect(await getPdfFileContent({ locale: 'ko' })).toBeNull();

    testDatabase.sqlite.exec('DROP TABLE resume_contents');
    expect(await getPdfFileContent({ locale: 'ko' })).toBeNull();
  });
});
