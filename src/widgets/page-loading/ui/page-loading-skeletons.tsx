import React from 'react';
import { css, cx } from 'styled-system/css';

import { LoadingDots } from '@/shared/ui/loading/loading-dots';
import { srOnlyClass } from '@/shared/ui/styles/sr-only-style';

type RouteLoadingSkeletonProps = {
  loadingText: string;
};

/**
 * 페이지 로딩에서 재사용하는 기본 스켈레톤 블록입니다.
 */
const SkeletonBlock = ({ className }: { className?: string }) => (
  <div aria-hidden className={cx(skeletonBlockClass, className)} />
);

/**
 * 기록 목록 페이지 레이아웃을 닮은 로딩 스켈레톤입니다.
 */
export const ArticlesPageLoadingSkeleton = ({ loadingText }: RouteLoadingSkeletonProps) => (
  <main aria-busy="true" className={pageShellClass} role="status">
    <span className={srOnlyClass}>{loadingText}</span>
    <div className={headerSkeletonClass}>
      <SkeletonBlock className={css({ width: '28', height: '10' })} />
      <SkeletonBlock className={css({ width: '[min(30rem, 78%)]', height: '5' })} />
    </div>
    <section className={pageSectionClass}>
      <div className={articlesLayoutClass}>
        <div className={articlesFeedColumnClass}>
          {Array.from({ length: 4 }).map((_, index) => (
            <div className={articleListItemSkeletonClass} key={index}>
              <div className={articleTextColumnClass}>
                <SkeletonBlock className={css({ width: '[72%]', height: '7' })} />
                <SkeletonBlock className={css({ width: '[84%]', height: '5' })} />
                <SkeletonBlock className={css({ width: '16', height: '4' })} />
              </div>
              <SkeletonBlock className={articleThumbClass} />
            </div>
          ))}
        </div>
        <aside className={articlesSidebarClass}>
          <SkeletonBlock className={searchFieldClass} />
          <SkeletonBlock className={css({ width: '16', height: '6' })} />
          <div className={tagsWrapClass}>
            {Array.from({ length: 6 }).map((_, index) => (
              <SkeletonBlock className={smallTagPillClass} key={index} />
            ))}
          </div>
        </aside>
      </div>
    </section>
  </main>
);

/**
 * 페이지 모양을 따로 흉내 내지 않는 로딩 화면입니다.
 */
export const GenericPageLoadingSkeleton = ({ loadingText }: RouteLoadingSkeletonProps) => (
  <main aria-busy="true" className={genericLoadingShellClass} role="status">
    <span className={srOnlyClass}>{loadingText}</span>
    <LoadingDots className={genericLoadingDotsClass} dotClassName={genericLoadingDotClass} />
  </main>
);

/**
 * 방명록 페이지의 작성 폼과 목록 배치를 단순화한 로딩 스켈레톤입니다.
 */
export const GuestPageLoadingSkeleton = ({ loadingText }: RouteLoadingSkeletonProps) => (
  <main aria-busy="true" className={guestPageShellClass} role="status">
    <span className={srOnlyClass}>{loadingText}</span>
    <section className={guestPageSectionClass}>
      <div className={guestHeaderSkeletonClass}>
        <SkeletonBlock className={css({ width: '[11rem]', height: '10' })} />
        <SkeletonBlock className={css({ width: '[min(33rem, 88%)]', height: '5' })} />
      </div>

      <div className={guestConversationStackClass}>
        <div className={guestThreadBlockClass}>
          <div className={guestMetaRowClass}>
            <SkeletonBlock className={css({ width: '16', height: '5' })} />
            <SkeletonBlock className={css({ width: '20', height: '4' })} />
          </div>
          <div className={guestStartBubbleRowClass}>
            <SkeletonBlock className={guestStartBubbleClass} />
            <SkeletonBlock className={guestActionGlyphClass} />
          </div>
        </div>

        <div className={guestThreadBlockClass}>
          <div className={guestMetaRowClass}>
            <SkeletonBlock className={css({ width: '14', height: '5' })} />
            <SkeletonBlock className={css({ width: '20', height: '4' })} />
          </div>
          <div className={guestStartBubbleRowClass}>
            <SkeletonBlock className={cx(guestStartBubbleClass, css({ width: '[27rem]' }))} />
            <SkeletonBlock className={guestActionGlyphClass} />
          </div>
        </div>

        <div className={guestReplyThreadBlockClass}>
          <div className={guestMetaRowClass}>
            <SkeletonBlock className={css({ width: '12', height: '5' })} />
            <SkeletonBlock className={css({ width: '20', height: '4' })} />
          </div>
          <div className={guestReplyClusterClass}>
            <div className={guestStartBubbleRowClass}>
              <SkeletonBlock className={cx(guestStartBubbleClass, css({ width: '[13rem]' }))} />
              <SkeletonBlock className={guestActionGlyphClass} />
            </div>
            <div className={guestEndBubbleRowClass}>
              <SkeletonBlock className={guestActionGlyphClass} />
              <div className={guestReplyBubbleColumnClass}>
                <SkeletonBlock className={guestReplyBubbleClass} />
                <SkeletonBlock className={css({ width: '20', height: '4', alignSelf: 'end' })} />
              </div>
            </div>
          </div>
        </div>

        <div className={guestThreadBlockClass}>
          <div className={guestMetaRowClass}>
            <SkeletonBlock className={css({ width: '16', height: '5' })} />
            <SkeletonBlock className={css({ width: '20', height: '4' })} />
          </div>
          <div className={guestStartBubbleRowClass}>
            <SkeletonBlock className={cx(guestStartBubbleClass, css({ width: '[12rem]' }))} />
            <SkeletonBlock className={guestActionGlyphClass} />
          </div>
        </div>
      </div>
    </section>
  </main>
);

