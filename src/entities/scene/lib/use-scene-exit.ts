'use client';

import { useCallback, useState } from 'react';

import { useRouter } from '@/i18n/navigation';

/**
 * 나가는 천을 밟았을 때 다음 장소로 갑니다. 다음 화면이 올 때까지 걷기를 멈추고 불러오는 화면을 보일 수 있게, 가는 중인지도 돌려줍니다.
 *
 * @param href 나가서 갈 곳입니다.
 * @returns 가는 중인지와, 나가는 함수입니다.
 */
export const useSceneExit = (href: Parameters<ReturnType<typeof useRouter>['push']>[0]) => {
  const router = useRouter();
  const [isLeaving, setIsLeaving] = useState(false);
  const leave = useCallback(() => {
    setIsLeaving(true);
    router.push(href, { viewTransition: true });
  }, [href, router]);

  return [isLeaving, leave] as const;
};
