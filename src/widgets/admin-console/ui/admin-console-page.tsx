import React, { type ReactNode } from 'react';
import { css, cva } from 'styled-system/css';

import {
  buildAdminMobileNavDockedTopValue,
  buildAdminMobileWorkspacePaddingTopValue,
} from '@/widgets/admin-console/model/mobile-nav-height';

export type AdminConsolePageProps = {
  action?: ReactNode;
  children: ReactNode;
  description?: ReactNode;
  summary?: ReactNode;
  /** 없으면 작업 영역이 폭을 다 씁니다. */
  title: ReactNode;
};

/**
 * 틀 안에 놓이는 관리자 화면 하나입니다. 제목과 동작을 위에 붙이고 본문을 스크롤합니다.
 */
export const AdminConsolePage = ({
  action,
  children,
  description,
  summary,
  title,
}: AdminConsolePageProps) => {
  const hasHeaderContent = Boolean(title || description || action);

  return (
    <section
      className={workspaceClass({ condensedTop: !hasHeaderContent })}
      data-app-scroll-viewport="true"
    >
      {hasHeaderContent ? (
        <header className={workspaceHeaderClass}>
          <div className={workspaceHeadlineClass}>
            {title ? <h1 className={workspaceTitleClass}>{title}</h1> : null}
            {description ? <p className={workspaceDescriptionClass}>{description}</p> : null}
          </div>
          {action ? <div className={workspaceActionClass}>{action}</div> : null}
        </header>
      ) : null}
      {summary ? <section className={summaryWrapClass}>{summary}</section> : null}
      <section className={contentWrapClass}>{children}</section>
    </section>
  );
};

const workspaceClass = cva({
  base: {
    display: 'grid',
    alignContent: 'start',
    gap: '0',
    pb: '16',
    minWidth: '0',
    minHeight: '0',
    height: 'full',
    overflowY: 'auto',
    overscrollBehaviorY: 'contain',
    scrollbarGutter: 'stable',
    _tabletDown: {
      height: 'auto',
      overflowY: 'visible',
      overscrollBehaviorY: 'auto',
      scrollbarGutter: 'auto',
      paddingTop: `[${buildAdminMobileWorkspacePaddingTopValue('1rem')}]`,
    },
  },
  variants: {
    condensedTop: {
      // 글을 쓰거나 작품을 크게 보는 화면이 아니면, 줄이 길어지지 않게 폭을 모읍니다.
      false: {
        _desktopUp: { px: '[max(3rem, calc((100% - 62rem) / 2))]' },
      },
      true: {
        paddingTop: '5',
        pl: '6',
        pr: '4',
        _tabletDown: {
          px: '0',
          paddingTop: `[${buildAdminMobileWorkspacePaddingTopValue('1rem')}]`,
        },
      },
    },
  },
  defaultVariants: {
    condensedTop: false,
  },
});

const workspaceHeaderClass = css({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  justifyContent: 'space-between',
  columnGap: '4',
  rowGap: '2',
  minHeight: '10',
  position: 'sticky',
  top: '0',
  zIndex: '4',
  backgroundColor: 'surface',
  boxSizing: 'content-box',
  paddingTop: '10',
  paddingBottom: '8',
  transitionProperty: '[top, padding-top]',
  transitionDuration: '[240ms]',
  transitionTimingFunction: '[ease]',
  _tabletDown: {
    top: `[${buildAdminMobileNavDockedTopValue()}]`,
    paddingTop: '6',
    paddingBottom: '6',
  },
});

const workspaceHeadlineClass = css({
  display: 'grid',
  gap: '1',
});

const workspaceTitleClass = css({
  m: '0',
  fontSize: '2xl',
  fontWeight: 'semibold',
  lineHeight: 'tight',
  letterSpacing: '[-0.02em]',
});

const workspaceDescriptionClass = css({
  m: '0',
  color: 'muted',
  fontSize: 'sm',
});

const workspaceActionClass = css({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  justifyContent: 'flex-end',
  gap: '1',
  minWidth: '0',
  ml: 'auto',
});

const summaryWrapClass = css({
  display: 'grid',
  gap: '3',
});

const contentWrapClass = css({
  display: 'grid',
  gridTemplateColumns: '[minmax(0, 1fr)]',
  gap: '8',
  minWidth: '0',
});
