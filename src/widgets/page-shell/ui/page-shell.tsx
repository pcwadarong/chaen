import React, { type ReactNode } from 'react';
import { css } from 'styled-system/css';

type PageShellProps = {
  /** 읽기 창 안에서는 두 번째 main 대신 같은 여백의 article을 사용합니다. */
  as?: 'main' | 'article';
  children: ReactNode;
  hideAppFrameFooter?: boolean;
};

type PageHeaderProps = {
  action?: ReactNode;
  children?: ReactNode;
  description?: ReactNode;
  meta?: ReactNode;
  title: ReactNode;
};

type PageSectionProps = {
  children: ReactNode;
  title?: ReactNode;
  titleId?: string;
};

/**
 * 페이지 전반의 여백과 세로 리듬을 맞추는 공통 셸입니다. 폭을 막지 않고 화면을 끝까지 씁니다.
 */
export const PageShell = ({
  as: Element = 'main',
  children,
  hideAppFrameFooter = false,
}: PageShellProps) => (
  <Element
    data-hide-app-frame-footer={hideAppFrameFooter ? 'true' : undefined}
    className={pageShellClass}
  >
    {children}
  </Element>
);

/**
 * 페이지 상단 헤더를 같은 비례로 정리합니다.
 * 제목과 액션은 한 줄 플렉스에 두고, 보조 설명과 추가 메타는 아래로 쌓습니다.
 */
export const PageHeader = ({ action, children, description, meta, title }: PageHeaderProps) => (
  <header className={pageHeaderClass}>
    {meta ? <div className={pageHeaderMetaClass}>{meta}</div> : null}
    <div className={pageHeaderHeadlineRowClass}>
      <h1 className={pageHeaderTitleClass}>{title}</h1>
      {action ? <div className={pageHeaderActionWrapClass}>{action}</div> : null}
    </div>
    {description ? <p className={pageHeaderDescriptionClass}>{description}</p> : null}
    {children}
  </header>
);

/**
 * 본문 블록을 동일한 카드 표면과 `h2` 타이포그래피로 감쌉니다.
 */
export const PageSection = ({ children, title, titleId }: PageSectionProps) => (
  <section aria-labelledby={titleId} className={pageSectionClass}>
    {title ? (
      <h2 id={titleId} className={pageSectionTitleClass}>
        {title}
      </h2>
    ) : null}
    {children}
  </section>
);

const pageShellClass = css({
  width: 'full',
  boxSizing: 'border-box',
  // 전역 헤더의 로고와 왼쪽 끝을 맞춥니다. 가로로 든 폰에서는 노치 폭만큼 비킵니다.
  pl: {
    base: '[max(var(--spacing-4), env(safe-area-inset-left))]',
    md: '[max(var(--spacing-6), env(safe-area-inset-left))]',
  },
  pr: {
    base: '[max(var(--spacing-4), env(safe-area-inset-right))]',
    md: '[max(var(--spacing-6), env(safe-area-inset-right))]',
  },
  pt: '12',
  pb: '20',
  display: 'grid',
  gap: '5',
});

const pageHeaderClass = css({
  display: 'grid',
  gap: '3',
  pb: '7',
});

const pageHeaderMetaClass = css({
  display: 'flex',
  flexWrap: 'wrap',
  gap: '3',
  color: 'muted',
  fontSize: 'sm',
});

const pageHeaderHeadlineRowClass = css({
  display: 'flex',
  alignItems: 'flex-start',
  justifyContent: 'space-between',
  gap: '4',
  flexWrap: 'wrap',
});

const pageHeaderTitleClass = css({
  flex: '[1 1 auto]',
  fontSize: '32',
  lineHeight: 'none',
  letterSpacing: '[-0.04em]',
});

const pageHeaderActionWrapClass = css({
  // 제목 아래로 줄이 바뀌어도 버튼이 오른쪽 끝에 남고, 버튼이 여럿이면 화면 안에서 줄을 바꿉니다.
  marginInlineStart: 'auto',
  flex: '[0 0 auto]',
  maxWidth: 'full',
  display: 'inline-flex',
  alignItems: 'center',
  // 권한을 확인하기 전처럼 그릴 것이 없을 때 빈 줄이 생기지 않게 합니다.
  _empty: { display: 'none' },
});

const pageHeaderDescriptionClass = css({
  flex: '1',
  color: 'muted',
});

const pageSectionClass = css({
  display: 'grid',
  gap: '4',
});

const pageSectionTitleClass = css({
  fontSize: 'xl',
  lineHeight: 'tight',
  letterSpacing: '[-0.02em]',
});
