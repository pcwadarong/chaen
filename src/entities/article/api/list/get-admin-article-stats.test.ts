/* @vitest-environment node */

import { getAdminArticleStats } from '@/entities/article/api/list/get-admin-article-stats';
import { createServiceRoleSupabaseClient } from '@/shared/lib/supabase/service-role';

vi.mock('@/shared/lib/supabase/service-role', () => ({
  createServiceRoleSupabaseClient: vi.fn(),
}));

/**
 * 한 번에 `maxRows`개까지만 돌려주는 저장소를 흉내 냅니다.
 */
const mockArticles = (count: number, maxRows = 1000) => {
  const rows = Array.from({ length: count }, (_, index) => ({
    publish_at: '2026-11-30T00:00:00.000Z',
    view_count: index,
    visibility: 'public',
  }));
  const range = vi.fn((from: number, to: number) =>
    Promise.resolve({ data: rows.slice(from, Math.min(to + 1, from + maxRows)), error: null }),
  );

  vi.mocked(createServiceRoleSupabaseClient).mockReturnValue({
    from: () => ({ order: vi.fn().mockReturnThis(), range, select: vi.fn().mockReturnThis() }),
  } as never);

  return rows;
};

describe('getAdminArticleStats', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('글이 한 번에 읽을 수 있는 수보다 많을 때, 결과는 빠지거나 겹치는 글 없이 모든 글이어야 한다', async () => {
    const rows = mockArticles(2300);

    await expect(getAdminArticleStats()).resolves.toEqual(rows);
  });

  it('서버의 상한이 요청한 수보다 작을 때, 결과는 모든 글이어야 한다', async () => {
    const rows = mockArticles(250, 100);

    await expect(getAdminArticleStats()).resolves.toEqual(rows);
  });

  it('Supabase 설정이 없을 때, 글이 없는 것과 구분되도록 예외를 던져야 한다', async () => {
    vi.mocked(createServiceRoleSupabaseClient).mockImplementation(() => {
      throw new Error('Missing environment variable');
    });

    await expect(getAdminArticleStats()).rejects.toThrow('Missing environment variable');
  });

  it('조회가 실패하면, 일부만 더한 합계를 돌려주지 않고 예외를 던져야 한다', async () => {
    vi.mocked(createServiceRoleSupabaseClient).mockReturnValue({
      from: () => ({
        order: vi.fn().mockReturnThis(),
        range: vi.fn().mockResolvedValue({ data: null, error: { message: 'boom' } }),
        select: vi.fn().mockReturnThis(),
      }),
    } as never);

    await expect(getAdminArticleStats()).rejects.toThrow('boom');
  });
});
