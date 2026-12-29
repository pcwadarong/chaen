import { vi } from 'vitest';

import { getProjectDetailMetadata } from '@/views/project/model/get-project-detail-metadata';
import { getProjectDetailShellData } from '@/views/project/model/get-project-detail-page-data';

vi.mock('@/i18n/get-translations', () => ({
  getTranslations: vi.fn(async () => (key: string) => key),
}));

vi.mock('@/views/project/model/get-project-detail-page-data', () => ({
  getProjectDetailShellData: vi.fn(),
}));

describe('getProjectDetailMetadata', () => {
  const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;

  beforeEach(() => {
    process.env.NEXT_PUBLIC_SITE_URL = 'https://chaen.dev';
  });

  afterEach(() => {
    process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
  });

  it('썸네일 없는 프로젝트는 기본 OG 이미지를 쓴다', async () => {
    vi.mocked(getProjectDetailShellData).mockResolvedValueOnce({
      availableLocales: ['ko'],
      item: {
        id: 'supabase-editorial',
        slug: 'supabase-editorial-slug',
        title: 'Supabase Editorial',
        description: 'detail',
        content: '# heading',
        thumbnail_url: null,
        tags: ['supabase'],
        created_at: '2026-03-01T00:00:00.000Z',
        publish_at: '2026-03-01T00:00:00.000Z',
      },
      resolvedLocale: 'ko',
    });

    await expect(
      getProjectDetailMetadata({
        id: 'supabase-editorial',
        locale: 'ko',
      }),
    ).resolves.toMatchObject({
      openGraph: {
        images: ['https://chaen.dev/thumbnail.png'],
      },
      twitter: {
        images: ['https://chaen.dev/thumbnail.png'],
      },
    });
  });
});
