import { type AppLocale, defaultLocale, locales } from '@/i18n/routing';
import { buildAbsoluteSiteUrl } from '@/shared/lib/seo/site-url';

/** 화면마다 `<head>`에 넣는 정보입니다. 사이트 앱의 `seo.ts`가 태그로 바꿉니다. 여기 없는 항목은 태그가 되지 않습니다. */
export type PageMetadata = {
  alternates?: { canonical?: string; languages?: Record<string, string> };
  description?: string | null;
  openGraph?: {
    description: string;
    images: string[];
    title: string;
    type: 'article' | 'profile' | 'website';
    url: string;
  };
  pagination?: { next: string | null; previous: string | null };
  robots?: { follow: boolean; index: boolean };
  title?: string;
  twitter?: {
    card: 'summary_large_image';
    description: string;
    images: string[];
    title: string;
  };
};

/**
 * SEO canonical 및 x-default 계산에 사용하는 기준 locale입니다.
 */
export const seoDefaultLocale: AppLocale = defaultLocale;

type BuildLocaleAlternatesInput = {
  canonicalLocale: AppLocale;
  pathnameByLocale: Partial<Record<AppLocale, string>>;
};

/**
 * locale별 절대 alternate URL 맵을 생성합니다.
 */
export const buildLocaleAlternates = ({
  canonicalLocale,
  pathnameByLocale,
}: BuildLocaleAlternatesInput): NonNullable<PageMetadata['alternates']> => {
  const languages = Object.fromEntries(
    locales.flatMap(locale => {
      const pathname = pathnameByLocale[locale];

      return pathname ? [[locale, buildAbsoluteSiteUrl(pathname)]] : [];
    }),
  ) as Record<string, string>;
  const canonicalPathname = pathnameByLocale[canonicalLocale] ?? `/${canonicalLocale}`;
  const xDefaultPathname =
    pathnameByLocale[seoDefaultLocale] ?? pathnameByLocale[canonicalLocale] ?? canonicalPathname;

  return {
    canonical: buildAbsoluteSiteUrl(canonicalPathname),
    languages: {
      ...languages,
      'x-default': buildAbsoluteSiteUrl(xDefaultPathname),
    },
  };
};

type BuildLocalizedPathnameInput = {
  locale: AppLocale;
  pathname?: string;
};

/**
 * locale prefix가 포함된 경로를 생성합니다.
 */
export const buildLocalizedPathname = ({
  locale,
  pathname = '/',
}: BuildLocalizedPathnameInput): string => {
  const normalizedPathname = pathname === '/' ? '' : pathname;

  return `/${locale}${normalizedPathname}`;
};
