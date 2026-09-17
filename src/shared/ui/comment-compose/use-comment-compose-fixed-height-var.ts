'use client';

import type { RefObject } from 'react';
import { useEffect } from 'react';

/**
 * 하단 고정 작성 폼의 실제 높이를 담는 CSS 변수 이름입니다.
 *
 * Panda `css()`는 빌드 타임에 값을 정적으로 읽어야 하므로 스타일 쪽에는 같은 문자열을
 * 직접 적고, 런타임에서 값을 쓰는 쪽만 이 상수를 참조합니다.
 */
export const COMMENT_COMPOSE_FIXED_HEIGHT_CSS_VAR = '--comment-compose-fixed-height';

/**
 * 하단 고정 작성 폼의 실제 높이를 CSS 변수로 동기화합니다.
 *
 * 폼 높이는 접힘/펼침, 답신 미리보기, 에러 문구에 따라 계속 달라집니다.
 * 목록 쪽에 고정 여백 상수를 두면 상태마다 여백이 남거나 모자라므로 측정값을 그대로 넘깁니다.
 */
export const useCommentComposeFixedHeightVar = (
  formRef: RefObject<HTMLElement | null>,
  isEnabled: boolean,
) => {
  useEffect(() => {
    const formElement = formRef.current;
    if (!isEnabled || typeof window === 'undefined' || !formElement) return;

    /**
     * 현재 폼 높이를 레이아웃 계산용 CSS 변수에 기록합니다.
     */
    const syncFormHeight = () => {
      document.documentElement.style.setProperty(
        COMMENT_COMPOSE_FIXED_HEIGHT_CSS_VAR,
        `${formElement.offsetHeight}px`,
      );
    };

    syncFormHeight();
    window.addEventListener('resize', syncFormHeight);

    const resizeObserver =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(syncFormHeight);
    resizeObserver?.observe(formElement);

    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', syncFormHeight);
      // 폼이 없는 페이지로 이동했을 때 이전 높이가 남지 않도록 변수를 지웁니다.
      document.documentElement.style.removeProperty(COMMENT_COMPOSE_FIXED_HEIGHT_CSS_VAR);
    };
  }, [formRef, isEnabled]);
};
