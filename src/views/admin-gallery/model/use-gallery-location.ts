'use client';

import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router';

import { WORK_HALL_IDS, type WorkHallId } from '@/features/manage-gallery/model/works';

export type GalleryLocation = {
  hallId: WorkHallId | null;
  workId: string | null;
};

const FROM_LIST_KEY = 'galleryFromList';

/**
 * 보고 있는 자리를 주소에 남깁니다. 새로고침하거나 뒤로 가도 같은 자리로 돌아옵니다.
 * 데이터는 이미 화면에 있어, 라우트의 `shouldRevalidate`가 서버에 다시 요청하지 않게 막습니다.
 * `history.pushState`로 직접 바꾸면 라우터가 몰라 주소만 바뀌고 화면은 그대로입니다.
 */
export const useGalleryLocation = () => {
  const navigate = useNavigate();
  const { pathname, search, state } = useLocation();
  const searchParams = new URLSearchParams(search);
  /** 지금 보는 상세를 목록에서 열었는지입니다. 히스토리 항목에 남아 앞으로 가기로 다시 열어도 압니다. */
  const isOpenedFromList = (state as Record<string, unknown> | null)?.[FROM_LIST_KEY] === true;
  const hallParam = searchParams.get('hall');
  const location: GalleryLocation = {
    hallId: WORK_HALL_IDS.find(id => id === hallParam) ?? null,
    workId: searchParams.get('work'),
  };
  const { hallId, workId } = location;

  /**
   * 바꿀 값만 받아 주소를 만듭니다.
   */
  const go = useCallback(
    (
      patch: Partial<GalleryLocation>,
      mode: 'push' | 'replace' = 'push',
      isFromList = mode === 'replace' && isOpenedFromList,
    ) => {
      const next = { hallId, workId, ...patch };
      const params = new URLSearchParams();
      if (next.hallId) params.set('hall', next.hallId);
      if (next.workId) params.set('work', next.workId);
      const query = params.toString();

      void navigate(
        { pathname, search: query ? `?${query}` : '' },
        {
          preventScrollReset: true,
          replace: mode === 'replace',
          state: { [FROM_LIST_KEY]: isFromList },
        },
      );
    },
    [hallId, isOpenedFromList, navigate, pathname, workId],
  );

  const openWork = useCallback(
    (id: string) => {
      go({ workId: id }, 'push', true);
    },
    [go],
  );

  /**
   * 목록에서 열었으면 뒤로 가고, 주소로 바로 열었으면 목록으로 바꿉니다.
   */
  const closeWork = useCallback(() => {
    if (isOpenedFromList) void navigate(-1);
    else go({ workId: null }, 'replace');
  }, [go, isOpenedFromList, navigate]);

  return { closeWork, go, location, openWork };
};
