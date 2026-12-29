import { getTranslations } from '@/i18n/get-translations';
import type { AppLocale } from '@/i18n/routing';
import { resolvePublicContentPathSegment } from '@/shared/lib/content/public-content';
import { buildPathnameByLocale, resolveCanonicalLocale } from '@/shared/lib/seo/canonical';
import type { PageMetadata } from '@/shared/lib/seo/metadata';
import { buildLocaleAlternates, buildLocalizedPathname } from '@/shared/lib/seo/metadata';
import { buildContentOgImageUrl } from '@/shared/lib/seo/og-image';
import { buildAbsoluteSiteUrl } from '@/shared/lib/seo/site-url';
import { getProjectDetailShellData } from '@/views/project/model/get-project-detail-page-data';

type GetProjectDetailMetadataInput = {
  /** 주소에 적힌 slug입니다. */
  id: string;
  locale: string;
};

/**
 * 프로젝트 상세 메타데이터를 생성합니다.
 *
 * @param input.id 주소에 적힌 slug입니다.
 * @param input.locale 화면 언어입니다.
 * @returns 상세 화면의 메타데이터입니다. 글이 없으면 빈 값입니다.
 */
export const getProjectDetailMetadata = async ({
  id,
  locale,
}: GetProjectDetailMetadataInput): Promise<PageMetadata> => {
  const [resolvedProject, t] = await Promise.all([
    getProjectDetailShellData({
      locale,
      projectSlug: id,
    }),
    getTranslations({ locale, namespace: 'ProjectDetail' }),
  ]);
  const { availableLocales, item, resolvedLocale } = resolvedProject;

  if (!item) return {};

  const projectPathSegment = resolvePublicContentPathSegment(item);
  const canonicalLocale = resolveCanonicalLocale({
    requestedLocale: locale as AppLocale,
    resolvedLocale,
  });
  const projectPath = buildLocalizedPathname({
    locale: canonicalLocale,
    pathname: `/project/${projectPathSegment}`,
  });
  const ogImageUrl = buildContentOgImageUrl(item.thumbnail_url);

  return {
    title: item.title,
    description: item.description ?? t('emptySummary'),
    alternates: buildLocaleAlternates({
      canonicalLocale,
      pathnameByLocale:
        availableLocales.length > 0
          ? Object.fromEntries(
              availableLocales.map(candidateLocale => [
                candidateLocale,
                buildLocalizedPathname({
                  locale: candidateLocale,
                  pathname: `/project/${projectPathSegment}`,
                }),
              ]),
            )
          : buildPathnameByLocale(candidateLocale =>
              buildLocalizedPathname({
                locale: candidateLocale,
                pathname: `/project/${projectPathSegment}`,
              }),
            ),
    }),
    openGraph: {
      description: item.description ?? t('emptySummary'),
      images: [ogImageUrl],
      title: item.title,
      type: 'website',
      url: buildAbsoluteSiteUrl(projectPath),
    },
    twitter: {
      card: 'summary_large_image',
      description: item.description ?? t('emptySummary'),
      images: [ogImageUrl],
      title: item.title,
    },
  };
};
