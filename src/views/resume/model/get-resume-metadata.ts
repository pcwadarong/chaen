import { type AppLocale, isValidLocale, locales } from '@/i18n/routing';
import type { PageMetadata } from '@/shared/lib/seo/metadata';
import { buildLocaleAlternates, buildLocalizedPathname } from '@/shared/lib/seo/metadata';
import { buildDefaultOgImageUrl } from '@/shared/lib/seo/og-image';
import { buildAbsoluteSiteUrl } from '@/shared/lib/seo/site-url';
import { getResumePageData } from '@/views/resume/model/get-resume-page-data';

/**
 * 이력서 페이지 메타데이터를 생성합니다.
 *
 * @param input.locale 화면 언어입니다.
 * @returns 이력서 화면의 메타데이터입니다.
 */
export const getResumeMetadata = async ({ locale }: { locale: string }): Promise<PageMetadata> => {
  const pageData = await getResumePageData({ locale });
  const canonicalLocale = isValidLocale(pageData.content.locale)
    ? pageData.content.locale
    : (locale as AppLocale);
  const resumePath = buildLocalizedPathname({
    locale: canonicalLocale,
    pathname: '/resume',
  });
  const ogImageUrl = buildDefaultOgImageUrl();
  const alternates =
    canonicalLocale === locale
      ? buildLocaleAlternates({
          canonicalLocale,
          pathnameByLocale: Object.fromEntries(
            locales.map(candidateLocale => [
              candidateLocale,
              buildLocalizedPathname({
                locale: candidateLocale,
                pathname: '/resume',
              }),
            ]),
          ) as Partial<Record<AppLocale, string>>,
        })
      : {
          canonical: buildAbsoluteSiteUrl(resumePath),
        };

  return {
    title: pageData.content.title,
    description: pageData.content.description,
    alternates,
    openGraph: {
      description: pageData.content.description,
      images: [ogImageUrl],
      title: pageData.content.title,
      type: 'profile',
      url: buildAbsoluteSiteUrl(resumePath),
    },
    twitter: {
      card: 'summary_large_image',
      description: pageData.content.description,
      images: [ogImageUrl],
      title: pageData.content.title,
    },
  };
};
