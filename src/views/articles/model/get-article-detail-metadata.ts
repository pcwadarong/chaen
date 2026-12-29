import { getTranslations } from '@/i18n/get-translations';
import type { AppLocale } from '@/i18n/routing';
import { resolvePublicContentPathSegment } from '@/shared/lib/content/public-content';
import { buildPathnameByLocale, resolveCanonicalLocale } from '@/shared/lib/seo/canonical';
import type { PageMetadata } from '@/shared/lib/seo/metadata';
import { buildLocaleAlternates, buildLocalizedPathname } from '@/shared/lib/seo/metadata';
import { buildContentOgImageUrl } from '@/shared/lib/seo/og-image';
import { buildAbsoluteSiteUrl } from '@/shared/lib/seo/site-url';
import { getArticleDetailShellData } from '@/views/articles/model/get-article-detail-page-data';

type GetArticleDetailMetadataInput = {
  /** 주소에 적힌 slug입니다. */
  id: string;
  locale: string;
};

/**
 * 아티클 상세 메타데이터를 생성합니다.
 *
 * @param input.id 주소에 적힌 slug입니다.
 * @param input.locale 화면 언어입니다.
 * @returns 상세 화면의 메타데이터입니다. 글이 없으면 빈 값입니다.
 */
export const getArticleDetailMetadata = async ({
  id,
  locale,
}: GetArticleDetailMetadataInput): Promise<PageMetadata> => {
  const [resolvedArticle, t] = await Promise.all([
    getArticleDetailShellData({
      articleSlug: id,
      locale,
    }),
    getTranslations({ locale, namespace: 'ArticleDetail' }),
  ]);
  const { availableLocales, item, resolvedLocale } = resolvedArticle;

  if (!item) return {};

  const articlePathSegment = resolvePublicContentPathSegment(item);
  const canonicalLocale = resolveCanonicalLocale({
    requestedLocale: locale as AppLocale,
    resolvedLocale,
  });
  const articlePath = buildLocalizedPathname({
    locale: canonicalLocale,
    pathname: `/articles/${articlePathSegment}`,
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
                  pathname: `/articles/${articlePathSegment}`,
                }),
              ]),
            )
          : buildPathnameByLocale(candidateLocale =>
              buildLocalizedPathname({
                locale: candidateLocale,
                pathname: `/articles/${articlePathSegment}`,
              }),
            ),
    }),
    openGraph: {
      description: item.description ?? t('emptySummary'),
      images: [ogImageUrl],
      title: item.title,
      type: 'article',
      url: buildAbsoluteSiteUrl(articlePath),
    },
    twitter: {
      card: 'summary_large_image',
      description: item.description ?? t('emptySummary'),
      images: [ogImageUrl],
      title: item.title,
    },
  };
};
