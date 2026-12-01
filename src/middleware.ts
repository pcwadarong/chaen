import { NextRequest, NextResponse } from 'next/server';
import createMiddleware from 'next-intl/middleware';

import { buildAdminPath } from '@/features/admin-session/model/admin-path';
import { isValidLocale, routing } from '@/i18n/routing';
import { updateSession } from '@/shared/lib/supabase/middleware';

const handleI18nRouting = createMiddleware(routing);

/**
 * 언어가 없는 주소의 이동 규칙을 `src/app/page.tsx`와 같게 맞춥니다.
 * next-intl은 저장된 언어가 없으면 브라우저 언어를 따르므로, 그 헤더를 뺀 요청을 넘깁니다.
 *
 * @param request - 브라우저가 보낸 요청입니다.
 * @returns 저장된 언어, 없으면 기본 언어로 이동하게 만드는 요청입니다.
 */
const createRequestWithoutBrowserLocale = (request: NextRequest): NextRequest => {
  const headers = new Headers(request.headers);
  headers.delete('accept-language');

  return new NextRequest(request.url, { headers, method: request.method });
};

/**
 * locale 라우팅과 Supabase 세션 갱신을 순서대로 처리합니다.
 */
export const middleware = async (request: NextRequest) => {
  const { pathname } = request.nextUrl;
  const [, localeSegment = ''] = pathname.split('/');
  const isLocalizedAdminRoute =
    pathname === `/${localeSegment}/admin` || pathname.startsWith(`/${localeSegment}/admin/`);
  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');

  if (isAdminRoute) {
    return updateSession(request, NextResponse.next());
  }

  if (isValidLocale(localeSegment) && isLocalizedAdminRoute) {
    const redirectedUrl = request.nextUrl.clone();
    redirectedUrl.pathname = buildAdminPath({}) + pathname.slice(`/${localeSegment}/admin`.length);

    const redirectResponse = NextResponse.redirect(redirectedUrl);

    return redirectResponse;
  }

  const response = handleI18nRouting(
    isValidLocale(localeSegment) ? request : createRequestWithoutBrowserLocale(request),
  );

  return updateSession(request, response);
};

/**
 * 점이 있는 경로는 파일로 보고 모두 뺍니다. 확장자를 나열하면 새 형식의 파일이 언어 주소로 옮겨집니다.
 * 글, 프로젝트, 태그 주소(slug)에는 점을 쓸 수 없어 페이지와 겹치지 않습니다.
 */
export const config = {
  matcher: ['/((?!api|_next/static|_next/image|.*\\..*).*)'],
};
