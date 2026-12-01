'use client';

import Link from 'next/link';
import React, {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { css, cva } from 'styled-system/css';

import { AdminSignOutButton } from '@/features/admin-session';
import {
  buildGlobalNavDockedPaddingTopValue,
  buildGlobalNavDockedTopValue,
  buildGlobalNavHeightVar,
  GLOBAL_NAV_DOCKED_TOP_CSS_VAR,
  GLOBAL_NAV_HEIGHT_CSS_VAR,
} from '@/shared/lib/dom/global-nav-layout-vars';
import {
  type AppIconComponent,
  ContentIcon,
  DashboardIcon,
  DraftIcon,
  GalleryIcon,
  ProfileIcon,
} from '@/shared/ui/icons/app-icons';
import {
  adminConsoleNavigationItems,
  type AdminConsoleSection,
} from '@/widgets/admin-console/model/navigation-config';

type AdminConsoleShellProps = {
  action?: ReactNode;
  activeSection: AdminConsoleSection;
  children: ReactNode;
  description?: ReactNode;
  signOutRedirectPath: string;
  summary?: ReactNode;
  title: ReactNode;
};

const SECTION_ICONS: Record<AdminConsoleSection, AppIconComponent> = {
  content: ContentIcon,
  dashboard: DashboardIcon,
  drafts: DraftIcon,
  gallery: GalleryIcon,
  resume: ProfileIcon,
};

const ADMIN_MOBILE_NAV_HEIGHT_CSS_VAR = '--admin-mobile-nav-height';
const buildAdminMobileNavHeightVar = () => `var(${ADMIN_MOBILE_NAV_HEIGHT_CSS_VAR}, 0px)`;
const buildAdminMobileNavDockedTopValue = () =>
  `calc(${buildGlobalNavDockedTopValue()} + ${buildAdminMobileNavHeightVar()})`;
const buildAdminMobileWorkspacePaddingTopValue = (extraOffset = '0rem') =>
  `calc(${buildAdminMobileNavHeightVar()} + ${extraOffset})`;

/**
 * 관리자 전용 풀폭 작업 레이아웃과 좌측 사이드바를 제공합니다.
 */
export const AdminConsoleShell = ({
  action,
  activeSection,
  children,
  description,
  signOutRedirectPath,
  summary,
  title,
}: AdminConsoleShellProps) => {
  const hasHeaderContent = Boolean(title || description || action);
  const [mobileNavTop, setMobileNavTop] = useState<string>(() => buildGlobalNavHeightVar());
  const [mobileNavHeight, setMobileNavHeight] = useState('0px');
  const mobileNavRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const root = document.documentElement;

    const syncMobileNavTop = () => {
      const computedStyle = window.getComputedStyle(root);
      const nextTop =
        computedStyle.getPropertyValue(GLOBAL_NAV_DOCKED_TOP_CSS_VAR).trim() ||
        computedStyle.getPropertyValue(GLOBAL_NAV_HEIGHT_CSS_VAR).trim() ||
        '0px';

      setMobileNavTop(currentTop => (currentTop === nextTop ? currentTop : nextTop));
    };

    syncMobileNavTop();

    const observer = new MutationObserver(syncMobileNavTop);
    observer.observe(root, {
      attributeFilter: ['style'],
      attributes: true,
    });
    window.addEventListener('resize', syncMobileNavTop);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', syncMobileNavTop);
    };
  }, []);

  useEffect(() => {
    const mobileNavElement = mobileNavRef.current;

    if (!mobileNavElement || typeof window === 'undefined') return;

    const syncMobileNavHeight = () => {
      const nextHeight = `${mobileNavElement.offsetHeight}px`;
      setMobileNavHeight(currentHeight =>
        currentHeight === nextHeight ? currentHeight : nextHeight,
      );
    };

    syncMobileNavHeight();

    const resizeObserver = new ResizeObserver(syncMobileNavHeight);
    resizeObserver.observe(mobileNavElement);
    window.addEventListener('resize', syncMobileNavHeight);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', syncMobileNavHeight);
    };
  }, []);

  const shellStyle = useMemo(
    () =>
      ({
        [ADMIN_MOBILE_NAV_HEIGHT_CSS_VAR]: mobileNavHeight,
      }) as CSSProperties,
    [mobileNavHeight],
  );
  const mobileNavStyle = useMemo(() => ({ top: mobileNavTop }), [mobileNavTop]);

  return (
    <main className={shellClass} style={shellStyle}>
      <div className={mobileNavShellClass} ref={mobileNavRef} style={mobileNavStyle}>
        <nav aria-label="관리자 섹션" className={mobileNavClass}>
          <AdminNavLinks activeSection={activeSection} className={mobileNavItemClass} />
        </nav>
      </div>
      <aside className={sidebarClass}>
        <nav aria-label="관리자 섹션" className={navClass}>
          <AdminNavLinks activeSection={activeSection} className={navItemClass} />
        </nav>
        <div className={sidebarFooterClass}>
          <AdminSignOutButton className={navItemClass()} redirectPath={signOutRedirectPath} />
        </div>
      </aside>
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
        <div className={mobileFooterClass}>
          <AdminSignOutButton className={navItemClass()} redirectPath={signOutRedirectPath} />
        </div>
      </section>
    </main>
  );
};

