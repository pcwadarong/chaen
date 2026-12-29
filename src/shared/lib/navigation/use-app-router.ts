import { useNavigate } from 'react-router';

import { defaultLocale, isValidLocale, localeCookieName } from '@/i18n/routing';

/**
 * 언어가 빠진 공개 주소(`/resume`)에 언어를 붙입니다. 새로 열면 Worker(`locale-request.ts`)가 붙이는데,
 * 브라우저 안 이동은 서버를 거치지 않아 맞는 화면이 없습니다. 새로 불러오면 편집기의
 * "저장하지 않고 나갈까요" 확인이 막아서, Worker와 같은 규칙으로 여기서 붙입니다.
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

/**
 * 언어가 없는 관리자 화면에서 코드로 이동할 때 씁니다. 공개 화면에서는 `@/i18n/navigation`의 `useRouter`를 씁니다.
 */
export const useAppRouter = () => {
  const navigate = useNavigate();

  return {
    push: (href: string) => void navigate(withLocale(href)),
    replace: (href: string) => void navigate(withLocale(href), { replace: true }),
    refresh: () => void navigate(0),
  };
};
