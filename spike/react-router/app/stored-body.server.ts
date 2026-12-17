import { env, waitUntil } from 'cloudflare:workers';

import type { AppLocale } from '@/i18n/routing';

import { renderMarkdown } from './render-markdown.server';

const KEEP_SECONDS = 90 * 24 * 60 * 60;
const EDGE_CACHE_SECONDS = 60 * 60;

const digest = async (text: string) => {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));

  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
};

/**
 * 저장해 둔 본문 HTML을 읽고, 없으면 만들어 저장합니다.
 *
 * 이름에 본문 내용과 변환 코드의 해시가 들어갑니다. 글이나 변환 코드가 바뀌면 이름이 달라져서
 * 옛 HTML을 지우지 않아도 다시 쓰이지 않습니다.
 */
export const getBodyHtml = async (input: {
  emptyText?: string;
  locale: AppLocale;
  markdown: string | null;
}): Promise<string> => {
  // 빈 본문은 화면마다 안내 문구가 달라서 저장하지 않습니다.
  if (!input.markdown) return renderMarkdown(input);

  const key = `body/${__BODY_VERSION__}/${input.locale}/${await digest(input.markdown)}`;
  // 저장소가 잠시 응답하지 않아도 글은 보여야 하므로 직접 만드는 쪽으로 넘어갑니다.
  const stored = await env.ARTICLE_BODY.get(key, { cacheTtl: EDGE_CACHE_SECONDS }).catch(error => {
    console.error('[article-body] 저장된 본문을 읽지 못했습니다.', error);

    return null;
  });
  if (stored !== null) return stored;

  const html = await renderMarkdown(input);
  waitUntil(
    env.ARTICLE_BODY.put(key, html, { expirationTtl: KEEP_SECONDS }).catch(error =>
      console.error('[article-body] 본문을 저장하지 못했습니다.', error),
    ),
  );

  return html;
};
