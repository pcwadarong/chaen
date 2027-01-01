import { isbot } from 'isbot';
import { renderToReadableStream } from 'react-dom/server';
import { type EntryContext, type RouterContextProvider, ServerRouter } from 'react-router';
import assets from 'virtual:first-paint-assets';

import { locales } from '@/i18n/routing';

import { inlineFirstPaint } from './first-paint/first-paint';
import type { StyleRule } from './first-paint/split-stylesheet';
import { pageStateContext } from './html-cache';

let rules: StyleRule[] | undefined;

/**
 * 3D 마을이 처음 열리는 주소인지 봅니다. 글 화면은 스크롤하며 읽는 내용이 많고 전체 스타일이 바로 필요해,
 * 스타일시트를 기다렸다가 그립니다.
 */
const isVillage = ({ pathname, searchParams }: URL) =>
  locales.some(locale => pathname === `/${locale}` || pathname === `/${locale}/`) &&
  searchParams.get('reading') !== '1';

const handleRequest = async (
  request: Request,
  status: number,
  headers: Headers,
  context: EntryContext,
  loadContext: RouterContextProvider,
) => {
  let responseStatus = status;
  const body = await renderToReadableStream(<ServerRouter context={context} url={request.url} />, {
    onError(error) {
      // 응답을 보내기 시작한 뒤에는 상태 코드를 바꿀 수 없어서, 저장하지 말라는 표시도 남깁니다.
      responseStatus = 500;
      loadContext.get(pageStateContext).isComplete = false;
      console.error(error);
    },
    signal: request.signal,
  });

  if (isbot(request.headers.get('user-agent') ?? '')) await body.allReady;
  headers.set('Content-Type', 'text/html; charset=utf-8');
  if (assets && isVillage(new URL(request.url))) {
    // 쓰인 클래스를 모두 알아야 해서 다 그린 뒤에 보냅니다. 마을은 DB를 읽지 않아 기다릴 것이 없습니다.
    await body.allReady;
    rules ??= JSON.parse(assets.rules) as StyleRule[];
    const html = inlineFirstPaint(
      await new Response(body).text(),
      assets.href,
      rules,
      assets.villageModules,
    );

    return new Response(html, { headers, status: responseStatus });
  }

  return new Response(body, { headers, status: responseStatus });
};

export default handleRequest;
