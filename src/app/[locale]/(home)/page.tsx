import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import React from 'react';

import { type AppLocale, locales } from '@/i18n/routing';
import { buildLocaleAlternates, buildLocalizedPathname } from '@/shared/lib/seo/metadata';
import { buildDefaultOgImageUrl } from '@/shared/lib/seo/og-image';
import { buildAbsoluteSiteUrl } from '@/shared/lib/seo/site-url';
import { getHomePageData, HomePage } from '@/views/home';

type HomeRouteProps = {
  params: Promise<{
    locale: string;
  }>;
};

/**
 * 빌드 때 사진 조회가 실패해 빈 목록이 박혀도 한 시간 안에 다시 만들어지게 합니다.
 * 갤러리에서 사진을 바꾸면 `manage-gallery-actions`가 그 자리에서 다시 만들게 합니다.
 */
export const revalidate = 3600;

/**
 * 홈 메타데이터를 생성합니다.
 */
export const generateMetadata = async ({ params }: HomeRouteProps): Promise<Metadata> => {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'Home' });
  const homePath = buildLocalizedPathname({
    locale: locale as AppLocale,
  });
  const ogImageUrl = buildDefaultOgImageUrl();

  return {
    title: t('eyebrow'),
    description: t('description'),
    alternates: buildLocaleAlternates({
      canonicalLocale: locale as AppLocale,
      pathnameByLocale: Object.fromEntries(
        locales.map(candidateLocale => [
          candidateLocale,
          buildLocalizedPathname({ locale: candidateLocale }),
        ]),
      ) as Partial<Record<AppLocale, string>>,
    }),
    openGraph: {
      description: t('description'),
      images: [ogImageUrl],
      title: t('eyebrow'),
      type: 'website',
      url: buildAbsoluteSiteUrl(homePath),
    },
    twitter: {
      card: 'summary_large_image',
      description: t('description'),
      images: [ogImageUrl],
      title: t('eyebrow'),
    },
  };
};

/** 홈 페이지 엔트리입니다. */
const HomeRoute = async ({ params }: HomeRouteProps) => {
  const { locale } = await params;
  const pageData = getHomePageData({ locale });

  return <HomePage {...pageData} />;
};

export default HomeRoute;
