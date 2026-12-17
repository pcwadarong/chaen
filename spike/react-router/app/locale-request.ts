import { defaultLocale, isValidLocale, localeCookieName } from '@/i18n/routing';

const getSavedLocale = (request: Request) =>
  request.headers.get('Cookie')?.match(new RegExp(`(?:^|;\\s*)${localeCookieName}=([^;]*)`))?.[1];

const getPathLocale = (request: Request) => new URL(request.url).pathname.split('/')[1];

/**
 * 언어가 없는 주소를 마지막에 본 언어로, 없으면 기본 언어로 보냅니다.
 * 운영의 `src/middleware.ts`와 같은 규칙입니다. 점이 있는 주소는 파일로 봅니다.
 *
 * @returns 보낼 필요가 없으면 `null`입니다.
 */
export const redirectToLocale = (request: Request): Response | null => {
  const { pathname, search } = new URL(request.url);
  if (isValidLocale(getPathLocale(request)) || pathname.includes('.')) return null;

  const saved = getSavedLocale(request);
  const locale = saved && isValidLocale(saved) ? saved : defaultLocale;

  return new Response(null, {
    headers: {
      'Cache-Control': 'private, no-cache',
      Location: `/${locale}${pathname === '/' ? '' : pathname}${search}`,
    },
    status: 307,
  });
};

/** 지금 본 언어를 기억하게 합니다. 저장할 HTML이 아니라 방문자에게 보낼 응답에만 붙여야 합니다. */
export const rememberLocale = (request: Request, response: Response) => {
  const locale = getPathLocale(request);
  if (!isValidLocale(locale) || getSavedLocale(request) === locale) return;

  response.headers.append(
    'Set-Cookie',
    `${localeCookieName}=${locale}; Path=/; Max-Age=31536000; SameSite=lax`,
  );
};
