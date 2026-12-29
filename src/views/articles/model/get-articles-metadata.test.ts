import { vi } from 'vitest';

import { getArticlesMetadata } from '@/views/articles/model/get-articles-metadata';
import type * as ArticlesPageDataModule from '@/views/articles/model/get-articles-page-data';
import { getArticlesPageData } from '@/views/articles/model/get-articles-page-data';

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

    return key;
  }),
}));

vi.mock('@/views/articles/model/get-articles-page-data', async () => ({
  ...(await vi.importActual<typeof ArticlesPageDataModule>(
    '@/views/articles/model/get-articles-page-data',
  )),
  getArticlesPageData: vi.fn(async () => ({
    activeTag: '',
    feedLocale: 'ko',
    initialCursor: null,
    initialItems: [],
    locale: 'ko',
    pagination: {
      currentPage: 1,
      nextHref: '/ko/articles?page=2',
      previousHref: null,
    },
    searchQuery: '',
  })),
}));

describe('getArticlesMetadata', () => {
  const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;

  beforeEach(() => {
    process.env.NEXT_PUBLIC_SITE_URL = 'https://chaen.dev';
  });

  afterEach(() => {
    process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
    vi.clearAllMocks();
  });

  it('아티클 목록 메타데이터에 pagination prev/next를 포함한다', async () => {
    vi.mocked(getArticlesPageData).mockResolvedValueOnce({
      activeTag: '',
      feedLocale: 'ko',
      initialCursor: 'cursor-2',
      initialItems: [],
      locale: 'ko',
      pagination: {
        currentPage: 2,
        nextHref: '/ko/articles?page=3',
        previousHref: '/ko/articles',
      },
      searchQuery: '',
    });

    await expect(
      getArticlesMetadata({
        locale: 'ko',
        search: {
          cursor: 'cursor-1',
          cursorHistory: 'cursor-root',
          page: '2',
        },
      }),
    ).resolves.toMatchObject({
      alternates: {
        canonical: 'https://chaen.dev/ko/articles?page=2&cursor=cursor-1&cursorHistory=cursor-root',
      },
      robots: {
        follow: true,
        index: false,
      },
      pagination: {
        next: 'https://chaen.dev/ko/articles?page=3',
        previous: 'https://chaen.dev/ko/articles',
      },
      title: 'title | 2',
    });
  });

  it('유효하지 않은 page searchParam이면 notFound를 호출한다', async () => {
    await expect(
      getArticlesMetadata({
        locale: 'ko',
        search: {
          page: '0',
        },
      }),
    ).rejects.toThrow('NOT_FOUND');

    expect(notFoundMock).toHaveBeenCalledTimes(1);
  });

  it('cursor 없는 page-only deep-link는 notFound를 호출한다', async () => {
    await expect(
      getArticlesMetadata({
        locale: 'ko',
        search: {
          page: '2',
        },
      }),
    ).rejects.toThrow('NOT_FOUND');

    expect(notFoundMock).toHaveBeenCalledTimes(1);
    expect(getArticlesPageData).not.toHaveBeenCalled();
  });
});
