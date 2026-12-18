// @vitest-environment node

import { revalidatePath, revalidateTag } from 'next/cache';
import { vi } from 'vitest';

import { updateArticleVisibilityAction } from '@/features/manage-article/api/update-article-visibility';
import { articles } from '@/shared/lib/db/schema';
import { createTestDatabase } from '@/shared/lib/test/test-database';

let testDatabase = createTestDatabase();

vi.mock('@/shared/lib/db/client', () => ({
  getDb: () => testDatabase.database,
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock('@/shared/lib/auth/require-admin', () => ({
  requireAdmin: vi.fn(async () => ({ isAdmin: true })),
}));

beforeEach(async () => {
  testDatabase = createTestDatabase();
  vi.clearAllMocks();
  await testDatabase.database.insert(articles).values([
    { createdAt: '2026-03-01T00:00:00.000Z', id: 'article-1', slug: 'article-1-slug' },
    { createdAt: '2026-03-01T00:00:00.000Z', id: 'article-2', slug: 'article-2-slug' },
  ]);
});

afterEach(() => testDatabase.sqlite.close());

describe('updateArticleVisibilityAction', () => {
  it('고른 글의 공개 상태만 바꾸고 관리자/공개 경로를 다시 검증한다', async () => {
    await updateArticleVisibilityAction({
      articleId: 'article-1',
      articleSlug: 'article-1-slug',
      visibility: 'private',
    });

    await expect(
      testDatabase.database
        .select({ id: articles.id, visibility: articles.visibility })
        .from(articles),
    ).resolves.toEqual([
      { id: 'article-1', visibility: 'private' },
      { id: 'article-2', visibility: 'public' },
    ]);
    expect(revalidateTag).toHaveBeenCalledWith('articles');
    expect(revalidateTag).toHaveBeenCalledWith('article:article-1');
    expect(revalidatePath).toHaveBeenCalledWith('/admin/content');
    expect(revalidatePath).toHaveBeenCalledWith('/en/articles/article-1-slug');
    expect(revalidatePath).toHaveBeenCalledWith('/en');
  });
});
