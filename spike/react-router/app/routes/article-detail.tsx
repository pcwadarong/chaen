import { Suspense } from 'react';
import { Await, data } from 'react-router';
import { css } from 'styled-system/css';
import { useTranslations } from 'use-intl';

import { ArticleListItem } from '@/entities/article/ui/article-list-item';
import { getArticleDetailArchivePageAction } from '@/features/browse-article-archive/api/get-article-archive-page';
import { deleteArticleAction } from '@/features/manage-article/api/delete-article';
import { incrementArticleViewCountAction } from '@/features/track-article-view/api/increment-article-view-count-action';
import { ArticleDetailMetaBar } from '@/features/track-article-view/ui/article-detail-meta-bar';
import { messagesByLocale } from '@/i18n/messages';
import { Link } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';
import {
  resolvePublicContentPathSegment,
  resolvePublicContentPublishedAt,
} from '@/shared/lib/content/public-content';
import { formatYearMonthDay } from '@/shared/lib/date/format-year-month-day';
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
import { ArticleCommentsSection } from '@/widgets/article-comments';
import { DetailArchiveFeed } from '@/widgets/detail-page/archive/feed';
import { AdminDetailActionsGate } from '@/widgets/detail-page/ui/admin-detail-actions-gate';
import {
  DetailArchiveSidebarSkeleton,
  DetailRelatedArticlesSkeleton,
} from '@/widgets/detail-page/ui/detail-page-section-skeletons';
import { DetailPageShell } from '@/widgets/detail-page/ui/detail-page-shell';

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

const ArticleDetailRoute = ({ loaderData, params }: Route.ComponentProps) => {
  const { archivePage, contentHtml, item, jsonLd, pathSegment, relatedArticles, tagLabels } =
    loaderData;
  const locale = params.locale as AppLocale;
  const t = useTranslations('ArticleDetail');
  const articlesT = useTranslations('Articles');
  const detailUi = useTranslations('DetailUi');
  const id = `${locale}/${item.id}`;
  const publishedDate = formatYearMonthDay(resolvePublicContentPublishedAt(item)) ?? '-';

  return (
    <>
      <JsonLd data={jsonLd} />
      {/* 다른 글로 넘어가면 화면을 새로 만듭니다. 그대로 두면 본문 스크롤 위치와 댓글이 남습니다. */}
      <DetailPageShell
        key={id}
        bottomContent={
          <>
            <ArticleCommentsSection articleId={item.id} locale={locale} />
            <Suspense fallback={<DetailRelatedArticlesSkeleton />}>
              <Await resolve={relatedArticles}>
                {items =>
                  items.length > 0 ? (
                    <section
                      aria-labelledby="related-articles-title"
                      className={relatedArticlesSectionClass}
                    >
                      <h2 className={relatedArticlesTitleClass} id="related-articles-title">
                        {t('relatedArticlesTitle')}
                      </h2>
                      <ol className={relatedArticlesListClass}>
                        {items.map(article => (
                          <li className={relatedArticlesItemClass} key={article.id}>
                            <ArticleListItem article={article} />
                          </li>
                        ))}
                      </ol>
                    </section>
                  ) : null
                }
              </Await>
            </Suspense>
          </>
        }
        emptyArchiveText={detailUi('emptyArchive')}
        guestbookCtaText={detailUi('leaveGuestbookMessage')}
        heroDescription={item.description ?? t('emptySummary')}
        heroHomeHref="/articles"
        heroHomeLabel={detailUi('backToList')}
        hideAppFrameFooter
        locale={locale}
        metaBar={
          <ArticleDetailMetaBar
            actionSlot={
              <AdminDetailActionsGate
                deleteAction={() =>
                  deleteArticleAction({ articleId: item.id, articleSlug: pathSegment })
                }
                editHref={`/admin/articles/${item.id}/edit`}
              />
            }
            copiedText={detailUi('shareCopied')}
            copyFailedText={detailUi('copyFailed')}
            locale={locale}
            primaryMetaScreenReaderText={`${t('publishedAtLabel')} ${publishedDate}`}
            primaryMetaText={publishedDate}
            shareText={detailUi('share')}
            trackViewAction={incrementArticleViewCountAction.bind(null, { articleId: item.id })}
            trackViewStorageKey={`article:${item.id}`}
            viewCount={Number(item.view_count ?? 0)}
            viewCountLabel={detailUi('viewCount')}
          />
        }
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
        sidebarLabel={t('archiveLabel')}
        tagContent={
          (item.tags?.length ?? 0) > 0 ? (
            <ul aria-label={t('tagSection')} className={tagListClass}>
              {(item.tags ?? []).map((tagSlug, index) => (
                <li className={tagItemClass} key={tagSlug}>
                  <Link
                    className={tagButtonClass}
                    href={`/articles/tag/${encodeURIComponent(tagSlug)}`}
                  >
                    #{tagLabels[index] ?? tagSlug}
                  </Link>
                </li>
              ))}
            </ul>
          ) : undefined
        }
        title={item.title}
      >
        <ArticleBody html={contentHtml} />
      </DetailPageShell>
    </>
  );
};

export const ErrorBoundary = createDetailErrorBoundary(ArticleDetailNotFound, ArticleDetailError);

export default ArticleDetailRoute;

const tagListClass = css({
  display: 'flex',
  flexWrap: 'wrap',
  justifyContent: 'center',
  gap: '2',
  listStyle: 'none',
  p: '0',
  m: '0',
  _desktopUp: {
    gap: '3',
  },
});

const tagItemClass = css({
  display: 'block',
});

const tagButtonClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  px: '3',
  py: '[0.35rem]',
  borderRadius: 'full',
  border: '[1px solid var(--colors-border)]',
  backgroundColor: 'surface',
  fontSize: 'sm',
  lineHeight: 'tight',
  color: 'muted',
  textDecoration: 'none',
  transition: '[color 160ms ease, border-color 160ms ease, background-color 160ms ease]',
  _hover: {
    color: 'primary',
    borderColor: 'primary',
  },
  _focusVisible: {
    outline: '[2px solid var(--colors-focus-ring)]',
    outlineOffset: '[2px]',
  },
});

const relatedArticlesSectionClass = css({
  display: 'grid',
  gap: '4',
  mt: '12',
  pt: '8',
  borderTop: '[1px solid var(--colors-border)]',
});

const relatedArticlesTitleClass = css({
  fontSize: 'xl',
  fontWeight: 'semibold',
  letterSpacing: '[-0.03em]',
});

const relatedArticlesListClass = css({
  listStyle: 'none',
  m: '0',
  p: '0',
  borderBottom: '[1px solid var(--colors-border)]',
});

const relatedArticlesItemClass = css({
  borderTop: '[1px solid var(--colors-border)]',
  _first: {
    borderTop: 'none',
  },
});
