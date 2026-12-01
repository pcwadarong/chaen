/* @vitest-environment jsdom */

import { renderHook } from '@testing-library/react';

import { useOrderLeaveGuard } from '@/views/admin-content/model/use-order-leave-guard';

/**
 * 링크를 누르고, 이동이 막혔는지와 링크에 닿았는지를 확인합니다.
 */
const clickLink = (href: string, init: MouseEventInit = {}, target = '') => {
  const link = document.createElement('a');
  const onClick = vi.fn((event: Event) => event.preventDefault());
  let isBlocked = false;
  link.href = href;
  link.target = target;
  link.addEventListener('click', onClick);
  document.body.append(link);

  const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...init });
  // jsdom은 이동을 구현하지 않으므로, 막히지 않은 클릭은 위의 리스너가 대신 끝냅니다.
  link.dispatchEvent(event);
  isBlocked = onClick.mock.calls.length === 0;
  link.remove();

  return isBlocked;
};

describe('useOrderLeaveGuard', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('저장하지 않은 순서가 있을 때 다른 화면 링크를 누르고 나가지 않겠다고 하면, 이동을 막아야 한다', () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const { unmount } = renderHook(() => useOrderLeaveGuard(true));

    expect(clickLink('/admin/gallery')).toBe(true);
    expect(confirm).toHaveBeenCalledTimes(1);
    unmount();
  });

  it('저장하지 않은 순서가 있을 때 나가겠다고 하면, 이동을 막지 않아야 한다', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { unmount } = renderHook(() => useOrderLeaveGuard(true));

    expect(clickLink('/admin/gallery')).toBe(false);
    unmount();
  });

  it.each([
    ['새 탭으로 여는 클릭', '/admin/gallery', { metaKey: true }, ''],
    ['새 창 링크', '/ko/gallery', {}, '_blank'],
  ])('%s이면, 이 화면을 떠나지 않으므로 묻지 않아야 한다', (_, href, init, target) => {
    const confirm = vi.spyOn(window, 'confirm');
    const { unmount } = renderHook(() => useOrderLeaveGuard(true));

    expect(clickLink(href, init, target)).toBe(false);
    expect(confirm).not.toHaveBeenCalled();
    unmount();
  });

  it('저장하지 않은 순서가 있을 때 창을 닫으려 하면, 브라우저가 한 번 물어야 한다', () => {
    const { rerender, unmount } = renderHook(({ dirty }) => useOrderLeaveGuard(dirty), {
      initialProps: { dirty: true },
    });
    /** 브라우저가 물어볼지 확인합니다. */
    const isAsked = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));

    expect(isAsked()).toBe(true);
    rerender({ dirty: false });
    expect(isAsked()).toBe(false);
    unmount();
  });

  it('바꾼 순서가 없으면, 링크를 눌러도 묻지 않아야 한다', () => {
    const confirm = vi.spyOn(window, 'confirm');
    const { unmount } = renderHook(() => useOrderLeaveGuard(false));

    expect(clickLink('/admin/gallery')).toBe(false);
    expect(confirm).not.toHaveBeenCalled();
    unmount();
  });
});
