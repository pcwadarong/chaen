/* @vitest-environment node */

import { revalidateArticleListPath } from '@/entities/article/api/shared/revalidate-article-list-path';
import { revalidatePath } from '@/shared/lib/cache/request-cache';

vi.mock('@/shared/lib/cache/request-cache', () => ({
  revalidatePath: vi.fn(),
}));

describe('revalidateArticleListPath', () => {
  it('언어를 넘기면, 그 언어의 글 목록을 다시 만들게 해야 한다', () => {
    revalidateArticleListPath('ko');

    expect(vi.mocked(revalidatePath).mock.calls).toEqual([['/ko/articles']]);
  });
});
