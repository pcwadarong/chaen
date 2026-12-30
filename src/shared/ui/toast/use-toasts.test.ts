import { act, renderHook } from '@testing-library/react';

import { useToasts } from '@/shared/ui/toast/use-toasts';

describe('useToasts', () => {
  it('실패한 뒤 다시 해서 성공하면, 성공 알림만 남아야 한다', () => {
    const { result } = renderHook(() => useToasts());

    act(() => result.current.pushToast('저장하지 못했어요', 'error'));
    act(() => result.current.pushToast('저장했어요', 'success'));

    expect(result.current.toasts).toMatchObject([{ message: '저장했어요', tone: 'success' }]);
  });

  it('닫으면, 알림이 사라져야 한다', () => {
    const { result } = renderHook(() => useToasts());

    act(() => result.current.pushToast('저장했어요', 'success'));
    act(() => result.current.closeToast(result.current.toasts[0]?.id ?? ''));

    expect(result.current.toasts).toEqual([]);
  });
});
