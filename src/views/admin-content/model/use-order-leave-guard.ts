import { useEffect } from 'react';

/**
 * 이 화면을 떠나 같은 사이트의 다른 화면으로 가는 클릭인지 확인합니다.
 * 새 탭이나 새 창으로 여는 클릭은 화면이 남으므로 제외합니다.
 */
const isLeavingClick = (event: MouseEvent): boolean => {
  const isPlainClick =
    event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
  const anchor = event.target instanceof Element ? event.target.closest('a') : null;
  if (!isPlainClick || !anchor?.href || (anchor.target && anchor.target !== '_self')) return false;

  const url = new URL(anchor.href);

  return url.origin === window.location.origin && url.pathname !== window.location.pathname;
};

/**
 * 저장하지 않은 순서가 있을 때 화면을 떠나려 하면 먼저 묻습니다.
 * 화면 안의 이동에는 `beforeunload`가 오지 않아 바꾼 순서가 조용히 사라집니다.
 *
 * @param hasOrderChanges 저장하지 않은 순서가 있는지 여부입니다.
 */
export const useOrderLeaveGuard = (hasOrderChanges: boolean) => {
  useEffect(() => {
    if (!hasOrderChanges) return;

    /**
     * 나가지 않겠다고 하면 링크가 동작하지 않게 막습니다.
     */
    const handleClick = (event: MouseEvent) => {
      if (
        !isLeavingClick(event) ||
        window.confirm('저장하지 않은 순서가 있어요. 저장하지 않고 나갈까요?')
      ) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
    };

    /**
     * 창을 닫거나 새로고침하면 브라우저가 묻게 합니다.
     */
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };

    document.addEventListener('click', handleClick, true);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      document.removeEventListener('click', handleClick, true);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [hasOrderChanges]);
};
