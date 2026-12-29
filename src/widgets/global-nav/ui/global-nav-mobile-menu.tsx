'use client';

import Link from 'next/link';
import React, { type ReactNode, Suspense } from 'react';
import { css } from 'styled-system/css';

import { SceneModeToggle } from '@/entities/scene/ui/scene-mode-toggle';
import { ScenePreferences } from '@/features/change-preferences/ui/scene-preferences';
import { Link as LocalizedLink } from '@/i18n/navigation';
import { Button } from '@/shared/ui/button/button';
import { HamburgerIcon } from '@/shared/ui/icons/app-icons';
import { SlideOver } from '@/shared/ui/slide-over/slide-over';
import { XButton } from '@/shared/ui/x-button/x-button';
import { buildReadingHref } from '@/widgets/global-nav/model/build-reading-href';
import { isActiveNavigationItem } from '@/widgets/global-nav/ui/is-active-navigation-item';
import { NavSettings } from '@/widgets/global-nav/ui/nav-settings';
import type { GlobalNavItem } from '@/widgets/global-nav/ui/navigation-item';
import { ThemeSwitcher } from '@/widgets/global-nav/ui/theme-switcher';

type GlobalNavMobileMenuProps = {
  ariaLabel: string;
  closeMenuLabel: string;
  isOpen: boolean;
  leadingAction?: ReactNode;
  navigationItems: readonly GlobalNavItem[];
  onClose: () => void;
  onToggle: () => void;
  openMenuLabel: string;
  pathname: string;
  /** 짝이 되는 3D 화면의 주소입니다. 없으면 전환을 보이지 않습니다. */
  sceneHref?: string | null;
  showLocaleSwitcher?: boolean;
};

const MOBILE_NAV_DRAWER_ID = 'mobile-nav-drawer';

/** 모바일 뷰에서 사용하는 햄버거 트리거와 슬라이드 드로어 메뉴입니다. */
const GlobalNavMobileMenuBase = ({
  ariaLabel,
  closeMenuLabel,
  isOpen,
  leadingAction,
  navigationItems,
  onClose,
  onToggle,
  openMenuLabel,
  pathname,
  sceneHref,
  showLocaleSwitcher = true,
}: GlobalNavMobileMenuProps) => (
  <>
    <div className={mobileControlsClass}>
      {leadingAction}
      <div className={headerSwitchersClass}>
        {sceneHref ? <SceneModeToggle href={sceneHref} isReading /> : null}
        {showLocaleSwitcher ? (
          <Suspense fallback={<span className={switcherFallbackClass} />}>
            <NavSettings />
          </Suspense>
        ) : (
          <ThemeSwitcher />
        )}
      </div>
      <Button
        aria-controls={MOBILE_NAV_DRAWER_ID}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-label={isOpen ? closeMenuLabel : openMenuLabel}
        className={hamburgerButtonClass}
        onClick={onToggle}
        size="sm"
        tone="white"
        type="button"
        variant="ghost"
      >
        <HamburgerIcon aria-hidden className={hamburgerIconClass} color="current" size={18} />
      </Button>
    </div>
    <SlideOver
      ariaLabel={ariaLabel}
      className={mobileDrawerClass}
      isOpen={isOpen}
      onClose={onClose}
    >
      <div className={mobileDrawerInnerClass} id={MOBILE_NAV_DRAWER_ID}>
        <XButton ariaLabel={closeMenuLabel} className={drawerCloseClass} onClick={onClose} />
        <nav aria-label={ariaLabel}>
          <ul className={mobileListClass}>
            {navigationItems.map(item => (
              <li key={item.href}>
                {item.href === '/admin' ? (
                  <Link
                    aria-current={isActiveNavigationItem(pathname, item.href) ? 'page' : undefined}
                    className={mobileNavLinkClass}
                    href={item.href}
                    onClick={onClose}
                    prefetch
                  >
                    {item.label}
                  </Link>
                ) : (
                  <LocalizedLink
                    aria-current={isActiveNavigationItem(pathname, item.href) ? 'page' : undefined}
                    className={mobileNavLinkClass}
                    href={buildReadingHref(item.href)}
                    onClick={onClose}
                    prefetch
                  >
                    {item.label}
                  </LocalizedLink>
                )}
              </li>
            ))}
          </ul>
        </nav>
        {/* 3D를 그리지 못한 화면에서는 헤더에 햄버거만 있어, 언어와 테마를 여기에 둡니다. */}
        <div className={drawerSwitchersClass}>
          <Suspense>
            <ScenePreferences />
          </Suspense>
        </div>
      </div>
    </SlideOver>
  </>
);

