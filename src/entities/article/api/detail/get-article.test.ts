// @vitest-environment node
import { vi } from 'vitest';

import { getArticle, getResolvedArticle } from '@/entities/article/api/detail/get-article';
import { articles, articleTags, articleTranslations, tags } from '@/shared/lib/db/schema';
import { createTestDatabase } from '@/shared/lib/test/test-database';

vi.mock('next/cache', () => ({
  unstable_cache:
    (fn: (...args: unknown[]) => unknown) =>
    (...args: unknown[]) =>
      fn(...args),
  unstable_cacheLife: vi.fn(),
  unstable_cacheTag: vi.fn(),
}));

let testDatabase = createTestDatabase();

vi.mock('@/shared/lib/db/client', () => ({
  getDb: () => testDatabase.database,
}));

const PAST = '2026-03-02T09:07:50.797Z';
const FUTURE = '2999-01-01T00:00:00.000Z';

type ArticleLocale = 'en' | 'fr' | 'ja' | 'ko';

/**
 * 글 한 건과 번역들을 넣습니다. 기본값은 지금 공개된 글입니다.
 */
const insertArticle = async ({
  id,
  locales,
  publishAt = PAST,
  slug = id,
  visibility = 'public',
}: {
  id: string;
  locales: ArticleLocale[];
  publishAt?: string | null;
  slug?: string | null;
  visibility?: 'private' | 'public';
}) => {
  const db = testDatabase.database;

  await db.insert(articles).values({ createdAt: PAST, id, publishAt, slug, visibility });
  if (locales.length === 0) return;
  await db.insert(articleTranslations).values(
    locales.map(locale => ({
      articleId: id,
      content: `${locale} 본문`,
      description: `${locale} 요약`,
      locale,
      title: `${locale} 제목`,
    })),
  );
};

describe('getArticle', () => {
  beforeEach(() => {
    testDatabase = createTestDatabase();
  });

  afterEach(() => {
    testDatabase.sqlite.close();
  });

  it('slug로 공개 글을 찾아 요청 언어의 본문과 태그를 함께 돌려준다', async () => {
    const db = testDatabase.database;
    await db.insert(articles).values({
      allowComments: false,
      createdAt: '2026-03-01T00:00:00.000Z',
      id: 'article-uuid-1',
      publishAt: PAST,
      slug: 'frontend-performance',
      thumbnailUrl: 'https://example.com/thumb.png',
      updatedAt: '2026-03-03T00:00:00.000Z',
      viewCount: 12,
      visibility: 'public',
    });
    await db.insert(articleTranslations).values({
      articleId: 'article-uuid-1',
      content: '렌더링 본문',
      description: '렌더링 메모',
      locale: 'ko',
      title: '프론트엔드 성능',
    });
    await db.insert(tags).values([
      { id: 'tag-1', slug: 'nextjs' },
      { id: 'tag-2', slug: 'performance' },
    ]);
    await db.insert(articleTags).values([
      { articleId: 'article-uuid-1', tagId: 'tag-1' },
      { articleId: 'article-uuid-1', tagId: 'tag-2' },
    ]);

    const result = await getArticle('frontend-performance', 'ko');

    expect(result).toEqual({
      allow_comments: false,
      content: '렌더링 본문',
      created_at: '2026-03-01T00:00:00.000Z',
      description: '렌더링 메모',
      id: 'article-uuid-1',
      publish_at: PAST,
      slug: 'frontend-performance',
      tags: expect.arrayContaining(['nextjs', 'performance']),
      thumbnail_url: 'https://example.com/thumb.png',
      title: '프론트엔드 성능',
      updated_at: '2026-03-03T00:00:00.000Z',
      view_count: 12,
      visibility: 'public',
    });
    expect(result?.tags).toHaveLength(2);
  });

  it.each([
    { expectedLocale: 'ko', locales: ['ko', 'en'], requested: 'fr' },
    { expectedLocale: 'en', locales: ['en', 'ja'], requested: 'fr' },
    { expectedLocale: 'ja', locales: ['ja'], requested: 'fr' },
    { expectedLocale: 'ko', locales: ['ko', 'ja'], requested: 'en' },
    { expectedLocale: 'fr', locales: ['ko', 'fr'], requested: 'FR' },
  ] satisfies Array<{ expectedLocale: string; locales: ArticleLocale[]; requested: string }>)(
    '$requested 요청에 $locales 번역만 있으면 $expectedLocale 번역을 보여준다',
    async ({ expectedLocale, locales, requested }) => {
      await insertArticle({ id: 'article-1', locales });

      const result = await getResolvedArticle('article-1', requested);

      expect(result.item?.title).toBe(`${expectedLocale} 제목`);
      expect(result.resolvedLocale).toBe(expectedLocale);
    },
  );

  it('글에 있는 번역 언어 목록을 함께 돌려준다', async () => {
    await insertArticle({ id: 'article-1', locales: ['ko', 'en', 'ja'] });

    const result = await getResolvedArticle('article-1', 'ko');

    expect([...result.availableLocales].sort()).toEqual(['en', 'ja', 'ko']);
  });

  it('태그가 없는 글은 빈 태그 목록으로 돌려준다', async () => {
    await insertArticle({ id: 'article-1', locales: ['ko'] });

    await expect(getArticle('article-1', 'ko')).resolves.toMatchObject({ tags: [] });
  });

  it.each([
    { name: '비공개 글', options: { visibility: 'private' as const } },
    { name: '예약 글', options: { publishAt: FUTURE } },
    { name: '발행 시각이 없는 글', options: { publishAt: null } },
  ])('$name은 slug로 열어도 null을 돌려준다', async ({ options }) => {
    await insertArticle({ id: 'article-1', locales: ['ko'], ...options });

    await expect(getResolvedArticle('article-1', 'ko')).resolves.toEqual({
      availableLocales: [],
      item: null,
      resolvedLocale: null,
    });
  });

  it('없는 slug나 번역이 하나도 없는 글은 null을 돌려준다', async () => {
    await insertArticle({ id: 'article-empty', locales: [] });

    await expect(getArticle('missing', 'ko')).resolves.toBeNull();
    await expect(getArticle('article-empty', 'ko')).resolves.toBeNull();
  });

  it('내부 id로는 열리지 않고 공개 slug로만 찾는다', async () => {
    await insertArticle({ id: 'article-uuid-1', locales: ['ko'], slug: 'hello' });

    await expect(getArticle('article-uuid-1', 'ko')).resolves.toBeNull();
    await expect(getArticle('hello', 'ko')).resolves.toMatchObject({ id: 'article-uuid-1' });
  });
});