type AdminNavLinksProps = {
  activeSection: AdminConsoleSection;
  className: () => string;
};

/**
 * 관리자 섹션 링크입니다. 사이드바와 좁은 화면의 탭이 같은 아이콘과 이름을 씁니다.
 */
const AdminNavLinks = ({ activeSection, className }: AdminNavLinksProps) =>
  adminConsoleNavigationItems.map(({ href, label, section }) => {
    const Icon = SECTION_ICONS[section];

    return (
      <Link
        aria-current={section === activeSection ? 'page' : undefined}
        className={className()}
        href={href}
        key={href}
      >
        <Icon aria-hidden color="current" size="lg" />
        {label}
      </Link>
    );
  });

const shellClass = css({
  display: 'grid',
  gap: '0',
  width: 'full',
  minHeight: '0',
  alignItems: 'stretch',
  px: '4',
  gridTemplateColumns: '[13.5rem minmax(0, 1fr)]',
  paddingTop: '0',
  _desktopUp: {
    flex: '[1 1 auto]',
    height: 'auto',
    minHeight: '0',
    overflow: 'hidden',
  },
  _tabletDown: {
    px: '4',
    py: '0',
    gridTemplateColumns: '1fr',
    paddingTop: `[${buildGlobalNavDockedPaddingTopValue('0.1rem')}]`,
    paddingBottom: '8',
    transitionProperty: '[padding-top]',
    transitionDuration: '[240ms]',
    transitionTimingFunction: '[ease]',
  },
});

const mobileNavShellClass = css({
  display: 'none',
  position: 'fixed',
  top: '0',
  left: '0',
  right: '0',
  zIndex: '9',
  borderBottom: '[1px solid var(--colors-border)]',
  backgroundColor: '[color-mix(in srgb, var(--colors-surface) 92%, transparent)]',
  backdropFilter: '[blur(14px)]',
  willChange: 'top',
  transitionProperty: '[top]',
  transitionDuration: '[240ms]',
  transitionTimingFunction: '[ease]',
  _tabletDown: {
    display: 'block',
  },
});

const mobileNavClass = css({
  display: 'grid',
  gridAutoFlow: 'column',
  gridAutoColumns: '[minmax(4rem, 1fr)]',
  overflowX: 'auto',
  overscrollBehaviorX: 'contain',
  px: '1',
  py: '1.5',
  scrollbarWidth: '[none]',
  '&::-webkit-scrollbar': {
    display: 'none',
  },
});

const navFocusStyle = {
  outline: '[2px solid var(--colors-primary)]',
  outlineOffset: '[-2px]',
} as const;

const mobileNavItemClass = cva({
  base: {
    display: 'grid',
    justifyItems: 'center',
    alignContent: 'center',
    gap: '1',
    width: 'full',
    minHeight: '12',
    borderRadius: 'xl',
    color: 'muted',
    fontSize: '[0.6875rem]',
    lineHeight: 'none',
    whiteSpace: 'nowrap',
    textDecoration: 'none',
    cursor: 'pointer',
    touchAction: 'manipulation',
    '& [stroke]': { strokeWidth: '[1.75]' },
    _focusVisible: navFocusStyle,
    _currentPage: { color: 'text', fontWeight: 'semibold', '& [stroke]': { color: 'primary' } },
  },
});

const sidebarClass = css({
  display: 'flex',
  flexDirection: 'column',
  pt: '5',
  pb: '5',
  pr: '4',
  alignSelf: 'stretch',
  minHeight: '0',
  height: 'full',
  overflowY: 'auto',
  overscrollBehaviorY: 'contain',
  _tabletDown: {
    display: 'none',
  },
});

const navClass = css({
  display: 'grid',
  gap: '1',
});

const navItemClass = cva({
  base: {
    display: 'flex',
    alignItems: 'center',
    gap: '3',
    width: 'full',
    minHeight: '10',
    px: '3',
    borderRadius: 'xl',
    color: 'muted',
    fontSize: 'md',
    textDecoration: 'none',
    cursor: 'pointer',
    transition: '[background-color 150ms ease, color 150ms ease]',
    '& [stroke]': { strokeWidth: '[1.75]' },
    '@media (hover: hover)': { _hover: { color: 'text' } },
    _focusVisible: navFocusStyle,
    _currentPage: {
      background: 'surfaceMuted',
      color: 'text',
      fontWeight: 'semibold',
      // 아이콘의 색은 svg에 인라인으로 들어가 있어, 그 안의 획에 직접 줍니다.
      '& [stroke]': { color: 'primary' },
    },
  },
});

const sidebarFooterClass = css({
  marginTop: 'auto',
  paddingTop: '6',
});

/** 사이드바가 없는 화면에서는 로그아웃을 맨 아래에 둡니다. */
const mobileFooterClass = css({
  display: 'none',
  _tabletDown: { display: 'block', mt: '16', mx: '-3' },
});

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
