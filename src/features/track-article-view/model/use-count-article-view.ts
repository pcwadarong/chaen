import { useCallback } from 'react';

import { incrementArticleViewCountAction } from '@/features/track-article-view/api/increment-article-view-count-action';
import { useAuth } from '@/shared/providers';

/** 글 화면(`DetailMetaBar`)과 같은 이름을 써서, 3D와 글 화면에서 같은 글을 봐도 한 번만 셉니다. */
const storageKey = (articleId: string) => `detail-view-tracked:article:${articleId}`;

/**
 * 글 화면을 거치지 않고 읽은 글도 조회수에 넣습니다. 관리자가 본 것은 세지 않습니다.
 *
 * @returns 글 id를 받아 한 탭에서 한 번만 세는 함수입니다.
 */
export const useCountArticleView = () => {
  const { isAdmin, isReady } = useAuth();
  const isCounted = isReady && !isAdmin;

  return useCallback(
    (articleId: string) => {
      if (!isCounted) return;
      const key = storageKey(articleId);
      try {
        if (window.sessionStorage.getItem(key)) return;
        window.sessionStorage.setItem(key, '1');
      } catch {
        // 저장소를 쓸 수 없으면 중복을 막지 못합니다. 조회수를 부풀리는 대신 세지 않습니다.
        return;
      }
      /** 세지 못했으면 다음에 읽을 때 다시 셉니다. */
      const forget = () => window.sessionStorage.removeItem(key);
      void incrementArticleViewCountAction({ articleId }).then(result => {
        if (!result.ok) forget();
      }, forget);
    },
    [isCounted],
  );
};
