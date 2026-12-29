import { act, renderHook } from '@testing-library/react';

import { useWalkHint } from '@/entities/scene/lib/use-walk-hint';

describe('useWalkHint', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  it('처음 온 사람이라면 장면이 그려진 뒤에 보이고, 걷기 시작하면 다음 장면에서도 보이지 않아야 한다', () => {
    const { result, rerender } = renderHook(({ isReady }) => useWalkHint(isReady), {
      initialProps: { isReady: false },
    });
    expect(result.current[0]).toBe(false);
    rerender({ isReady: true });
    expect(result.current[0]).toBe(true);
    act(() => result.current[1]());
    expect(result.current[0]).toBe(false);

    expect(renderHook(() => useWalkHint(true)).result.current[0]).toBe(false);
  });

  it('걷지 않고 있어도, 얼마 뒤에는 스스로 사라져야 한다', () => {
    const { result } = renderHook(() => useWalkHint(true));
    act(() => vi.advanceTimersByTime(60_000));

    expect(result.current[0]).toBe(false);
  });
});
