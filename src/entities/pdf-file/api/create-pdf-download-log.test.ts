// @vitest-environment node

import { vi } from 'vitest';

import { createPdfDownloadLog } from '@/entities/pdf-file/api/create-pdf-download-log';
import type { CreatePdfDownloadLogInput } from '@/entities/pdf-file/model/types';
import { pdfDownloadLogs } from '@/shared/lib/db/schema';
import { createTestDatabase } from '@/shared/lib/test/test-database';

let testDatabase = createTestDatabase();

vi.mock('@/shared/lib/db/client', () => ({
  getDb: () => testDatabase.database,
}));

const input: CreatePdfDownloadLogInput = {
  assetKey: 'portfolio-en',
  countryCode: 'US',
  deviceType: 'desktop',
  fileLocale: 'en',
  ip: '198.51.100.7',
  kind: 'portfolio',
  referer: 'https://chaen.dev',
  refererPath: '/ko/project',
  source: 'project-page',
  utmSource: 'github',
};

describe('createPdfDownloadLog', () => {
  beforeEach(() => {
    testDatabase.sqlite.close();
    testDatabase = createTestDatabase();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('로그를 새 id와 저장 시각으로 남기고 true를 반환한다', async () => {
    await expect(createPdfDownloadLog(input)).resolves.toBe(true);

    const rows = await testDatabase.database.select().from(pdfDownloadLogs);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      assetKey: 'portfolio-en',
      countryCode: 'US',
      ip: '198.51.100.7',
      refererPath: '/ko/project',
      utmSource: 'github',
    });
    expect(rows[0].id).toMatch(/^[0-9a-f-]{36}$/);
    expect(rows[0].createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  });

  it('저장에 실패해도 던지지 않고 false를 반환하며 에러를 기록한다', async () => {
    // 표의 허용 값에 없는 나라 코드라 CHECK 조건에 걸립니다.
    await expect(createPdfDownloadLog({ ...input, countryCode: 'USA' })).resolves.toBe(false);

    expect(console.error).toHaveBeenCalledWith(
      '[pdf-file:portfolio-en] download log 저장 실패',
      expect.objectContaining({ error: expect.any(String) }),
    );
    expect(await testDatabase.database.select().from(pdfDownloadLogs)).toHaveLength(0);
  });
});
