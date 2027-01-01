'use client';

import { useEffect, useState } from 'react';

const VISIBILITY_INTERSECTION_THRESHOLD = 0;
const VISIBILITY_INTERSECTION_ROOT_MARGIN = '10%';

export type CanvasFrameloop = 'always' | 'never';

/**
 * 캔버스가 화면에 보일 때만 그리도록 `'always'` 또는 `'never'`를 돌려줍니다.
 *
 * 화면 안에 있는지(IntersectionObserver)와 브라우저 탭이 보이는지(`visibilitychange`)를
 * 따로 기억하고, **둘 다** 보일 때만 `'always'`입니다. 하나만 보면 탭이 가려진 채 스크롤됐을 때
 * 잘못 다시 그립니다.
 *
 * @param canvasElement 그리는 캔버스입니다. 아직 준비 전이면 `null`입니다.
 * @returns 보이면 `'always'`, 아니면 `'never'`입니다.
 */
export const useCanvasVisibilityFrameloop = (
  canvasElement: HTMLCanvasElement | null,
): CanvasFrameloop => {
  const [frameloop, setFrameloop] = useState<CanvasFrameloop>('always');

  useEffect(() => {
    if (!canvasElement) return;

    let isIntersecting = true;
    let isDocumentVisible = document.visibilityState !== 'hidden';

    const applyVisibility = () => {
      setFrameloop(isIntersecting && isDocumentVisible ? 'always' : 'never');
    };

    const intersectionObserver = new IntersectionObserver(
      entries => {
        isIntersecting = entries[0]?.isIntersecting ?? false;
        applyVisibility();
      },
      {
        rootMargin: VISIBILITY_INTERSECTION_ROOT_MARGIN,
        threshold: VISIBILITY_INTERSECTION_THRESHOLD,
      },
    );

    const handleDocumentVisibilityChange = () => {
      isDocumentVisible = document.visibilityState !== 'hidden';
      applyVisibility();
    };

    intersectionObserver.observe(canvasElement);
    document.addEventListener('visibilitychange', handleDocumentVisibilityChange);

    return () => {
      intersectionObserver.disconnect();
      document.removeEventListener('visibilitychange', handleDocumentVisibilityChange);
    };
  }, [canvasElement]);

  return frameloop;
};
