/* @vitest-environment node */

import { revalidateArticleListPath } from '@/entities/article/api/shared/revalidate-article-list-path';
import { revalidatePath } from '@/shared/lib/cache/request-cache';

vi.mock('@/shared/lib/cache/request-cache', () => ({
  revalidatePath: vi.fn(),
}));

describe('revalidateArticleListPath', () => {
  it('검색 조건 없는 첫 페이지는 미리 만든 내부 주소에서 나가므로, 공개 주소와 함께 다시 만들게 해야 한다', () => {
    revalidateArticleListPath('ko');

    expect(vi.mocked(revalidatePath).mock.calls).toEqual([
      ['/ko/articles'],
      ['/ko/articles/_index'],
    ]);
  });
});
