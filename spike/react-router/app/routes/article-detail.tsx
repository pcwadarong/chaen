import { Suspense } from 'react';
import { Await, data } from 'react-router';
import { useTranslations } from 'use-intl';

import { getArticleDetailArchivePageAction } from '@/features/browse-article-archive/api/get-article-archive-page';
import { messagesByLocale } from '@/i18n/messages';
import type { AppLocale } from '@/i18n/routing';
import {
  resolvePublicContentPathSegment,
  resolvePublicContentPublishedAt,
} from '@/shared/lib/content/public-content';
import { buildLocalizedPathname } from '@/shared/lib/seo/metadata';
import { buildArticleJsonLd, buildBreadcrumbJsonLd } from '@/shared/lib/seo/structured-data';
import { JsonLd } from '@/shared/ui/seo/JsonLd';
import { getArticleDetailMetadata } from '@/views/articles/model/get-article-detail-metadata';
import {
  getArticleDetailArchivePageData,
  getArticleDetailRelatedArticlesData,
  getArticleDetailShellData,
  getArticleTagLabels,
} from '@/views/articles/model/get-article-detail-page-data';
import { ArticleDetailError } from '@/views/articles/ui/article-detail-error';
import { ArticleDetailNotFound } from '@/views/articles/ui/article-detail-not-found';
import { DetailArchiveFeed } from '@/widgets/detail-page/archive/feed';
import { ArticleDetail } from '@/widgets/detail-page/ui/article-detail';
import { DetailArchiveSidebarSkeleton } from '@/widgets/detail-page/ui/detail-page-section-skeletons';

import { ArticleBody } from '../article-body';
import { createDetailErrorBoundary } from '../detail-error-boundary';
import { pageStateContext, publicHtmlHeaders } from '../html-cache';
import { toMeta } from '../seo';
import { getBodyHtml } from '../stored-body.server';
import { withDeadline } from '../with-deadline';

import type { Route } from './+types/article-detail';

export const headers = publicHtmlHeaders;

export const loader = async ({ context, params }: Route.LoaderArgs) => {
  const locale = params.locale as AppLocale;
  const [{ item, resolvedLocale }, metadata] = await Promise.all([
    getArticleDetailShellData({ articleSlug: params.id, locale }),
    getArticleDetailMetadata(params),
  ]);

  if (!item?.publish_at) throw data(null, { status: 404 });

  const copy = messagesByLocale[locale];
  const effectiveLocale = resolvedLocale ?? locale;
  const pathSegment = resolvePublicContentPathSegment(item);
  const pathFor = (candidate: AppLocale) =>
    buildLocalizedPathname({ locale: candidate, pathname: `/articles/${pathSegment}` });
  const description = item.description ?? copy.ArticleDetail.emptySummary;
  const itemWithoutBody = { ...item, content: null };
  // 본문보다 늦어도 되는 목록은 기다리지 않고 흘려보냅니다.
  const markIncomplete = () => {
    context.get(pageStateContext).isComplete = false;
  };
  const archivePage = withDeadline(
    getArticleDetailArchivePageData({ item, locale: effectiveLocale }),
    { items: [itemWithoutBody], nextCursor: null },
    markIncomplete,
  );
  const relatedArticles = withDeadline(
    getArticleDetailRelatedArticlesData({ articleId: item.id, locale: effectiveLocale }),
    [],
    markIncomplete,
  );
  const [contentHtml, tagLabels] = await Promise.all([
    getBodyHtml({
      emptyText: copy.ArticleDetail.emptyContent,
      locale,
      markdown: item.content,
    }),
    getArticleTagLabels({ item, locale }),
  ]);

  return {
    archivePage,
    contentHtml,
    item: itemWithoutBody,
    jsonLd: [
      buildBreadcrumbJsonLd([
        { name: copy.Navigation.home, path: buildLocalizedPathname({ locale }) },
        {
          name: copy.Navigation.articles,
          path: buildLocalizedPathname({ locale, pathname: '/articles' }),
        },
        { name: item.title, path: pathFor(locale) },
      ]),
      buildArticleJsonLd({
        description,
        locale,
        path: pathFor(locale),
        publishedAt: resolvePublicContentPublishedAt(item),
        tags: item.tags ?? [],
        thumbnailUrl: item.thumbnail_url,
        title: item.title,
        updatedAt: item.updated_at,
      }),
    ],
    pathSegment,
    relatedArticles,
    meta: toMeta(metadata),
    tagLabels,
  };
};

export const meta = ({ loaderData }: Route.MetaArgs) => loaderData?.meta ?? toMeta();

/** 글 페이지의 검색 정보와 아카이브를 준비하고 연구실과 같은 상세 본문을 보여 줍니다. */
const ArticleDetailRoute = ({ loaderData, params }: Route.ComponentProps) => {
  const { archivePage, contentHtml, item, jsonLd, pathSegment, relatedArticles, tagLabels } =
    loaderData;
  const locale = params.locale as AppLocale;
  const articlesT = useTranslations('Articles');
  const detailUi = useTranslations('DetailUi');

  return (
    <>
      <JsonLd data={jsonLd} />
      <ArticleDetail
        item={item}
        locale={locale}
        relatedArticles={relatedArticles}
        tagLabels={tagLabels}
        sidebarContent={
          <Suspense fallback={<DetailArchiveSidebarSkeleton />}>
            <Await resolve={archivePage}>
              {initialPage => (
                <DetailArchiveFeed
                  activeItemViewportOffsetRatio={0.25}
                  currentItem={item}
                  emptyText={detailUi('emptyArchive')}
                  hrefBasePath="/articles"
                  initialPage={initialPage}
                  loadErrorText={articlesT('loadError')}
                  loadMoreEndText={articlesT('loadMoreEnd')}
                  loadPageAction={getArticleDetailArchivePageAction}
                  loadingText={articlesT('loading')}
                  locale={locale}
                  pinCurrentItemToTop={false}
                  retryText={articlesT('retry')}
                  selectedPathSegment={pathSegment}
                />
              )}
            </Await>
          </Suspense>
        }
      >
        <ArticleBody html={contentHtml} />
      </ArticleDetail>
    </>
  );
};

export const ErrorBoundary = createDetailErrorBoundary(ArticleDetailNotFound, ArticleDetailError);

export default ArticleDetailRoute;
