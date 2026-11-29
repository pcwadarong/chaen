'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback, useRef } from 'react';

import { WORK_HALL_IDS, type WorkHallId } from '@/features/manage-gallery/model/works';

export type GalleryLocation = {
  hallId: WorkHallId | null;
  view: 'codes' | 'works';
  workId: string | null;
};

/**
 * 보고 있는 자리를 주소에 남깁니다. 새로고침하거나 뒤로 가도 같은 자리로 돌아옵니다.
 * 데이터는 이미 화면에 있으므로, 서버에 다시 요청하지 않고 주소만 바꿉니다.
 */
export const useGalleryLocation = () => {
  const searchParams = useSearchParams();
  const hasOpenedWorkRef = useRef(false);
  const hallParam = searchParams.get('hall');
  const location: GalleryLocation = {
    hallId: WORK_HALL_IDS.find(id => id === hallParam) ?? null,
    view: searchParams.get('view') === 'codes' ? 'codes' : 'works',
    workId: searchParams.get('work'),
  };
  const { hallId, view, workId } = location;

  /**
   * 바꿀 값만 받아 주소를 만듭니다.
   */
  const go = useCallback(
    (patch: Partial<GalleryLocation>, mode: 'push' | 'replace' = 'push') => {
      const next = { hallId, view, workId, ...patch };
      const params = new URLSearchParams();
      if (next.view === 'codes') params.set('view', 'codes');
      if (next.hallId) params.set('hall', next.hallId);
      if (next.workId) params.set('work', next.workId);
      const query = params.toString();

      window.history[mode === 'push' ? 'pushState' : 'replaceState'](
        null,
        '',
        query ? `?${query}` : window.location.pathname,
      );
    },
    [hallId, view, workId],
  );

  const openWork = useCallback(
    (id: string) => {
      hasOpenedWorkRef.current = true;
      go({ workId: id });
    },
    [go],
  );

  /**
   * 목록에서 열었으면 뒤로 가고, 주소로 바로 열었으면 목록으로 바꿉니다.
   */
  const closeWork = useCallback(() => {
    if (hasOpenedWorkRef.current) {
      hasOpenedWorkRef.current = false;
      window.history.back();
    } else go({ workId: null }, 'replace');
  }, [go]);

  return { closeWork, go, location, openWork };
};
