import type { ComponentProps } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useLocale } from 'use-intl';

import NextLink from './next-link';
import { redirect } from './next-navigation';

type NavigateOptions = { locale?: string; scroll?: boolean };

/** next-intl이 받는 주소 모양입니다. 객체는 갤러리의 `{ pathname, query: { reading: '1' } }`처럼 씁니다. */
type Href = string | { pathname: string; query?: Record<string, string> };

/** 객체 주소를 문자열로 바꿉니다. */
const toHrefString = (href: Href) => {
  if (typeof href === 'string') return href;
  const search = new URLSearchParams(href.query).toString();

  return search ? `${href.pathname}?${search}` : href.pathname;
};

/** 주소 앞에 언어를 붙입니다. `localePrefix: 'always'`만 지원합니다. */
const withLocale = (input: Href, locale: string) => {
  const href = toHrefString(input);

  return href.startsWith('/')
    ? `/${locale}${href === '/' ? '' : href.replace(/^\/(?=\?)/, '')}`
    : href;
};

export const createNavigation = (routing: { locales: readonly string[] }) => {
  const Link = ({
    href,
    locale,
    ...props
  }: Omit<ComponentProps<typeof NextLink>, 'href'> & { href: Href; locale?: string }) => {
    const currentLocale = useLocale();

    return <NextLink {...props} href={withLocale(href, locale ?? currentLocale)} />;
  };

  const usePathname = () => {
    const { pathname } = useLocation();
    const [, first, ...rest] = pathname.split('/');

    return first && routing.locales.includes(first) ? `/${rest.join('/')}` : pathname;
  };

  const useRouter = () => {
    const navigate = useNavigate();
    const currentLocale = useLocale();
    const go = (href: string, replace: boolean, options?: NavigateOptions) =>
      void navigate(withLocale(href, options?.locale ?? currentLocale), {
        preventScrollReset: options?.scroll === false,
        replace,
      });

    return {
      back: () => void navigate(-1),
      push: (href: string, options?: NavigateOptions) => go(href, false, options),
      refresh: () => void navigate(0),
      replace: (href: string, options?: NavigateOptions) => go(href, true, options),
    };
  };

  return {
    Link,
    getPathname: ({ href, locale }: { href: string; locale: string }) => withLocale(href, locale),
    redirect: ({ href, locale }: { href: string; locale: string }) =>
      redirect(withLocale(href, locale)),
    usePathname,
    useRouter,
  };
};
