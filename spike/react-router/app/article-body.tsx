import { useQueryClient } from '@tanstack/react-query';
import { memo, useEffect, useRef } from 'react';
import { useLocale, useMessages } from 'use-intl';

/** 서버가 만든 본문 HTML을 보여 주고, 이미지 확대 같은 본문 속 기능을 연결합니다. */
export const ArticleBody = memo(({ html }: { html: string }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const locale = useLocale();
  const messages = useMessages();
  const queryClient = useQueryClient();

  useEffect(() => {
    const container = containerRef.current;
    if (!container?.querySelector('[data-island]')) return;

    let isActive = true;
    let unmount: (() => void) | undefined;
    void import('./islands/mount').then(({ mountIslands }) => {
      if (isActive) unmount = mountIslands(container, { locale, messages, queryClient });
    });

    return () => {
      isActive = false;
      unmount?.();
    };
  }, [html, locale, messages, queryClient]);

  return (
    <div dangerouslySetInnerHTML={{ __html: html }} ref={containerRef} suppressHydrationWarning />
  );
});
ArticleBody.displayName = 'ArticleBody';
