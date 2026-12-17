import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToReadableStream } from 'react-dom/server';
import { IntlProvider } from 'use-intl';

import type { AppLocale } from '@/i18n/routing';
import { collectMarkdownImages } from '@/shared/lib/markdown/collect-markdown-images';
import { MarkdownRenderer } from '@/shared/ui/markdown/markdown-renderer';

import { messagesByLocale } from './messages';

/**
 * 글 본문을 HTML 문자열로 만듭니다. 변환기와 코드 색칠 도구가 브라우저로 가지 않습니다.
 * 본문 속 버튼은 `islands/markers.server.tsx`가 표시를 남기고 브라우저에서 연결합니다.
 *
 * @param input 본문과 화면 언어입니다.
 * @returns 완성된 본문 HTML입니다.
 */
export const renderMarkdown = async ({
  locale,
  markdown,
}: {
  locale: AppLocale;
  markdown: string | null;
}): Promise<string> => {
  const stream = await renderToReadableStream(
    <QueryClientProvider client={new QueryClient()}>
      <IntlProvider
        locale={locale}
        messages={messagesByLocale[locale] as never}
        timeZone="Asia/Seoul"
      >
        <MarkdownRenderer
          emptyText={messagesByLocale[locale].ArticleDetail.emptyContent}
          locale={locale}
          markdown={markdown}
        />
      </IntlProvider>
    </QueryClientProvider>,
  );

  await stream.allReady;

  const html = await new Response(stream).text();
  const images = markdown ? collectMarkdownImages(markdown) : [];
  if (images.length === 0) return html;

  // 이미지 설명에 `</script>`가 있어도 본문이 깨지지 않게 `<`를 바꿉니다.
  const json = JSON.stringify(images).replaceAll('<', '\\u003c');

  return `${html}<script type="application/json" data-island-images>${json}</script>`;
};
