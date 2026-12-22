import {
  redirect as routerRedirect,
  useLocation,
  useNavigate,
  useSearchParams as useRouterSearchParams,
} from 'react-router';

import { defaultLocale, isValidLocale, localeCookieName } from '@/i18n/routing';

export const useSearchParams = () => useRouterSearchParams()[0];
export const usePathname = () => useLocation().pathname;

/**
 * 언어가 빠진 공개 주소(`/resume`)에 언어를 붙입니다. 운영은 미들웨어가 서버에서 붙이는데,
 * 브라우저 안 이동은 서버를 거치지 않아 맞는 화면이 없습니다. 새로 불러오면 편집기의
 * "저장하지 않고 나갈까요" 확인이 막아서, Worker(`locale-request.ts`)와 같은 규칙으로 여기서 붙입니다.
 */
const withLocale = (href: string) => {
  const url = new URL(href, window.location.href);
  const [, first = ''] = url.pathname.split('/');
  if (url.origin !== window.location.origin || first === 'admin' || isValidLocale(first)) {
    return href;
  }

  const saved = document.cookie.match(new RegExp(`(?:^|;\\s*)${localeCookieName}=([^;]*)`))?.[1];
  const locale = saved && isValidLocale(saved) ? saved : defaultLocale;

  return `/${locale}${url.pathname === '/' ? '' : url.pathname}${url.search}${url.hash}`;
};

export const useRouter = () => {
  const navigate = useNavigate();

  return {
    push: (href: string) => void navigate(withLocale(href)),
    replace: (href: string) => void navigate(withLocale(href), { replace: true }),
    refresh: () => void navigate(0),
  };
};
export const redirect = (href: string): never => {
  throw routerRedirect(href);
};
export const notFound = (): never => {
  throw new Response(null, { status: 404 });
};
