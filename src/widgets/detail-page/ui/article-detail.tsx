import React, { type ReactNode, Suspense } from 'react';
import { Await } from 'react-router';
import { css } from 'styled-system/css';
import { useTranslations } from 'use-intl';

import type { Article, ArticleListItem } from '@/entities/article/model/types';
import { ArticleListItem as RelatedArticle } from '@/entities/article/ui/article-list-item';
import { deleteArticleAction } from '@/features/manage-article/api/delete-article';
import { incrementArticleViewCountAction } from '@/features/track-article-view/api/increment-article-view-count-action';
import { ArticleDetailMetaBar } from '@/features/track-article-view/ui/article-detail-meta-bar';
import { Link } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';
import {
  resolvePublicContentPathSegment,
  resolvePublicContentPublishedAt,
} from '@/shared/lib/content/public-content';
import { formatYearMonthDay } from '@/shared/lib/date/format-year-month-day';
import { ArticleCommentsSection } from '@/widgets/article-comments';
import { AdminDetailActionsGate } from '@/widgets/detail-page/ui/admin-detail-actions-gate';
import { DetailRelatedArticlesSkeleton } from '@/widgets/detail-page/ui/detail-page-section-skeletons';
import { DetailPageShell } from '@/widgets/detail-page/ui/detail-page-shell';

type ArticleDetailProps = {
  item: Article;
  locale: AppLocale;
  tagLabels: string[];
  relatedArticles: Promise<ArticleListItem[]>;
  sidebarContent?: ReactNode;
  children: ReactNode;
};

/**
 * 글 페이지와 연구실에서 같은 글 정보, 조회수, 댓글과 관련 글을 보여 줍니다.
 * 아카이브가 없는 연구실에서는 목록으로 가는 링크를 빼고 태그 목록을 새 탭으로 엽니다.
 * 다른 글로 넘어가면 본문 스크롤과 댓글 상태가 남지 않도록 글마다 셸을 새로 만듭니다.
 */
export const ArticleDetail = ({
  item,
  locale,
  tagLabels,
  relatedArticles,
  sidebarContent,
  children,
}: ArticleDetailProps) => {
  const t = useTranslations('ArticleDetail');
  const detailUi = useTranslations('DetailUi');
  const publishedDate = formatYearMonthDay(resolvePublicContentPublishedAt(item)) ?? '-';

  return (
    <DetailPageShell
      key={`${locale}/${item.id}`}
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
                          <RelatedArticle article={article} />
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
      heroHomeHref={sidebarContent ? '/articles' : undefined}
      heroHomeLabel={detailUi('backToList')}
      hideAppFrameFooter
      locale={locale}
      metaBar={
        <ArticleDetailMetaBar
          actionSlot={
            <AdminDetailActionsGate
              deleteAction={() =>
                deleteArticleAction({
                  articleId: item.id,
                  articleSlug: resolvePublicContentPathSegment(item),
                })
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
      sidebarContent={sidebarContent}
      sidebarLabel={t('archiveLabel')}
      tagContent={
        (item.tags?.length ?? 0) > 0 ? (
          <ul aria-label={t('tagSection')} className={tagListClass}>
            {(item.tags ?? []).map((tagSlug, index) => (
              <li className={tagItemClass} key={tagSlug}>
                <Link
                  className={tagButtonClass}
                  target={sidebarContent ? undefined : '_blank'}
                  rel={sidebarContent ? undefined : 'noopener noreferrer'}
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
      {children}
    </DetailPageShell>
  );
};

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