GlobalNavMobileMenuBase.displayName = 'GlobalNavMobileMenu';

export const GlobalNavMobileMenu = React.memo(GlobalNavMobileMenuBase);

const mobileControlsClass = css({
  display: 'none',
  _tabletDown: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '2',
    marginLeft: 'auto',
  },
  '[data-app-scroll-viewport]:has([data-app-immersive]) &': {
    display: 'none',
  },
  // 3D를 그리지 못한 화면에서는 걸어 나갈 수 없어, 햄버거를 남깁니다.
  '[data-app-scroll-viewport]:has([data-scene-menu]) &&': {
    display: 'inline-flex',
    alignItems: 'center',
    marginLeft: 'auto',
  },
});

const headerSwitchersClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '2',
  '[data-app-scroll-viewport]:has([data-app-immersive]) &': { display: 'none' },
});

const drawerSwitchersClass = css({
  display: 'none',
  'body:has([data-app-immersive]) &': {
    display: 'block',
    pt: '5',
    borderTop: '[1px solid var(--colors-border)]',
  },
});

const switcherFallbackClass = css({
  display: 'inline-flex',
  width: '11',
  height: '11',
});

const hamburgerButtonClass = css({
  width: '[2.5rem]',
  minHeight: '[2.5rem]',
  _hover: {
    color: 'primary',
  },
  _focusVisible: {
    color: 'primary',
  },
  // `SceneBar`의 설정 버튼과 같은 모양입니다.
  '[data-app-scroll-viewport]:has([data-app-immersive]) &': {
    width: '11',
    minHeight: '11',
    color: 'white',
    filter: '[drop-shadow(0 1px 2px rgb(0 0 0 / 0.45))]',
    '&[aria-expanded="true"]': { backgroundColor: '[rgb(255 255 255 / 0.24)]' },
    '@media (hover: hover)': { _hover: { backgroundColor: '[rgb(255 255 255 / 0.16)]' } },
    _focusVisible: { outline: '[2px solid white]' },
  },
});

const hamburgerIconClass = css({
  '[data-app-scroll-viewport]:has([data-app-immersive]) &': { width: '6', height: '6' },
});

const mobileDrawerClass = css({
  width: '[min(26rem, 82vw)]',
  height: 'full',
  // 화면 오른쪽 끝에서 나오는 서랍이라 오른쪽 노치와 위아래 끝을 비킵니다.
  pl: '5',
  pr: '[max(var(--spacing-5), env(safe-area-inset-right))]',
  pt: '[max(var(--spacing-6), env(safe-area-inset-top))]',
  pb: '[max(var(--spacing-6), env(safe-area-inset-bottom))]',
  borderLeft: '[1px solid var(--colors-primary)]',
  backgroundColor: '[rgb(255 255 255 / 0.88)]',
  boxShadow: 'floating',
  backdropFilter: '[blur(18px) saturate(135%)]',
  _dark: {
    backgroundColor: '[rgb(31 41 55 / 0.88)]',
  },
});

const mobileDrawerInnerClass = css({
  display: 'grid',
  alignContent: 'start',
  gap: '6',
});

const drawerCloseClass = css({
  justifySelf: 'end',
  color: 'muted',
  fontSize: '3xl',
  lineHeight: 'none',
  _hover: {
    color: 'primary',
  },
  _focusVisible: {
    color: 'primary',
  },
});

const mobileListClass = css({
  display: 'grid',
  gap: '6',
});

const mobileNavLinkClass = css({
  textDecoration: 'none',
  color: 'text',
  fontSize: 'xl',
  lineHeight: 'none',
  letterSpacing: '[-0.02em]',
  _hover: {
    color: 'primary',
  },
  _focusVisible: {
    outline: '[2px solid var(--colors-focus-ring)]',
    outlineOffset: '[2px]',
    color: 'primary',
  },
  '&[aria-current="page"]': {
    color: 'primary',
  },
});
