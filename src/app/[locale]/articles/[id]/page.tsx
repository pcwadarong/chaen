import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import React from 'react';

import { getArticleStaticSeedParams } from '@/entities/article/api/detail/get-article-static-seed-params';
import type { AppLocale } from '@/i18n/routing';
import { resolvePublicContentPathSegment } from '@/shared/lib/content/public-content';
import { buildPathnameByLocale, resolveCanonicalLocale } from '@/shared/lib/seo/canonical';
import { buildLocaleAlternates, buildLocalizedPathname } from '@/shared/lib/seo/metadata';
import { buildContentOgImageUrl } from '@/shared/lib/seo/og-image';
import { buildAbsoluteSiteUrl } from '@/shared/lib/seo/site-url';
import {
  ArticleDetailPage,
  getArticleDetailArchivePageData,
  getArticleDetailRelatedArticlesData,
  getArticleDetailShellData,
  getArticleTagLabels,
} from '@/views/articles';

/**
 * 공개된 상세는 배포할 때 모두 만들고, 그 뒤에 발행한 것은 첫 요청 시 정적으로 생성합니다.
 */
export const generateStaticParams = async () => getArticleStaticSeedParams();

type ArticleDetailRouteProps = {
  params: Promise<{
    id: string;
    locale: string;
  }>;
};

/**
 * 아티클 상세 메타데이터를 생성합니다.
 */
export const generateMetadata = async ({ params }: ArticleDetailRouteProps): Promise<Metadata> => {
  const { id, locale } = await params;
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

/**
 * 아티클 상세 라우트 엔트리입니다.
 */
const ArticleDetailRoute = async ({ params }: ArticleDetailRouteProps) => {
  const { id, locale } = await params;
  const { item, resolvedLocale } = await getArticleDetailShellData({
    articleSlug: id,
    locale,
  });
  if (!item) notFound();

  /**
   * `effectiveLocale`는 content fallback이 발생하면 `resolvedLocale`을 우선 사용하고,
   * 그렇지 않으면 요청 `locale`을 그대로 유지합니다.
   */
  const effectiveLocale = resolvedLocale ?? locale;
  const initialArchivePagePromise = getArticleDetailArchivePageData({
    item,
    locale: effectiveLocale,
  });
  const relatedArticlesPromise = getArticleDetailRelatedArticlesData({
    articleId: item.id,
    locale: effectiveLocale,
  });
  const tagLabelsPromise = getArticleTagLabels({
    item,
    locale,
  });

  return (
    <ArticleDetailPage
      initialArchivePagePromise={initialArchivePagePromise}
      item={item}
      locale={locale as AppLocale}
      relatedArticlesPromise={relatedArticlesPromise}
      tagLabelsPromise={tagLabelsPromise}
    />
  );
};

export default ArticleDetailRoute;
