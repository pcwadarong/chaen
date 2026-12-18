// @vitest-environment node

import { readPdfFileResponse } from '@/entities/pdf-file/api/read-pdf-file';
import { getPdfFileAssetStorageConfig } from '@/entities/pdf-file/model/config';
import { clearTestFilesBuckets, setTestFilesBuckets } from '@/shared/lib/test/test-files-bucket';

vi.mock('server-only', () => ({}));

describe('readPdfFileResponse', () => {
  afterEach(() => {
    clearTestFilesBuckets();
  });

  it('파일이 있으면, 정한 파일 이름으로 저장되는 PDF 응답을 돌려줘야 한다', async () => {
    const { downloadFileName, filePath } = getPdfFileAssetStorageConfig('resume-ko');
    setTestFilesBuckets({
      private: { [`resume/${filePath}`]: { body: 'pdf', contentType: 'application/pdf' } },
    });

    const response = await readPdfFileResponse({ assetKey: 'resume-ko' });

    expect(response?.headers.get('content-type')).toBe('application/pdf');
    expect(response?.headers.get('content-disposition')).toBe(
      `attachment; filename*=UTF-8''${encodeURIComponent(downloadFileName)}`,
    );
    expect(response?.headers.get('cache-control')).toBe('private, no-store');
    expect(await response?.text()).toBe('pdf');
  });

  it('파일이 없으면, null을 돌려줘야 한다', async () => {
    setTestFilesBuckets();

    await expect(readPdfFileResponse({ kind: 'portfolio' })).resolves.toBeNull();
  });
});
