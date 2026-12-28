import { useEffect } from 'react';

let locks = 0;
let originalOverflow = '';

/**
 * 중첩된 창이 닫히는 순서와 관계없이 마지막 창이 사라질 때 원래 스크롤 상태를 복원합니다.
 * @param enabled 포털이 실제로 열려 문서 스크롤을 막아야 하는지입니다.
 */
export const useBodyScrollLock = (enabled: boolean) => {
  useEffect(() => {
    if (!enabled) return;
    if (locks === 0) {
      originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    locks += 1;

    return () => {
      locks -= 1;
      if (locks === 0) document.body.style.overflow = originalOverflow;
    };
  }, [enabled]);
};
