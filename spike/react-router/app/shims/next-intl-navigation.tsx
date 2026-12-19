import type { ComponentProps } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useLocale } from 'use-intl';

import NextLink from './next-link';
import { redirect } from './next-navigation';

type NavigateOptions = { locale?: string; scroll?: boolean };

/** 주소 앞에 언어를 붙입니다. `localePrefix: 'always'`만 지원합니다. */
const withLocale = (href: string, locale: string) =>
  href.startsWith('/') ? `/${locale}${href === '/' ? '' : href.replace(/^\/(?=\?)/, '')}` : href;

export const createNavigation = (routing: { locales: readonly string[] }) => {
  const Link = ({
    href,
    locale,
    ...props
  }: ComponentProps<typeof NextLink> & { locale?: string }) => {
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
