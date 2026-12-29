// @vitest-environment node
import { vi } from 'vitest';

import { getPublicArticleTagSlugs } from '@/entities/tag';
import type * as QueryTagsModule from '@/entities/tag/api/query-tags';
import {
  articles,
  articleTags,
  articleTranslations,
  projects,
  projectTranslations,
  tags,
} from '@/shared/lib/db/schema';
import { createTestDatabase } from '@/shared/lib/test/test-database';

import { getSitemapEntries } from './sitemap-entries.server';

vi.mock('next/cache', () => ({
  unstable_cacheLife: vi.fn(),
  unstable_cacheTag: vi.fn(),
}));

let testDatabase = createTestDatabase();

vi.mock('@/shared/lib/db/client', () => ({
  getDb: () => testDatabase.database,
}));

// 태그 조회 실패 경로만 흉내 낼 수 있게 실제 조회 함수를 감싸 둡니다. 평소엔 DB를 그대로 읽습니다.
vi.mock('@/entities/tag', async () => {
  const actual = await vi.importActual<typeof QueryTagsModule>('@/entities/tag/api/query-tags');

  return { getPublicArticleTagSlugs: vi.fn(actual.getPublicArticleTagSlugs) };
});

const PAST = '2026-03-01T00:00:00.000Z';
const FUTURE = '2999-01-01T00:00:00.000Z';

const seed = async () => {
  const db = testDatabase.database;

  await db.insert(articles).values([
    {
      createdAt: PAST,
      id: 'a-public',
      publishAt: '2026-03-10T00:00:00.000Z',
      slug: 'article-public',
      updatedAt: '2026-03-12T00:00:00.000Z',
      visibility: 'public',
    },
    {
      createdAt: PAST,
      id: 'a-no-update',
      publishAt: '2026-03-11T00:00:00.000Z',
      slug: 'article-no-update',
      updatedAt: null,
      visibility: 'public',
    },
    {
      createdAt: PAST,
      id: 'a-private',
      publishAt: PAST,
      slug: 'article-private',
      visibility: 'private',
    },
    {
      createdAt: PAST,
      id: 'a-scheduled',
      publishAt: FUTURE,
      slug: 'article-scheduled',
      visibility: 'public',
    },
    {
      createdAt: PAST,
      id: 'a-unpublished',
      publishAt: null,
      slug: 'article-unpublished',
      visibility: 'public',
    },
  ]);
  await db.insert(articleTranslations).values([
    { articleId: 'a-public', locale: 'ko', title: '공개 글' },
    { articleId: 'a-public', locale: 'en', title: 'Public article' },
    { articleId: 'a-no-update', locale: 'ko', title: '수정 없는 글' },
    { articleId: 'a-private', locale: 'ko', title: '비공개 글' },
    { articleId: 'a-scheduled', locale: 'ko', title: '예약 글' },
    { articleId: 'a-unpublished', locale: 'ko', title: '발행 전 글' },
  ]);

  await db.insert(projects).values([
    {
      createdAt: PAST,
      id: 'p-public',
      publishAt: '2026-03-09T00:00:00.000Z',
      slug: 'project-public',
      updatedAt: null,
      visibility: 'public',
    },
    {
      createdAt: PAST,
      id: 'p-private',
      publishAt: PAST,
      slug: 'project-private',
      visibility: 'private',
    },
    {
      createdAt: PAST,
      id: 'p-scheduled',
      publishAt: FUTURE,
      slug: 'project-scheduled',
      visibility: 'public',
    },
  ]);
  await db.insert(projectTranslations).values([
    { locale: 'en', projectId: 'p-public', title: 'Public project' },
    { locale: 'ko', projectId: 'p-private', title: '비공개 프로젝트' },
    { locale: 'ko', projectId: 'p-scheduled', title: '예약 프로젝트' },
  ]);

  await db.insert(tags).values([
    { id: 'tag-react', slug: 'react' },
    { id: 'tag-draft', slug: 'draft-only' },
  ]);
  await db.insert(articleTags).values([
    { articleId: 'a-public', tagId: 'tag-react' },
    { articleId: 'a-private', tagId: 'tag-draft' },
  ]);
};

