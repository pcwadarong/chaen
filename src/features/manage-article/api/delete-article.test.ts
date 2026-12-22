// @vitest-environment node

import { revalidatePath, revalidateTag } from 'next/cache';
import { redirect } from 'next/navigation';
import { vi } from 'vitest';

import { deleteArticleAction } from '@/features/manage-article/api/delete-article';
import {
  articleComments,
  articles,
  articleTags,
  articleTranslations,
  drafts,
  tags,
} from '@/shared/lib/db/schema';
import { createTestDatabase } from '@/shared/lib/test/test-database';

let testDatabase = createTestDatabase();

vi.mock('@/shared/lib/db/client', () => ({
  getDb: () => testDatabase.database,
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  redirect: vi.fn(),
}));

vi.mock('@/shared/lib/auth/require-admin', () => ({
  requireAdmin: vi.fn(async () => ({ isAdmin: true })),
}));

const db = () => testDatabase.database;

const insertArticleWithDependents = async (id: string) => {
  await db()
    .insert(articles)
    .values({ createdAt: '2026-03-01T00:00:00.000Z', id, slug: `${id}-slug` });
  await db().insert(articleTranslations).values({ articleId: id, locale: 'ko', title: '제목' });
  await db().insert(articleTags).values({ articleId: id, tagId: 'tag-1' });
  await db()
    .insert(articleComments)
    .values({
      articleId: id,
      authorName: '방문자',
      content: '댓글',
      id: `${id}-comment`,
      passwordHash: 'hash',
    });
  await db()
    .insert(drafts)
    .values({
      content: {},
      contentId: id,
      contentType: 'article',
      description: {},
      id: `${id}-draft`,
      tags: [],
      title: {},
    });
};

beforeEach(async () => {
  testDatabase = createTestDatabase();
  vi.clearAllMocks();
  await db().insert(tags).values({ id: 'tag-1', slug: 'tag' });
});

afterEach(() => testDatabase.sqlite.close());

describe('deleteArticleAction', () => {
  it('글과 번역, 태그 연결, 댓글, 초안을 함께 지우고 다른 글은 남긴다', async () => {
    await insertArticleWithDependents('article-1');
    await insertArticleWithDependents('article-2');

    await deleteArticleAction({ articleId: 'article-1', articleSlug: 'article-1-slug' });

    for (const table of [articles, articleTranslations, articleTags, articleComments, drafts]) {
      await expect(db().select().from(table)).resolves.toHaveLength(1);
    }
    await expect(db().select({ id: articles.id }).from(articles)).resolves.toEqual([
      { id: 'article-2' },
    ]);
  });

  it('공개 경로와 캐시 태그를 함께 정리하고 목록으로 이동한다', async () => {
    await insertArticleWithDependents('article-1');

    await deleteArticleAction({ articleId: 'article-1', articleSlug: 'article-1-slug' });

    expect(revalidateTag).toHaveBeenCalledWith('articles');
    expect(revalidateTag).toHaveBeenCalledWith('article:article-1');
    expect(revalidatePath).toHaveBeenCalledWith('/ko/articles');
    expect(revalidatePath).toHaveBeenCalledWith('/en/articles/article-1-slug');
    expect(redirect).toHaveBeenCalledWith('/ko/articles');
  });
});
