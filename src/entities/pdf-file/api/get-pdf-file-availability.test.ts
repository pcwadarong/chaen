// @vitest-environment node

import { unstable_cacheTag } from 'next/cache';
import { vi } from 'vitest';

import { getPdfFileAvailability } from '@/entities/pdf-file/api/get-pdf-file-availability';
import { getPdfFileStorageConfig } from '@/entities/pdf-file/model/config';
import { clearTestFilesBuckets, setTestFilesBuckets } from '@/shared/lib/test/test-files-bucket';

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({
  unstable_cacheLife: vi.fn(),
  unstable_cacheTag: vi.fn(),
}));

describe('getPdfFileAvailability', () => {
  afterEach(() => {
    clearTestFilesBuckets();
    vi.clearAllMocks();
  });

  it('이력서가 비공개 버킷에 있으면, true를 반환해야 한다', async () => {
    const { filePath } = getPdfFileStorageConfig('resume');
    setTestFilesBuckets({ private: { [`resume/${filePath}`]: 'pdf' } });

    await expect(getPdfFileAvailability({ kind: 'resume' })).resolves.toBe(true);
    expect(unstable_cacheTag).toHaveBeenCalledWith('pdf-files', 'pdf-file-availability:resume');
  });

  it('이력서가 공개 버킷에만 있으면, 없는 것으로 봐야 한다', async () => {
    const { filePath } = getPdfFileStorageConfig('resume');
    setTestFilesBuckets({ public: { [`resume/${filePath}`]: 'pdf' } });

    await expect(getPdfFileAvailability({ kind: 'resume' })).resolves.toBe(false);
  });

  it('포트폴리오가 공개 버킷에 없으면, false를 반환해야 한다', async () => {
    setTestFilesBuckets();

    await expect(getPdfFileAvailability({ kind: 'portfolio' })).resolves.toBe(false);
    expect(unstable_cacheTag).toHaveBeenCalledWith('pdf-files', 'pdf-file-availability:portfolio');
  });

  it('포트폴리오가 공개 버킷의 project 아래에 있으면, true를 반환해야 한다', async () => {
    const { filePath } = getPdfFileStorageConfig('portfolio');
    setTestFilesBuckets({ public: { [`project/${filePath}`]: 'pdf' } });

    await expect(getPdfFileAvailability({ kind: 'portfolio' })).resolves.toBe(true);
  });
});