const skeletonBlockClass = css({
  borderRadius: 'md',
  background:
    '[linear-gradient(90deg, rgba(148,163,184,0.10) 0%, rgba(148,163,184,0.22) 48%, rgba(148,163,184,0.10) 100%)]',
  backgroundSize: '[200% 100%]',
  animation: '[route-skeleton-shimmer 1.4s ease-in-out infinite]',
});

const pageShellClass = css({
  width: 'full',
  maxWidth: 'contentDefault',
  boxSizing: 'border-box',
  mx: 'auto',
  px: '4',
  pt: '12',
  pb: '20',
  display: 'grid',
  gap: '5',
});

const headerSkeletonClass = css({
  display: 'grid',
  gap: '4',
  pb: '7',
});

const pageSectionClass = css({
  display: 'grid',
  gap: '4',
});

const genericLoadingShellClass = css({
  width: 'full',
  minHeight: '[10rem]',
  px: '4',
  py: '20',
  display: 'grid',
  placeItems: 'center',
});

const genericLoadingDotsClass = css({
  display: 'inline-flex',
});

const genericLoadingDotClass = css({
  backgroundColor: 'textSubtle',
});

const articlesLayoutClass = css({
  display: 'grid',
  gap: '6',
  _desktopUp: {
    gridTemplateColumns: 'minmax(0, 1fr) 18rem',
    alignItems: 'start',
  },
});

const articlesFeedColumnClass = css({
  display: 'grid',
  borderBottom: '[1px solid var(--colors-border)]',
});

const articleListItemSkeletonClass = css({
  display: 'flex',
  justifyContent: 'space-between',
  gap: '5',
  py: '7',
  borderTop: '[1px solid var(--colors-border)]',
  _first: {
    borderTop: 'none',
  },
});

const articleTextColumnClass = css({
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'space-between',
  gap: '4',
  flex: '[1 1 auto]',
  minWidth: '0',
  minHeight: '[8.75rem]',
});

const articleThumbClass = css({
  display: 'none',
  _mobileLargeUp: {
    display: 'block',
    width: '[8.75rem]',
    minWidth: '[8.75rem]',
    aspectRatio: 'square',
    borderRadius: 'sm',
  },
});

const articlesSidebarClass = css({
  display: 'grid',
  gap: '4',
  _tabletDown: {
    display: 'none',
  },
});

const searchFieldClass = css({
  width: 'full',
  height: '[3.5rem]',
  borderRadius: 'lg',
});

const tagsWrapClass = css({
  display: 'flex',
  flexWrap: 'wrap',
  gap: '2',
});

const smallTagPillClass = css({
  width: '[5.5rem]',
  height: '[2rem]',
  borderRadius: 'full',
});

const guestPageShellClass = css({
  width: 'full',
  maxWidth: 'contentCompact',
  boxSizing: 'border-box',
  mx: 'auto',
  minHeight: '[calc(100vh - 5.5rem)]',
  px: '4',
  pt: '12',
  pb: '8',
});

const guestPageSectionClass = css({
  width: '[min(1080px, 100%)]',
  mx: 'auto',
  display: 'grid',
  gap: '8',
});

const guestHeaderSkeletonClass = css({
  display: 'grid',
  gap: '4',
  width: '[min(42rem, 100%)]',
});

const guestConversationStackClass = css({
  display: 'grid',
  gap: '12',
  minHeight: '[42rem]',
});

const guestThreadBlockClass = css({
  display: 'grid',
  gap: '4',
  justifyItems: 'start',
});

const guestReplyThreadBlockClass = css({
  display: 'grid',
  gap: '4',
});

const guestReplyClusterClass = css({
  display: 'grid',
  gap: '4',
});

const guestMetaRowClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '4',
});

const guestStartBubbleRowClass = css({
  display: 'inline-flex',
  alignItems: 'flex-end',
  gap: '2',
});

const guestEndBubbleRowClass = css({
  display: 'inline-flex',
  justifySelf: 'end',
  alignItems: 'flex-end',
  gap: '2',
});

const guestStartBubbleClass = css({
  width: '[14rem]',
  height: '[5rem]',
  borderRadius: '2xl',
});

const guestReplyBubbleColumnClass = css({
  display: 'grid',
  justifyItems: 'end',
  gap: '3',
});

const guestReplyBubbleClass = css({
  width: '[16rem]',
  height: '[4.5rem]',
  borderRadius: '2xl',
});

const guestActionGlyphClass = css({
  width: '[0.75rem]',
  height: '[3rem]',
  borderRadius: 'full',
});
