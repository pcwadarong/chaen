import { createRequestHandler } from 'react-router';

import { runWithRequestMemo } from '../app/shims/next-cache';

const loadBuild = () => import('virtual:react-router/server-build');
const handleRequest = createRequestHandler(loadBuild, import.meta.env.MODE);
const handler = (request: Request) => runWithRequestMemo(() => handleRequest(request));

const HTML_CACHE_CONTROL = 'public, max-age=3600';

/** 공개 화면은 완성된 HTML을 한 시간 캐시합니다. 지금 사이트의 `revalidate: 3600`과 같은 주기입니다. */
export default {
  async fetch(request, _env, ctx) {
    const isDocument =
      request.method === 'GET' && !new URL(request.url).pathname.match(/^\/(api|_action)\b/);
    if (!isDocument) return handler(request);

    // 배포하면 JS 파일 이름이 바뀝니다. 캐시를 버전별로 나누지 않으면 옛 HTML이 사라진 JS를 찾습니다.
    const { assets } = await loadBuild();
    const cache = await caches.open(`html-${assets.version}`);
    const cached = await cache.match(request);
    if (cached) {
      const hit = new Response(cached.body, cached);
      hit.headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
      hit.headers.set('X-Spike-Cache', 'HIT');

      return hit;
    }

    const response = await handler(request);
    // 방명록처럼 화면이 직접 캐시 규칙을 정했으면 저장하지 않습니다.
    if (response.status === 200 && !response.headers.has('Cache-Control')) {
      const stored = new Response(response.clone().body, response);
      stored.headers.set('Cache-Control', HTML_CACHE_CONTROL);
      ctx.waitUntil(cache.put(request, stored));
    }
    response.headers.set('X-Spike-Cache', 'MISS');

    return response;
  },
} satisfies {
  fetch: (
    request: Request,
    env: unknown,
    ctx: { waitUntil(p: Promise<unknown>): void },
  ) => Promise<Response>;
};
