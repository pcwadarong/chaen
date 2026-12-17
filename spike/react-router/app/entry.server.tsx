import { isbot } from 'isbot';
import { renderToReadableStream } from 'react-dom/server';
import { type EntryContext, type RouterContextProvider, ServerRouter } from 'react-router';

import { pageStateContext } from './html-cache';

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

  return new Response(body, { headers, status: responseStatus });
};

export default handleRequest;
