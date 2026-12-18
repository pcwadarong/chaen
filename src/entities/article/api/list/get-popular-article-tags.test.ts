// @vitest-environment node
import { vi } from 'vitest';

import {
  getLocalizedPopularArticleTags,
  getPopularArticleTags,
} from '@/entities/article/api/list/get-popular-article-tags';
import { articles, articleTags, tags, tagTranslations } from '@/shared/lib/db/schema';
import { createTestDatabase } from '@/shared/lib/test/test-database';

vi.mock('next/cache', () => ({
  unstable_cacheLife: vi.fn(),
  unstable_cacheTag: vi.fn(),
}));

let testDatabase = createTestDatabase();

vi.mock('@/shared/lib/db/client', () => ({
  getDb: () => testDatabase.database,
}));

const PAST = '2026-01-01T00:00:00.000Z';

/**
 * 공개 글 세 개에 단 태그 사용 횟수: nextjs 3, react 2, astro 1, vue 1. unused는 어느 글에도 없습니다.
 */
const seed = async () => {
  const db = testDatabase.database;

  await db.insert(tags).values([
    { id: 'tag-next', slug: 'nextjs' },
    { id: 'tag-react', slug: 'react' },
    { id: 'tag-vue', slug: 'vue' },
    { id: 'tag-astro', slug: 'astro' },
    { id: 'tag-unused', slug: 'unused' },
  ]);
  await db.insert(tagTranslations).values([
    { label: '넥스트', locale: 'ko', tagId: 'tag-next' },
    { label: 'Next.js', locale: 'en', tagId: 'tag-next' },
    { label: '리액트', locale: 'ko', tagId: 'tag-react' },
  ]);
  await db.insert(articles).values([
    { createdAt: PAST, id: 'a1', publishAt: PAST, slug: 'a1', visibility: 'public' },
    { createdAt: PAST, id: 'a2', publishAt: PAST, slug: 'a2', visibility: 'public' },
    { createdAt: PAST, id: 'a3', publishAt: PAST, slug: 'a3', visibility: 'public' },
  ]);
  await db.insert(articleTags).values([
    { articleId: 'a1', tagId: 'tag-next' },
    { articleId: 'a2', tagId: 'tag-next' },
    { articleId: 'a3', tagId: 'tag-next' },
    { articleId: 'a1', tagId: 'tag-react' },
    { articleId: 'a2', tagId: 'tag-react' },
    { articleId: 'a1', tagId: 'tag-vue' },
    { articleId: 'a2', tagId: 'tag-astro' },
  ]);
};

describe('getPopularArticleTags', () => {
  beforeEach(() => {
    testDatabase = createTestDatabase();
  });

  afterEach(() => {
    testDatabase.sqlite.close();
  });

  it('글에 많이 달린 태그부터 글 수와 함께 돌려주고, 수가 같으면 slug 순으로 둔다', async () => {
    await seed();

    const result = await getPopularArticleTags({ locale: 'ko' });

    expect(result).toEqual([
      { article_count: 3, tag: 'nextjs' },
      { article_count: 2, tag: 'react' },
      { article_count: 1, tag: 'astro' },
      { article_count: 1, tag: 'vue' },
    ]);
  });

  it('limit만큼만 돌려준다', async () => {
    await seed();

    const result = await getPopularArticleTags({ limit: 2, locale: 'ko' });

    expect(result).toEqual([
      { article_count: 3, tag: 'nextjs' },
      { article_count: 2, tag: 'react' },
    ]);
  });

  it('비공개 글과 예약 글에 달린 태그는 인기 태그와 글 수에서 뺀다', async () => {
    await seed();
    await testDatabase.database.insert(articles).values([
      { createdAt: PAST, id: 'private', publishAt: PAST, slug: 'private', visibility: 'private' },
      {
        createdAt: PAST,
        id: 'scheduled',
        publishAt: '2999-01-01T00:00:00.000Z',
        slug: 'scheduled',
        visibility: 'public',
      },
    ]);
    await testDatabase.database.insert(articleTags).values([
      { articleId: 'private', tagId: 'tag-unused' },
      { articleId: 'scheduled', tagId: 'tag-unused' },
      { articleId: 'private', tagId: 'tag-vue' },
    ]);

    const result = await getPopularArticleTags({ locale: 'ko' });

    expect(result).toEqual([
      { article_count: 3, tag: 'nextjs' },
      { article_count: 2, tag: 'react' },
      { article_count: 1, tag: 'astro' },
      { article_count: 1, tag: 'vue' },
    ]);
  });

  it('태그가 달린 글이 없으면 빈 배열을 돌려준다', async () => {
    await testDatabase.database.insert(tags).values({ id: 'tag-unused', slug: 'unused' });

    await expect(getPopularArticleTags({ locale: 'ko' })).resolves.toEqual([]);
  });
});

describe('getLocalizedPopularArticleTags', () => {
  beforeEach(() => {
    testDatabase = createTestDatabase();
  });

  afterEach(() => {
    testDatabase.sqlite.close();
  });

  it('인기 태그에 요청 언어 라벨을 붙이고, 라벨이 없으면 slug를 그대로 쓴다', async () => {
    await seed();

    const result = await getLocalizedPopularArticleTags({ locale: 'KO' });

    expect(result).toEqual([
      { article_count: 3, label: '넥스트', tag: 'nextjs' },
      { article_count: 2, label: '리액트', tag: 'react' },
      { article_count: 1, label: 'astro', tag: 'astro' },
      { article_count: 1, label: 'vue', tag: 'vue' },
    ]);
  });

  it('다른 언어 라벨은 섞지 않는다', async () => {
    await seed();

    const result = await getLocalizedPopularArticleTags({ locale: 'en' });

    expect(result.slice(0, 2)).toEqual([
      { article_count: 3, label: 'Next.js', tag: 'nextjs' },
      { article_count: 2, label: 'react', tag: 'react' },
    ]);
  });

  it('인기 태그가 없으면 빈 배열을 돌려준다', async () => {
    await expect(getLocalizedPopularArticleTags({ locale: 'ko' })).resolves.toEqual([]);
  });
});
