import { getTranslations } from '@/i18n/get-translations';
import { type AppLocale, locales } from '@/i18n/routing';
import type { PageMetadata } from '@/shared/lib/seo/metadata';
import { buildLocaleAlternates, buildLocalizedPathname } from '@/shared/lib/seo/metadata';
import { buildDefaultOgImageUrl } from '@/shared/lib/seo/og-image';
import { buildAbsoluteSiteUrl } from '@/shared/lib/seo/site-url';

/**
 * 홈의 제목, 설명, 언어별 주소를 만듭니다.
 *
 * @param input.locale 화면 언어입니다.
 * @returns 홈의 메타데이터입니다.
 */
export const getHomeMetadata = async ({ locale }: { locale: string }): Promise<PageMetadata> => {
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
