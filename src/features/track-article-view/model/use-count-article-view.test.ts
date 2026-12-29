import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';

import { incrementArticleViewCountAction } from '@/features/track-article-view/api/increment-article-view-count-action';
import { useCountArticleView } from '@/features/track-article-view/model/use-count-article-view';

const auth = vi.hoisted(() => ({ isAdmin: false, isReady: true }));
vi.mock('@/shared/providers', () => ({ useAuth: () => auth }));
vi.mock('@/features/track-article-view/api/increment-article-view-count-action', () => ({
  incrementArticleViewCountAction: vi.fn(),
}));
const count = vi.mocked(incrementArticleViewCountAction);

beforeEach(() => {
  window.sessionStorage.clear();
  count.mockReset().mockResolvedValue({ data: { viewCount: 1 }, ok: true } as never);
  Object.assign(auth, { isAdmin: false, isReady: true });
});

it('같은 탭에서 같은 글을 여러 번 열어도 조회수는 한 번만 올려야 한다', () => {
  const { result } = renderHook(() => useCountArticleView());
  result.current('1');
  result.current('1');
  expect(count).toHaveBeenCalledExactlyOnceWith({ articleId: '1' });
});

it('글 화면에서 이미 센 글이면 3D에서 다시 세지 않아야 한다', () => {
  window.sessionStorage.setItem('detail-view-tracked:article:1', '1');
  renderHook(() => useCountArticleView()).result.current('1');
  expect(count).not.toHaveBeenCalled();
});

it('관리자가 읽은 글은 세지 않아야 한다', () => {
  auth.isAdmin = true;
  renderHook(() => useCountArticleView()).result.current('1');
  expect(count).not.toHaveBeenCalled();
});

it('요청이 실패하면 다음에 읽을 때 다시 세야 한다', async () => {
  count.mockResolvedValueOnce({ ok: false } as never);
  const { result } = renderHook(() => useCountArticleView());
  result.current('1');
  await waitFor(() =>
    expect(window.sessionStorage.getItem('detail-view-tracked:article:1')).toBeNull(),
  );
  result.current('1');
  expect(count).toHaveBeenCalledTimes(2);
});
