// @vitest-environment node
import { vi } from 'vitest';

import { getRelatedArticles } from '@/entities/article/api/detail/get-related-articles';
import { articles, articleTags, articleTranslations, tags } from '@/shared/lib/db/schema';
import { createTestDatabase } from '@/shared/lib/test/test-database';

vi.mock('next/cache', () => ({
  unstable_cacheLife: vi.fn(),
  unstable_cacheTag: vi.fn(),
}));

let testDatabase = createTestDatabase();

vi.mock('@/shared/lib/db/client', () => ({
  getDb: () => testDatabase.database,
}));

const FUTURE = '2999-01-01T00:00:00.000Z';

type ArticleLocale = 'en' | 'fr' | 'ja' | 'ko';

const day = (date: number) => `2026-03-${String(date).padStart(2, '0')}T00:00:00.000Z`;

/**
 * 글 한 건과 번역, 태그 연결을 넣습니다. 번역 제목은 `{id} {locale}`입니다.
 */
const insertArticle = async ({
  id,
  locales = ['ko'],
  publishAt,
  tagIds = [],
  visibility = 'public',
}: {
  id: string;
  locales?: ArticleLocale[];
  publishAt: string;
  tagIds?: string[];
  visibility?: 'private' | 'public';
}) => {
  const db = testDatabase.database;

  await db
    .insert(articles)
    .values({ createdAt: publishAt, id, publishAt, slug: `${id}-slug`, visibility });
  await db.insert(articleTranslations).values(
    locales.map(locale => ({
      articleId: id,
      description: `${id} ${locale} 요약`,
      locale,
      title: `${id} ${locale}`,
    })),
  );
  if (tagIds.length > 0) {
    await db.insert(articleTags).values(tagIds.map(tagId => ({ articleId: id, tagId })));
  }
};

describe('getRelatedArticles', () => {
  beforeEach(async () => {
    testDatabase = createTestDatabase();
    await testDatabase.database.insert(tags).values([
      { id: 'tag-a', slug: 'a' },
      { id: 'tag-b', slug: 'b' },
      { id: 'tag-c', slug: 'c' },
    ]);
  });

  afterEach(() => {
    testDatabase.sqlite.close();
  });

  it('공통 태그가 많은 글부터, 요청 언어가 없으면 대체 언어 번역으로 돌려준다', async () => {
    await insertArticle({ id: 'source', publishAt: day(1), tagIds: ['tag-a', 'tag-b'] });
    await insertArticle({
      id: 'one-shared',
      locales: ['en'],
      publishAt: day(5),
      tagIds: ['tag-a'],
    });
    await insertArticle({
      id: 'two-shared',
      locales: ['ko', 'en'],
      publishAt: day(2),
      tagIds: ['tag-a', 'tag-b'],
    });
    await insertArticle({ id: 'unrelated', publishAt: day(6), tagIds: ['tag-c'] });

    await expect(getRelatedArticles({ articleId: 'source', locale: 'fr' })).resolves.toEqual([
      {
        description: 'two-shared ko 요약',
        id: 'two-shared',
        publish_at: day(2),
        slug: 'two-shared-slug',
        thumbnail_url: null,
        title: 'two-shared ko',
      },
      {
        description: 'one-shared en 요약',
        id: 'one-shared',
        publish_at: day(5),
        slug: 'one-shared-slug',
        thumbnail_url: null,
        title: 'one-shared en',
      },
    ]);
  });

  it('limit만큼만 돌려주고, 없으면 3개, 6개를 넘게 요청해도 6개까지만 돌려준다', async () => {
    await insertArticle({ id: 'source', publishAt: day(1), tagIds: ['tag-a'] });
    for (let index = 1; index <= 8; index += 1) {
      await insertArticle({ id: `related-${index}`, publishAt: day(index + 1), tagIds: ['tag-a'] });
    }

    await expect(
      getRelatedArticles({ articleId: 'source', limit: 2, locale: 'ko' }),
    ).resolves.toHaveLength(2);
    await expect(getRelatedArticles({ articleId: 'source', locale: 'ko' })).resolves.toHaveLength(
      3,
    );
    await expect(
      getRelatedArticles({ articleId: 'source', limit: 20, locale: 'ko' }),
    ).resolves.toHaveLength(6);
  });

  it('공통 태그가 있는 비공개 글과 예약 글은 관련 글에서 뺀다', async () => {
    await insertArticle({ id: 'source', publishAt: day(1), tagIds: ['tag-a', 'tag-b'] });
    await insertArticle({
      id: 'private',
      publishAt: day(2),
      tagIds: ['tag-a', 'tag-b'],
      visibility: 'private',
    });
    await insertArticle({ id: 'scheduled', publishAt: FUTURE, tagIds: ['tag-a', 'tag-b'] });
    await insertArticle({ id: 'public', publishAt: day(3), tagIds: ['tag-a'] });

    const result = await getRelatedArticles({ articleId: 'source', locale: 'ko' });

    expect(result.map(item => item.id)).toEqual(['public']);
  });

  it('공통 태그 글이 없으면 자기 자신을 뺀 최근 공개 글을 최신순으로 돌려준다', async () => {
    await insertArticle({ id: 'source', publishAt: day(9), tagIds: ['tag-a'] });
    await insertArticle({ id: 'recent-old', publishAt: day(1), tagIds: ['tag-c'] });
    await insertArticle({ id: 'recent-new', publishAt: day(3) });
    await insertArticle({ id: 'recent-private', publishAt: day(4), visibility: 'private' });
    await insertArticle({ id: 'recent-scheduled', publishAt: FUTURE });

    const result = await getRelatedArticles({ articleId: 'source', locale: 'ko' });

    expect(result.map(item => item.id)).toEqual(['recent-new', 'recent-old']);
  });

  it('공통 태그 글이 모두 비공개면 최근 공개 글로 대신 채운다', async () => {
    await insertArticle({ id: 'source', publishAt: day(1), tagIds: ['tag-a'] });
    await insertArticle({
      id: 'private',
      publishAt: day(2),
      tagIds: ['tag-a'],
      visibility: 'private',
    });
    await insertArticle({ id: 'recent', publishAt: day(3) });

    const result = await getRelatedArticles({ articleId: 'source', locale: 'ko' });

    expect(result.map(item => item.id)).toEqual(['recent']);
  });

  it('최근 글은 요청 언어 번역이 하나도 없으면 다음 대체 언어 번역으로 돌려준다', async () => {
    await insertArticle({ id: 'source', publishAt: day(1) });
    await insertArticle({ id: 'recent', locales: ['ja', 'en'], publishAt: day(2) });

    const result = await getRelatedArticles({ articleId: 'source', locale: 'fr' });

    expect(result.map(item => item.title)).toEqual(['recent en']);
  });

  it('보여줄 다른 공개 글이 없으면 빈 목록을 돌려준다', async () => {
    await insertArticle({ id: 'source', publishAt: day(1), tagIds: ['tag-a'] });

    await expect(getRelatedArticles({ articleId: 'source', locale: 'ko' })).resolves.toEqual([]);
  });
});
