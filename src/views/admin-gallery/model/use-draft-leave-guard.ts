'use client';

import { useEffect } from 'react';

import type { WorkDrafts } from '@/features/manage-gallery/model/use-work-drafts';
import { useAppRouter } from '@/shared/lib/navigation/use-app-router';

/**
 * 저장하지 않은 글이 있을 때 다른 화면으로 가는 링크를 누르면, 저장을 끝낸 뒤 이동합니다.
 * 화면 안의 이동에는 `beforeunload`가 오지 않아 글이 조용히 사라집니다.
 */
export const useDraftLeaveGuard = ({ settle, status }: Pick<WorkDrafts, 'settle' | 'status'>) => {
  const router = useAppRouter();

  useEffect(() => {
    if (status === 'saved') return;

    /**
     * 같은 사이트의 다른 화면으로 가는 평범한 클릭만 멈춥니다.
     */
    const handleClick = (event: MouseEvent) => {
      const isPlainClick =
        event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
      const anchor = event.target instanceof Element ? event.target.closest('a') : null;
      if (!isPlainClick || !anchor?.href || (anchor.target && anchor.target !== '_self')) return;

      const url = new URL(anchor.href);
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname)
        return;

      event.preventDefault();
      event.stopPropagation();
      void settle().then(isSaved => {
        if (isSaved || window.confirm('글을 저장하지 못했어요. 저장하지 않고 나갈까요?')) {
          router.push(`${url.pathname}${url.search}${url.hash}`);
        }
      });
    };

    document.addEventListener('click', handleClick, true);

    return () => document.removeEventListener('click', handleClick, true);
  }, [router, settle, status]);
};
