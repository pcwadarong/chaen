import { createRequestHandler, RouterContextProvider } from 'react-router';

import { locales } from '@/i18n/routing';
import { hasAuthSessionCookie } from '@/shared/lib/auth/auth-cookie';
import { readPublicCacheVersion } from '@/shared/lib/cache/public-cache-version';
import { runWithRequestMemo } from '@/shared/lib/cache/request-cache';
import { runWithRequest } from '@/shared/lib/http/request-context';

import { pageStateContext } from '../app/html-cache';
import { redirectLocalizedAdmin, redirectToLocale, rememberLocale } from '../app/locale-request';

type WorkerContext = { waitUntil(promise: Promise<unknown>): void };

const loadBuild = () => import('virtual:react-router/server-build');
const handleRequest = createRequestHandler(loadBuild, import.meta.env.MODE);

const render = async (request: Request) => {
  const pageState = { isComplete: true };
  const context = new RouterContextProvider();
  context.set(pageStateContext, pageState);
  const response = await runWithRequest(request, () =>
    runWithRequestMemo(() => handleRequest(request, context)),
  );

  return { pageState, response };
};

/** 저장한 HTML이든 새로 만든 HTML이든 방문자의 브라우저에는 남기지 않습니다. */
const toVisitor = (request: Request, response: Response, cacheStatus: string) => {
  const result = new Response(response.body, response);
  if (result.headers.get('Cache-Control')?.includes('s-maxage')) {
    result.headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
  }
  result.headers.set('X-Spike-Cache', cacheStatus);
  rememberLocale(request, result);

  return result;
};

/** 공개 화면은 완성된 HTML을 한 시간 캐시합니다. 지금 사이트의 `revalidate: 3600`과 같은 주기입니다. */
const handleDocument = async (request: Request, ctx: WorkerContext) => {
  // 로그인한 사람에게 저장된 화면을 주거나, 그 사람의 화면을 저장하면 안 됩니다.
  const canUseCache =
    !import.meta.env.DEV && !hasAuthSessionCookie(request.headers.get('Cookie') ?? '');
  if (!canUseCache) return toVisitor(request, (await render(request)).response, 'BYPASS');

  // 마을과 글로 보는 홈은 배포된 문구와 에셋만 쓰므로 D1에서 글의 세대 번호를 읽지 않습니다.
  const { pathname } = new URL(request.url);
  const isHome = locales.some(locale => pathname === `/${locale}` || pathname === `/${locale}/`);
  const version = isHome
    ? 'home'
    : await readPublicCacheVersion().catch(error => {
        console.error('[html-cache] 세대 번호를 읽지 못했습니다.', error);
        return null;
      });
  if (version === null) return toVisitor(request, (await render(request)).response, 'BYPASS');

  // 배포마다 캐시를 나눕니다. 나누지 않으면 옛 HTML이 사라진 JS를 찾고, 서버에서만 바뀐 문구도 늦게 보입니다.
  // 홈 외에는 글을 고치면 세대 번호가 올라 모든 데이터센터가 새 이름의 빈 캐시를 보게 됩니다.
  const cache = await caches.open(`html-${__BUILD_ID__}-${version}`);
  const cached = await cache.match(request);
  if (cached) return toVisitor(request, cached, 'HIT');

  const { pageState, response } = await render(request);
  // 쿠키를 심는 응답을 저장하면 다른 방문자에게 그 쿠키가 갑니다.
  if (
    response.status !== 200 ||
    response.headers.has('Set-Cookie') ||
    !response.headers.get('Cache-Control')?.includes('s-maxage')
  ) {
    return toVisitor(request, response, 'BYPASS');
  }

  const copy = response.clone();
  const store = async () => {
    // 늦게 오는 부분까지 다 받아야 빠진 내용이 있는지 알 수 있습니다.
    const html = await copy.arrayBuffer();
    if (pageState.isComplete) await cache.put(request, new Response(html, copy));
  };
  ctx.waitUntil(store().catch(error => console.error('[html-cache] 저장하지 못했습니다.', error)));

  return toVisitor(request, response, 'MISS');
};

export default {
  async fetch(request, _env, ctx) {
    // `__manifest`는 React Router가 다음 화면의 파일 목록을 받는 주소입니다.
    const isPage =
      ['GET', 'HEAD'].includes(request.method) &&
      !/^\/(api|_action|__manifest)(\/|$)/.test(new URL(request.url).pathname);
    if (!isPage) return (await render(request)).response;
    const adminRedirect = redirectLocalizedAdmin(request);
    if (adminRedirect) return adminRedirect;
    // 관리자 화면은 언어 주소가 없고, 로그인한 사람의 화면이라 저장하지 않습니다.
    if (/^\/admin(\/|$)/.test(new URL(request.url).pathname)) {
      return toVisitor(request, (await render(request)).response, 'BYPASS');
    }

    return (
      redirectToLocale(request) ??
      (request.method === 'GET'
        ? handleDocument(request, ctx)
        : toVisitor(request, (await render(request)).response, 'BYPASS'))
    );
  },
} satisfies {
  fetch: (request: Request, env: unknown, ctx: WorkerContext) => Promise<Response>;
};
