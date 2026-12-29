import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'walk_hint_v1';
/** 걷지 않아도 이만큼 지나면 걷습니다. */
const HINT_MS = 9000;

/** 저장소를 막은 브라우저에서는 처음 온 사람으로 봅니다. */
const hasSeenHint = () => {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
};

/**
 * 걷는 법은 첫 방문에만 잠깐 보여 줍니다. 마을과 갤러리, 연구실의 조작이 같아 한 번이면 됩니다.
 * 다시 보고 싶으면 설정에 있습니다.
 *
 * @param isReady 장면이 그려졌는지입니다.
 * @returns 지금 보여 줄지와, 걷기 시작했을 때 부를 함수입니다.
 */
export const useWalkHint = (isReady: boolean): [isShown: boolean, dismiss: () => void] => {
  const [isShown, setIsShown] = useState(false);

  const dismiss = useCallback(() => {
    setIsShown(false);
    try {
      window.localStorage.setItem(STORAGE_KEY, '1');
    } catch {
      // 저장하지 못하면 다음 방문에 한 번 더 보입니다.
    }
  }, []);

  useEffect(() => {
    if (!isReady || hasSeenHint()) return;
    setIsShown(true);
    const timer = window.setTimeout(dismiss, HINT_MS);

    return () => window.clearTimeout(timer);
  }, [dismiss, isReady]);

  return [isShown, dismiss];
};
