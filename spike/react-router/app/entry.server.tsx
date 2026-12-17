import { isbot } from 'isbot';
import { renderToReadableStream } from 'react-dom/server';
import { type EntryContext, ServerRouter } from 'react-router';

const handleRequest = async (
  request: Request,
  status: number,
  headers: Headers,
  context: EntryContext,
) => {
  let responseStatus = status;
  const body = await renderToReadableStream(<ServerRouter context={context} url={request.url} />, {
    onError(error) {
      responseStatus = 500;
      console.error(error);
    },
    signal: request.signal,
  });

  if (isbot(request.headers.get('user-agent') ?? '')) await body.allReady;
  headers.set('Content-Type', 'text/html; charset=utf-8');

  return new Response(body, { headers, status: responseStatus });
};

export default handleRequest;
