import { collectMarkdownImages, MarkdownRenderer } from 'chaeditor/renderer';
import { renderToReadableStream } from 'react-dom/server';

import { resolveMarkdownAttachmentHref } from '@/features/edit-markdown-adapter';
import { messagesByLocale } from '@/i18n/messages';
import type { AppLocale } from '@/i18n/routing';

import { createIslandRenderers } from './islands/markers.server';

/**
 * 글 본문을 HTML 문자열로 만듭니다. 변환기와 코드 색칠 도구가 브라우저로 가지 않습니다.
 * 본문 속 버튼은 `islands/markers.server.tsx`가 표시를 남기고 브라우저에서 연결합니다.
 *
 * @param input 본문과 화면 언어입니다.
 * @returns 완성된 본문 HTML입니다.
 */
export const renderMarkdown = async ({
  emptyText,
  locale,
  markdown,
}: {
  emptyText?: string;
  locale: AppLocale;
  markdown: string | null;
}): Promise<string> => {
  const adapters = {
    imageViewerLabels: messagesByLocale[locale].ImageViewer,
    resolveAttachmentHref: resolveMarkdownAttachmentHref,
  };
  const stream = await renderToReadableStream(
    <MarkdownRenderer
      adapters={adapters}
      emptyText={emptyText}
      locale={locale}
      markdown={markdown}
      renderers={createIslandRenderers(adapters)}
    />,
  );

  await stream.allReady;

  const html = await new Response(stream).text();
  const images = markdown ? collectMarkdownImages(markdown) : [];
  if (images.length === 0) return html;

  // 이미지 설명에 `</script>`가 있어도 본문이 깨지지 않게 `<`를 바꿉니다.
  const json = JSON.stringify(images).replaceAll('<', '\\u003c');

  return `${html}<script type="application/json" data-island-images>${json}</script>`;
};