const urlsOf = (entries: Awaited<ReturnType<typeof getSitemapEntries>>) =>
  entries.map(entry => entry.url);

describe('sitemap', () => {
  const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;

  beforeEach(async () => {
    process.env.NEXT_PUBLIC_SITE_URL = 'https://chaen.dev';
    testDatabase = createTestDatabase();
    await seed();
  });

  afterEach(() => {
    testDatabase.sqlite.close();
    process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
  });

  it('홈, 이력서, 프로젝트 목록, 상세 페이지, 공개 태그 페이지를 포함한다', async () => {
    const entries = await getSitemapEntries();

    expect(entries).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ priority: 1, url: 'https://chaen.dev/ko' }),
        expect.objectContaining({ priority: 0.8, url: 'https://chaen.dev/ko/resume' }),
        expect.objectContaining({ priority: 0.8, url: 'https://chaen.dev/ko/project' }),
        expect.objectContaining({
          priority: 0.8,
          url: 'https://chaen.dev/ko/articles/article-public',
        }),
        expect.objectContaining({
          priority: 0.8,
          url: 'https://chaen.dev/en/articles/article-public',
        }),
        expect.objectContaining({
          priority: 0.8,
          url: 'https://chaen.dev/en/project/project-public',
        }),
        expect.objectContaining({ priority: 0.7, url: 'https://chaen.dev/ko/articles/tag/react' }),
      ]),
    );
  });

  it('상세 URL은 번역이 있는 언어에만 만든다', async () => {
    const urls = urlsOf(await getSitemapEntries());

    expect(urls).not.toContain('https://chaen.dev/en/articles/article-no-update');
    expect(urls).not.toContain('https://chaen.dev/ko/project/project-public');
  });

  it('비공개, 예약, 발행 시각이 없는 글과 프로젝트는 넣지 않는다', async () => {
    const urls = urlsOf(await getSitemapEntries());

    const hiddenSlugs = [
      'article-private',
      'article-scheduled',
      'article-unpublished',
      'project-private',
      'project-scheduled',
    ];

    expect(urls.filter(url => hiddenSlugs.some(slug => url.endsWith(`/${slug}`)))).toEqual([]);
    expect(urls.some(url => url.includes('/articles/tag/draft-only'))).toBe(false);
  });

  it('게스트북 페이지는 넣지 않는다', async () => {
    const urls = urlsOf(await getSitemapEntries());

    expect(urls.some(url => url.endsWith('/guest'))).toBe(false);
  });

  it('상세 lastModified는 updated_at을 쓰고, 없으면 publish_at을 쓴다', async () => {
    const entries = await getSitemapEntries();
    const findEntry = (url: string) => entries.find(entry => entry.url === url);

    expect(findEntry('https://chaen.dev/ko/articles/article-public')?.lastModified).toEqual(
      new Date('2026-03-12T00:00:00.000Z'),
    );
    expect(findEntry('https://chaen.dev/ko/articles/article-no-update')?.lastModified).toEqual(
      new Date('2026-03-11T00:00:00.000Z'),
    );
    expect(findEntry('https://chaen.dev/en/project/project-public')?.lastModified).toEqual(
      new Date('2026-03-09T00:00:00.000Z'),
    );
  });

  it('태그 조회가 실패해도 나머지 엔트리는 계속 돌려준다', async () => {
    vi.mocked(getPublicArticleTagSlugs).mockRejectedValueOnce(new Error('tag query failed'));

    const urls = urlsOf(await getSitemapEntries());

    expect(urls).toContain('https://chaen.dev/ko');
    expect(urls).toContain('https://chaen.dev/ko/articles/article-public');
    expect(urls.some(url => url.includes('/articles/tag/'))).toBe(false);
  });
});
