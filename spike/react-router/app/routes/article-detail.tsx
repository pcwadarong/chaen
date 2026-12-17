import { useTranslations } from 'next-intl';
import { Suspense } from 'react';
import { Await, data } from 'react-router';
import { css } from 'styled-system/css';

import { ArticleListItem } from '@/entities/article/ui/article-list-item';
import { getArticleDetailArchivePageAction } from '@/features/browse-article-archive/api/get-article-archive-page';
import { deleteArticleAction } from '@/features/manage-article/api/delete-article';
import { incrementArticleViewCountAction } from '@/features/track-article-view/api/increment-article-view-count-action';
import { ArticleDetailMetaBar } from '@/features/track-article-view/ui/article-detail-meta-bar';
import { Link } from '@/i18n/navigation';
import { type AppLocale, locales } from '@/i18n/routing';
import {
  resolvePublicContentPathSegment,
  resolvePublicContentPublishedAt,
} from '@/shared/lib/content/public-content';
import { resolveCanonicalLocale } from '@/shared/lib/seo/canonical';
import { buildLocaleAlternates, buildLocalizedPathname } from '@/shared/lib/seo/metadata';
import { buildContentOgImageUrl } from '@/shared/lib/seo/og-image';
import { buildAbsoluteSiteUrl } from '@/shared/lib/seo/site-url';
import { buildArticleJsonLd, buildBreadcrumbJsonLd } from '@/shared/lib/seo/structured-data';
import { JsonLd } from '@/shared/ui/seo/JsonLd';
import {
  getArticleDetailArchivePageData,
  getArticleDetailRelatedArticlesData,
  getArticleDetailShellData,
  getArticleTagLabels,
} from '@/views/articles/model/get-article-detail-page-data';
import { ArticleCommentsSection } from '@/widgets/article-comments';
import { DetailArchiveFeed } from '@/widgets/detail-page/archive/feed';
import { AdminDetailActionsGate } from '@/widgets/detail-page/ui/admin-detail-actions-gate';
import {
  DetailArchiveSidebarSkeleton,
  DetailRelatedArticlesSkeleton,
} from '@/widgets/detail-page/ui/detail-page-section-skeletons';
import { DetailPageShell } from '@/widgets/detail-page/ui/detail-page-shell';

import { ArticleBody } from '../article-body';
import { messagesByLocale } from '../messages';
import { alternateLinks } from '../seo';
import { getArticleBodyHtml } from '../stored-body.server';

import type { Route } from './+types/article-detail';

export const loader = async ({ params }: Route.LoaderArgs) => {
  const locale = params.locale as AppLocale;
  const { availableLocales, item, resolvedLocale } = await getArticleDetailShellData({
    articleSlug: params.id,
    locale,
  });

  if (!item?.publish_at) throw data(null, { status: 404 });

  const copy = messagesByLocale[locale];
  const effectiveLocale = resolvedLocale ?? locale;
  const pathSegment = resolvePublicContentPathSegment(item);
  const pathFor = (candidate: AppLocale) =>
    buildLocalizedPathname({ locale: candidate, pathname: `/articles/${pathSegment}` });
  const canonicalLocale = resolveCanonicalLocale({ requestedLocale: locale, resolvedLocale });
  const description = item.description ?? copy.ArticleDetail.emptySummary;
  // 본문보다 늦어도 되는 목록은 기다리지 않고 흘려보냅니다.
  const archivePage = getArticleDetailArchivePageData({ item, locale: effectiveLocale });
  const relatedArticles = getArticleDetailRelatedArticlesData({
    articleId: item.id,
    locale: effectiveLocale,
  });
  const [contentHtml, tagLabels] = await Promise.all([
    getArticleBodyHtml({ locale, markdown: item.content }),
    getArticleTagLabels({ item, locale }),
  ]);

  return {
    archivePage,
    contentHtml,
    item: { ...item, content: null },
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
        createdAt: item.created_at,
        description,
        locale,
        path: pathFor(locale),
        tags: item.tags ?? [],
        thumbnailUrl: item.thumbnail_url,
        title: item.title,
        updatedAt: item.updated_at,
      }),
    ],
    pathSegment,
    relatedArticles,
    seo: {
      alternates: buildLocaleAlternates({
        canonicalLocale,
        pathnameByLocale: Object.fromEntries(
          (availableLocales.length > 0 ? availableLocales : [...locales]).map(candidate => [
            candidate,
            pathFor(candidate),
          ]),
        ),
      }),
      description,
      image: buildContentOgImageUrl(item.thumbnail_url),
      title: item.title,
      url: buildAbsoluteSiteUrl(pathFor(canonicalLocale)),
    },
    tagLabels,
  };
};

export const meta = ({ loaderData }: Route.MetaArgs) => {
  if (!loaderData) return [];
  const { alternates, description, image, title, url } = loaderData.seo;

  return [
    { title: `${title} | chaen` },
    { content: description, name: 'description' },
    ...alternateLinks(alternates),
    { content: title, property: 'og:title' },
    { content: description, property: 'og:description' },
    { content: url, property: 'og:url' },
    { content: image, property: 'og:image' },
    { content: 'article', property: 'og:type' },
    { content: 'summary_large_image', name: 'twitter:card' },
    { content: title, name: 'twitter:title' },
    { content: description, name: 'twitter:description' },
    { content: image, name: 'twitter:image' },
  ];
};

const ArticleDetailRoute = ({ loaderData, params }: Route.ComponentProps) => {
  const { archivePage, contentHtml, item, jsonLd, pathSegment, relatedArticles, tagLabels } =
    loaderData;
  const locale = params.locale as AppLocale;
  const t = useTranslations('ArticleDetail');
  const articlesT = useTranslations('Articles');
  const detailUi = useTranslations('DetailUi');
  const publishedDate = resolvePublicContentPublishedAt(item).slice(0, 10);

  return (
    <>
      <JsonLd data={jsonLd} />
      <DetailPageShell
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
        <ArticleBody html={contentHtml} key={`${locale}/${item.id}`} />
      </DetailPageShell>
    </>
  );
};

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
