// @vitest-environment node

import { vi } from 'vitest';

import { getAdminPdfDownloadLogs } from '@/entities/pdf-file/api/get-admin-pdf-download-logs';
import { pdfDownloadLogs } from '@/shared/lib/db/schema';
import { createTestDatabase } from '@/shared/lib/test/test-database';

let testDatabase = createTestDatabase();

vi.mock('@/shared/lib/db/client', () => ({
  getDb: () => testDatabase.database,
}));

const log = (id: string, createdAt: string) => ({
  assetKey: 'resume-ko' as const,
  countryCode: 'KR',
  createdAt,
  deviceType: 'desktop' as const,
  fileLocale: 'ko' as const,
  id,
  ip: null,
  kind: 'resume' as const,
  referer: 'https://chaen.dev',
  refererPath: '/ko/resume',
  source: 'resume-page' as const,
  utmSource: 'linkedin',
});

describe('getAdminPdfDownloadLogs', () => {
  beforeEach(() => {
    testDatabase = createTestDatabase();
  });

  it('returns the latest logs first, limited, in the snake_case shape the dashboard reads', async () => {
    await testDatabase.database
      .insert(pdfDownloadLogs)
      .values([
        log('old', '2026-03-29T10:00:00.000Z'),
        log('new', '2026-03-30T10:00:00.000Z'),
        log('mid', '2026-03-29T12:00:00.000Z'),
      ]);

    const result = await getAdminPdfDownloadLogs({ limit: 2 });

    expect(result.map(item => item.id)).toEqual(['new', 'mid']);
    expect(result[0]).toEqual({
      asset_key: 'resume-ko',
      country_code: 'KR',
      created_at: '2026-03-30T10:00:00.000Z',
      device_type: 'desktop',
      file_locale: 'ko',
      id: 'new',
      ip: null,
      kind: 'resume',
      referer: 'https://chaen.dev',
      referer_path: '/ko/resume',
      source: 'resume-page',
      utm_source: 'linkedin',
    });
  });

  it('clamps the limit to 1..100', async () => {
    await testDatabase.database
      .insert(pdfDownloadLogs)
      .values([log('a', '2026-03-29T10:00:00.000Z'), log('b', '2026-03-30T10:00:00.000Z')]);

    expect(await getAdminPdfDownloadLogs({ limit: 0 })).toHaveLength(1);
  });

  it('throws when the read fails', async () => {
    testDatabase.sqlite.exec('DROP TABLE pdf_download_logs');

    await expect(getAdminPdfDownloadLogs({})).rejects.toThrow('[admin-pdf-logs] 로그 조회 실패');
  });
});
