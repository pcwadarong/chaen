import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/**
 * 이 컴포넌트가 서버 화면을 이어받았는지 알려줍니다.
 * `Suspense` 안은 바깥보다 늦게 이어받으므로, 바깥의 상태가 아니라 컴포넌트마다 확인해야 합니다.
 */
export const useIsHydrated = () =>
  useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
