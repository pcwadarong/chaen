import { act, renderHook } from '@testing-library/react';

import { useSceneBleed } from '@/entities/scene/lib/use-scene-bleed';

const readVar = () => document.documentElement.style.getPropertyValue('--scene-bleed');

/** 화면 402x874에서 막대를 뺀 높이를 정합니다. */
const setViewport = (height: number) => {
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: height });
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 402 });
};

describe('useSceneBleed', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('screen', { height: 874, width: 402 });
    vi.stubGlobal('CSS', { supports: () => true });
    window.scrollTo = vi.fn();
    setViewport(714);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    document.body.replaceChildren();
  });

  it('막대가 비치는 브라우저에서는 막대 높이를 알리고 페이지를 가운데로 스크롤해야 한다', () => {
    const { result } = renderHook(() => useSceneBleed());

    expect(result.current).toBe(160);
    expect(readVar()).toBe('160px');
    expect(window.scrollTo).toHaveBeenCalledWith({ behavior: 'instant', left: 0, top: 160 });
  });

  it('막대가 불투명한 브라우저에서는 키우지도 스크롤하지도 않아야 한다', () => {
    vi.stubGlobal('CSS', { supports: () => false });
    const { result } = renderHook(() => useSceneBleed());

    expect(result.current).toBe(0);
    expect(window.scrollTo).not.toHaveBeenCalled();
  });

  it('막대 높이가 바뀌면 다시 재야 한다', () => {
    const { result } = renderHook(() => useSceneBleed());
    setViewport(774);
    act(() => void window.dispatchEvent(new Event('resize')));

    expect(result.current).toBe(100);
  });

  it('글자를 쓰는 동안에는 크기가 바뀌어도 그대로 두고, 끝나면 다시 재야 한다', () => {
    const input = document.body.appendChild(document.createElement('input'));
    const { result } = renderHook(() => useSceneBleed());
    input.focus();
    setViewport(774);
    act(() => void window.dispatchEvent(new Event('resize')));
    expect(result.current).toBe(160);

    act(() => {
      input.blur();
      vi.advanceTimersByTime(1000);
    });
    expect(result.current).toBe(100);
  });

  it('떠나면 막대 높이와 잠깐 붙인 띠를 남기지 않아야 한다', () => {
    const { unmount } = renderHook(() => useSceneBleed());
    unmount();

    expect(readVar()).toBe('');
    expect(document.body.querySelector('[aria-hidden="true"]')).toBeNull();
  });

  it('입력을 끝내자마자 떠나면 다음 페이지를 스크롤하지 않아야 한다', () => {
    const input = document.body.appendChild(document.createElement('input'));
    const { unmount } = renderHook(() => useSceneBleed());
    input.focus();
    input.blur();
    unmount();
    vi.mocked(window.scrollTo).mockClear();
    vi.advanceTimersByTime(1000);

    expect(window.scrollTo).not.toHaveBeenCalled();
  });
});
