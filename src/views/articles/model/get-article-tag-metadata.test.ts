import { vi } from 'vitest';

import { getTagIdBySlug } from '@/entities/tag';
import { getArticleTagMetadata } from '@/views/articles/model/get-article-tag-metadata';
import type * as TagPageDataModule from '@/views/articles/model/get-article-tag-page-data';
import { getArticleTagPageData } from '@/views/articles/model/get-article-tag-page-data';

const { notFoundMock } = vi.hoisted(() => ({
  notFoundMock: vi.fn(() => {
    throw new Error('NOT_FOUND');
  }),
}));

vi.mock('@/shared/lib/navigation/route-response', () => ({
  notFound: notFoundMock,
}));

vi.mock('@/i18n/get-translations', () => ({
  getTranslations: vi.fn(async () => (key: string, values?: Record<string, string | number>) => {
    if (key === 'paginationTitle') {
      return `${values?.title} | ${values?.page}`;
    }

    if (key === 'tagPageDescription') {
      return `Articles tagged with ${values?.tag}`;
    }

    return key;
  }),
}));

vi.mock('@/entities/tag', () => ({
  getTagIdBySlug: vi.fn(async () => ({
    data: 'tag-retrospect',
    schemaMissing: false,
  })),
  getTagLabelMapBySlugs: vi.fn(async () => ({
    data: new Map([['retrospect', 'Retrospect']]),
    schemaMissing: false,
  })),
}));

vi.mock('@/views/articles/model/get-article-tag-page-data', async () => ({
  ...(await vi.importActual<typeof TagPageDataModule>(
    '@/views/articles/model/get-article-tag-page-data',
  )),
  getArticleTagPageData: vi.fn(async () => ({
    activeTag: 'retrospect',
    feedLocale: 'en',
    initialCursor: null,
    initialItems: [],
    locale: 'en',
    pagination: {
      currentPage: 1,
      nextHref: '/en/articles/tag/retrospect?page=2',
      previousHref: null,
    },
    searchQuery: '',
  })),
}));

describe('getArticleTagMetadata', () => {
  const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;

  beforeEach(() => {
    process.env.NEXT_PUBLIC_SITE_URL = 'https://chaen.dev';
  });

  afterEach(() => {
    process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
    vi.clearAllMocks();
  });

  it('태그 메타데이터에 canonical과 pagination을 포함한다', async () => {
    vi.mocked(getArticleTagPageData).mockResolvedValueOnce({
      activeTag: 'retrospect',
      feedLocale: 'en',
      initialCursor: 'cursor-2',
      initialItems: [],
      locale: 'en',
      pagination: {
        currentPage: 2,
        nextHref: '/en/articles/tag/retrospect?page=3',
        previousHref: '/en/articles/tag/retrospect',
      },
      searchQuery: 'three',
    });

    await expect(
      getArticleTagMetadata({
        locale: 'en',
        tag: 'retrospect',
        search: {
          cursor: 'cursor-1',
          cursorHistory: 'cursor-root',
          page: '2',
          q: 'three',
        },
      }),
    ).resolves.toMatchObject({
      alternates: {
        canonical: 'https://chaen.dev/en/articles/tag/retrospect',
      },
      description: 'Articles tagged with Retrospect',
      openGraph: {
        images: ['https://chaen.dev/thumbnail.png'],
        url: 'https://chaen.dev/en/articles/tag/retrospect',
      },
      pagination: {
        next: 'https://chaen.dev/en/articles/tag/retrospect?page=3',
        previous: 'https://chaen.dev/en/articles/tag/retrospect',
      },
      robots: {
        follow: true,
        index: false,
      },
      title: '#Retrospect | 2',
      twitter: {
        images: ['https://chaen.dev/thumbnail.png'],
      },
    });
  });

  it('유효하지 않은 page searchParam이면 notFound를 호출한다', async () => {
    await expect(
      getArticleTagMetadata({
        locale: 'en',
        tag: 'retrospect',
        search: {
          page: '0',
        },
      }),
    ).rejects.toThrow('NOT_FOUND');

    expect(notFoundMock).toHaveBeenCalledTimes(1);
  });

  it('존재하지 않는 태그 slug면 notFound를 호출한다', async () => {
    vi.mocked(getTagIdBySlug).mockResolvedValueOnce({
      data: null,
      schemaMissing: false,
    });

    await expect(
      getArticleTagMetadata({
        locale: 'en',
        tag: 'missing-tag',
        search: {},
      }),
    ).rejects.toThrow('NOT_FOUND');

    expect(notFoundMock).toHaveBeenCalledTimes(1);
  });
});
