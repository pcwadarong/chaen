import React, { type ComponentProps } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useLocale } from 'use-intl';

import { isValidLocale } from '@/i18n/routing';
import { AppLink } from '@/shared/ui/app-link/app-link';

type NavigateOptions = { locale?: string; scroll?: boolean; viewTransition?: boolean };

/** 링크가 받는 주소 모양입니다. 객체는 갤러리의 `{ pathname, query: { reading: '1' } }`처럼 씁니다. */
type Href = string | { pathname: string; query?: Record<string, string> };

/** 객체 주소를 문자열로 바꿉니다. */
const toHrefString = (href: Href) => {
  if (typeof href === 'string') return href;
  const search = new URLSearchParams(href.query).toString();

  return search ? `${href.pathname}?${search}` : href.pathname;
};

/** 주소 앞에 언어를 붙입니다. */
const withLocale = (input: Href, locale: string) => {
  const href = toHrefString(input);

  return href.startsWith('/')
    ? `/${locale}${href === '/' ? '' : href.replace(/^\/(?=\?)/, '')}`
    : href;
};

type LinkProps = Omit<ComponentProps<typeof AppLink>, 'href'> & { href: Href; locale?: string };

/** 지금 언어(또는 `locale`)를 주소 앞에 붙이는 링크입니다. 공개 화면끼리는 이 링크를 씁니다. */
export const Link = ({ href, locale, ...props }: LinkProps) => {
  const currentLocale = useLocale();

  return <AppLink {...props} href={withLocale(href, locale ?? currentLocale)} />;
};

/** 언어를 뺀 지금 주소입니다. `/ko/articles`면 `/articles`입니다. */
export const usePathname = () => {
  const { pathname } = useLocation();
  const [, first, ...rest] = pathname.split('/');

  return first && isValidLocale(first) ? `/${rest.join('/')}` : pathname;
};

/** 코드로 화면을 옮깁니다. 주소 앞에 지금 언어(또는 `locale`)를 붙입니다. */
export const useRouter = () => {
  const navigate = useNavigate();
  const currentLocale = useLocale();
  const go = (href: Href, replace: boolean, options?: NavigateOptions) =>
    void navigate(withLocale(href, options?.locale ?? currentLocale), {
      preventScrollReset: options?.scroll === false,
      replace,
      viewTransition: options?.viewTransition,
    });

  return {
    back: () => void navigate(-1),
    push: (href: Href, options?: NavigateOptions) => go(href, false, options),
    refresh: () => void navigate(0),
    replace: (href: Href, options?: NavigateOptions) => go(href, true, options),
  };
};
