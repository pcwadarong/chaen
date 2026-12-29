import { vi } from 'vitest';

import { getArticleDetailMetadata } from '@/views/articles/model/get-article-detail-metadata';
import { getArticleDetailShellData } from '@/views/articles/model/get-article-detail-page-data';

vi.mock('@/i18n/get-translations', () => ({
  getTranslations: vi.fn(async () => (key: string) => key),
}));

vi.mock('@/views/articles/model/get-article-detail-page-data', () => ({
  getArticleDetailShellData: vi.fn(),
}));

describe('getArticleDetailMetadata', () => {
  const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;

  beforeEach(() => {
    process.env.NEXT_PUBLIC_SITE_URL = 'https://chaen.dev';
  });

  afterEach(() => {
    process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
  });

  it('아티클 상세 메타데이터에 글 썸네일을 OG 이미지로 쓴다', async () => {
    vi.mocked(getArticleDetailShellData).mockResolvedValueOnce({
      availableLocales: ['ko'],
      item: {
        id: 'frontend-performance',
        slug: 'frontend-performance-slug',
        title: 'Frontend Performance',
        description: 'detail',
        content: '# heading',
        thumbnail_url: 'https://cdn.example.com/article-thumb.webp',
        tags: ['react'],
        created_at: '2026-03-01T00:00:00.000Z',
        updated_at: null,
      },
      resolvedLocale: 'ko',
    });

    await expect(
      getArticleDetailMetadata({
        id: 'frontend-performance',
        locale: 'ko',
      }),
    ).resolves.toMatchObject({
      openGraph: {
        images: ['https://cdn.example.com/article-thumb.webp'],
      },
      twitter: {
        images: ['https://cdn.example.com/article-thumb.webp'],
      },
    });
  });
});
