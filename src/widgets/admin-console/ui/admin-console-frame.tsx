'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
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
import { LinkPendingMark } from '@/shared/ui/link-pending/link-pending';
import { ADMIN_MOBILE_NAV_HEIGHT_CSS_VAR } from '@/widgets/admin-console/model/mobile-nav-height';
import {
  adminConsoleNavigationItems,
  type AdminConsoleSection,
  resolveAdminSection,
} from '@/widgets/admin-console/model/navigation-config';

type AdminConsoleFrameProps = {
  children: ReactNode;
  signOutRedirectPath: string;
};

const SECTION_ICONS: Record<AdminConsoleSection, AppIconComponent> = {
  content: ContentIcon,
  dashboard: DashboardIcon,
  drafts: DraftIcon,
  gallery: GalleryIcon,
  resume: ProfileIcon,
};

/**
 * 관리자 화면의 틀입니다. 사이드바와 좁은 화면의 탭을 그리고, 작업 영역은 받은 화면으로 채웁니다.
 */
export const AdminConsoleFrame = ({ children, signOutRedirectPath }: AdminConsoleFrameProps) => {
  const activeSection = resolveAdminSection(usePathname() ?? '');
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
  // 전역 내비가 숨으면 탭이 화면 맨 위로 오므로, 홈 화면 웹 앱에서는 상태 표시줄 아래에서 멈춥니다.
  const mobileNavStyle = useMemo(
    () => ({ top: `max(${mobileNavTop}, env(safe-area-inset-top))` }),
    [mobileNavTop],
  );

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
      {children}
      <div className={mobileFooterClass}>
        <AdminSignOutButton className={navItemClass()} redirectPath={signOutRedirectPath} />
      </div>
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
        <LinkPendingMark />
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
    pl: '[max(var(--spacing-4), env(safe-area-inset-left))]',
    pr: '[max(var(--spacing-4), env(safe-area-inset-right))]',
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
  pl: '[max(var(--spacing-1), env(safe-area-inset-left))]',
  pr: '[max(var(--spacing-1), env(safe-area-inset-right))]',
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

/** 금방 뜨는 화면에서는 깜빡이지 않도록, 오래 걸릴 때만 아이콘이 흐려졌다 돌아옵니다. */
const pendingIconStyle = {
  animation: '[pulse 1.2s ease-in-out 300ms infinite]',
  _motionReduce: { animation: '[none]' },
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
    '&:has([data-pending])': { color: 'text', '& svg': pendingIconStyle },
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
    '&:has([data-pending])': {
      background: 'surfaceMuted',
      color: 'text',
      '& svg': pendingIconStyle,
    },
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
