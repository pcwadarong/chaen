// @vitest-environment node

import { vi } from 'vitest';

import { getAdminArticleStats } from '@/entities/article/api/list/get-admin-article-stats';
import { articles } from '@/shared/lib/db/schema';
import { createTestDatabase } from '@/shared/lib/test/test-database';

let testDatabase = createTestDatabase();

vi.mock('@/shared/lib/db/client', () => ({
  getDb: () => testDatabase.database,
}));

beforeEach(() => {
  testDatabase = createTestDatabase();
});

afterEach(() => testDatabase.sqlite.close());

describe('getAdminArticleStats', () => {
  it('목록 상한과 상관없이 모든 글의 조회수, 공개 여부, 게시 시점을 돌려준다', async () => {
    await testDatabase.database.insert(articles).values(
      Array.from({ length: 120 }, (_, index) => ({
        createdAt: '2026-03-01T00:00:00.000Z',
        id: `article-${index}`,
        publishAt: index % 2 ? '2026-03-02T00:00:00.000Z' : null,
        viewCount: index,
        visibility: index % 3 ? ('public' as const) : ('private' as const),
      })),
    );

    const stats = await getAdminArticleStats();

    expect(stats).toHaveLength(120);
    expect(stats.reduce((sum, stat) => sum + (stat.view_count ?? 0), 0)).toBe(7140);
    expect(stats[0]).toEqual({ publish_at: null, view_count: 0, visibility: 'private' });
  });
});
