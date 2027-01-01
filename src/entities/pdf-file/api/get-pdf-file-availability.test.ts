// @vitest-environment node

import { vi } from 'vitest';

import { getPdfFileAvailability } from '@/entities/pdf-file/api/get-pdf-file-availability';
import { getPdfFileStorageConfig } from '@/entities/pdf-file/model/config';
import { clearTestFilesBuckets, setTestFilesBuckets } from '@/shared/lib/test/test-files-bucket';

vi.mock('server-only', () => ({}));
describe('getPdfFileAvailability', () => {
  afterEach(() => {
    clearTestFilesBuckets();
    vi.clearAllMocks();
  });

  it('이력서가 비공개 버킷에 있으면, true를 반환해야 한다', async () => {
    const { filePath } = getPdfFileStorageConfig('resume');
    setTestFilesBuckets({ private: { [`resume/${filePath}`]: 'pdf' } });

    await expect(getPdfFileAvailability({ kind: 'resume' })).resolves.toBe(true);
  });

  it('이력서가 공개 버킷에만 있으면, 없는 것으로 봐야 한다', async () => {
    const { filePath } = getPdfFileStorageConfig('resume');
    setTestFilesBuckets({ public: { [`resume/${filePath}`]: 'pdf' } });

    await expect(getPdfFileAvailability({ kind: 'resume' })).resolves.toBe(false);
  });

  it('포트폴리오가 아직 없으면, false를 반환해야 한다', async () => {
    setTestFilesBuckets();

    await expect(getPdfFileAvailability({ kind: 'portfolio' })).resolves.toBe(false);
  });

  it('포트폴리오도 비공개 버킷에 있어야, true를 반환해야 한다', async () => {
    const { filePath } = getPdfFileStorageConfig('portfolio');
    setTestFilesBuckets({ public: { [`project/${filePath}`]: 'pdf' } });
    await expect(getPdfFileAvailability({ kind: 'portfolio' })).resolves.toBe(false);

    setTestFilesBuckets({ private: { [`resume/${filePath}`]: 'pdf' } });
    await expect(getPdfFileAvailability({ kind: 'portfolio' })).resolves.toBe(true);
  });
});
