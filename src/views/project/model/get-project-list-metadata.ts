import { getTranslations } from '@/i18n/get-translations';
import type { AppLocale } from '@/i18n/routing';
import type { PageMetadata } from '@/shared/lib/seo/metadata';
import { buildLocalizedPathname, seoDefaultLocale } from '@/shared/lib/seo/metadata';
import { buildDefaultOgImageUrl } from '@/shared/lib/seo/og-image';
import { buildAbsoluteSiteUrl } from '@/shared/lib/seo/site-url';

/**
 * 프로젝트 목록 메타데이터를 생성합니다.
 *
 * @param input.locale 화면 언어입니다.
 * @returns 목록 화면의 메타데이터입니다.
 */
export const getProjectListMetadata = async ({
  locale,
}: {
  locale: string;
}): Promise<PageMetadata> => {
  const t = await getTranslations({ locale, namespace: 'Project' });
  const isCanonicalLocale = locale === seoDefaultLocale;
  const projectPath = buildLocalizedPathname({
    locale: (isCanonicalLocale ? locale : seoDefaultLocale) as AppLocale,
    pathname: '/project',
  });
  const ogImageUrl = buildDefaultOgImageUrl();

  return {
    title: t('showcaseTitle'),
    description: t('showcaseDescription'),
    alternates: {
      canonical: buildAbsoluteSiteUrl(projectPath),
    },
    openGraph: {
      description: t('showcaseDescription'),
      images: [ogImageUrl],
      title: t('showcaseTitle'),
      type: 'website',
      url: buildAbsoluteSiteUrl(projectPath),
    },
    robots: isCanonicalLocale
      ? undefined
      : {
          follow: true,
          index: false,
        },
    twitter: {
      card: 'summary_large_image',
      description: t('showcaseDescription'),
      images: [ogImageUrl],
      title: t('showcaseTitle'),
    },
  };
};
