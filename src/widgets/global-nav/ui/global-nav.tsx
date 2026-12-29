'use client';

import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import React, { useEffect, useRef, useState } from 'react';
import { css, cx } from 'styled-system/css';

import { buildReadingHref, buildVillageHref } from '@/entities/scene/model/site-menu';
import { Link, usePathname } from '@/i18n/navigation';
import { viewportMediaQuery } from '@/shared/config/responsive';
import {
  buildGlobalNavHeightVar,
  buildHiddenGlobalNavOffsetValue,
  GLOBAL_NAV_DOCKED_TOP_CSS_VAR,
  GLOBAL_NAV_OFFSET_CSS_VAR,
  resolveGlobalNavLayoutVarScopes,
} from '@/shared/lib/dom/global-nav-layout-vars';
import {
  HOME_HERO_NAV_LOCK_EVENT,
  type HomeHeroNavLockDetail,
} from '@/shared/lib/dom/home-hero-nav-lock';
import { useAuth } from '@/shared/providers';
import { findSceneHref, isScenePage } from '@/widgets/global-nav/model/find-scene-href';
import { useGlobalNavHeightVar } from '@/widgets/global-nav/model/use-global-nav-height-var';
import { BrandLogo } from '@/widgets/global-nav/ui/brand-logo';
import { buildGlobalNavigationItems } from '@/widgets/global-nav/ui/build-navigation-items';
import { GlobalNavContent } from '@/widgets/global-nav/ui/global-nav-content';
import { resolveGlobalNavHidden } from '@/widgets/global-nav/ui/resolve-global-nav-hidden';

const DESKTOP_FRAME_MEDIA_QUERY = viewportMediaQuery.desktopUp;

/** 이만큼(px) 내려가면 글이 메뉴 아래로 지나가므로 메뉴에 바탕을 깝니다. */
const SCROLLED_TOP = 4;

/** 전역 네비게이션 위젯입니다. */
export const GlobalNav = () => {
  const t = useTranslations('Navigation');
  const { isAdmin } = useAuth();
  const pathname = usePathname();
  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');
  const searchParams = useSearchParams();
  const sceneHref = findSceneHref(pathname, searchParams);
  // 3D에서는 마을 광장이, 글 화면에서는 글로 보는 홈이 홈입니다.
  const homeHref = isScenePage(pathname, searchParams)
    ? buildVillageHref('plaza')
    : buildReadingHref('/');
  const [isHidden, setIsHidden] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const isHomeHeroNavLockedRef = useRef(false);
  const lastScrollYRef = useRef(0);
  const rafIdRef = useRef<number | null>(null);
  const navigationItems = buildGlobalNavigationItems({
    isAdmin,
    labels: {
      articles: t('articles'),
      gallery: t('gallery'),
      guest: t('guest'),
      project: t('project'),
      resume: t('resume'),
    },
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleHomeHeroNavLockChange = (event: Event) => {
      const customEvent = event as CustomEvent<HomeHeroNavLockDetail>;
      const locked = customEvent.detail?.locked ?? false;

      isHomeHeroNavLockedRef.current = locked;

      if (locked) {
        setIsHidden(false);
      }
    };

    window.addEventListener(HOME_HERO_NAV_LOCK_EVENT, handleHomeHeroNavLockChange);

    return () => {
      window.removeEventListener(HOME_HERO_NAV_LOCK_EVENT, handleHomeHeroNavLockChange);
    };
  }, []);

  /**
   * 현재 스크롤 컨테이너(window 또는 app-frame viewport)에 이벤트를 연결하고
   * 스크롤 위치 변화를 기준으로 네비게이션 숨김 상태를 동기화합니다.
   *
   * 데스크톱 프레임 모드에서는 내부 viewport를, 그 외에는 window를 구독해야 하므로
   * 바인딩 대상 자체를 effect 안에서 관리합니다.
   */
  useEffect(() => {
    const desktopMedia = window.matchMedia(DESKTOP_FRAME_MEDIA_QUERY);
    const viewportElement = document.querySelector<HTMLElement>(
      '[data-app-scroll-viewport="true"]',
    );

    const getScrollBinding = () =>
      desktopMedia.matches && viewportElement
        ? {
            readScrollTop: () => viewportElement.scrollTop,
            target: viewportElement,
          }
        : {
            readScrollTop: () => window.scrollY,
            target: window,
          };

    let activeBinding = getScrollBinding();
    lastScrollYRef.current = activeBinding.readScrollTop();
    setIsScrolled(lastScrollYRef.current > SCROLLED_TOP);

    /**
     * 현재 스크롤 위치와 헤더 높이를 읽어 숨김 여부를 계산합니다.
     * 실제 규칙은 순수 함수로 분리해 DOM 이벤트 처리와 비즈니스 판단을 분리합니다.
     */
    const updateByDirection = () => {
      const currentScrollY = activeBinding.readScrollTop();
      const headerHeight = headerRef.current?.offsetHeight ?? 0;
      // 아래의 갱신 함수는 나중에 실행될 수 있어, 직전 위치를 미리 읽어 둡니다.
      const lastScrollY = lastScrollYRef.current;
      setIsScrolled(currentScrollY > SCROLLED_TOP);

      if (isHomeHeroNavLockedRef.current) {
        setIsHidden(false);
        lastScrollYRef.current = currentScrollY;
        rafIdRef.current = null;

        return;
      }

      setIsHidden(previousHidden =>
        resolveGlobalNavHidden({
          currentScrollY,
          headerHeight,
          lastScrollY,
          previousHidden,
        }),
      );

      lastScrollYRef.current = currentScrollY;
      rafIdRef.current = null;
    };

    const onScroll = () => {
      if (rafIdRef.current !== null) return;
      rafIdRef.current = window.requestAnimationFrame(updateByDirection);
    };

    const bind = () => {
      activeBinding.target.addEventListener('scroll', onScroll, { passive: true });
    };

    const unbind = () => {
      activeBinding.target.removeEventListener('scroll', onScroll);
    };

    const handleViewportModeChange = () => {
      unbind();
      activeBinding = getScrollBinding();
      lastScrollYRef.current = activeBinding.readScrollTop();
      setIsScrolled(lastScrollYRef.current > SCROLLED_TOP);
      setIsHidden(false);
      bind();
    };

    bind();
    desktopMedia.addEventListener('change', handleViewportModeChange);

    return () => {
      unbind();
      desktopMedia.removeEventListener('change', handleViewportModeChange);
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const offsetValue = isHidden ? buildHiddenGlobalNavOffsetValue() : '0px';
    const dockedTopValue = isHidden ? '0px' : buildGlobalNavHeightVar();
    const scopes = resolveGlobalNavLayoutVarScopes();

    scopes.forEach(scope => {
      scope.style.setProperty(GLOBAL_NAV_OFFSET_CSS_VAR, offsetValue);
      scope.style.setProperty(GLOBAL_NAV_DOCKED_TOP_CSS_VAR, dockedTopValue);
    });

    return () => {
      scopes.forEach(scope => {
        scope.style.setProperty(GLOBAL_NAV_OFFSET_CSS_VAR, '0px');
        scope.style.setProperty(GLOBAL_NAV_DOCKED_TOP_CSS_VAR, buildGlobalNavHeightVar());
      });
    };
  }, [isHidden]);

  useGlobalNavHeightVar(headerRef);

  return (
    <header
      className={cx(
        headerClass,
        isAdminRoute ? adminHeaderClass : undefined,
        isHidden ? hiddenHeaderClass : visibleHeaderClass,
      )}
      data-scrolled={isScrolled && !isAdminRoute}
      ref={headerRef}
    >
      <div className={innerClass}>
        <Link className={brandClass} href={homeHref} prefetch={false}>
          <BrandLogo label={t('brand')} />
        </Link>
        <GlobalNavContent
          ariaLabel={t('ariaLabel')}
          hasLocale={!isAdminRoute}
          navigationItems={navigationItems}
          pathname={pathname}
          sceneHref={sceneHref}
        />
      </div>
    </header>
  );
};

const headerClass = css({
  position: 'sticky',
  top: '0',
  zIndex: '10',
  // 홈 화면에서 연 웹 앱은 상태 표시줄까지 화면이 올라오므로, 바탕은 끝까지 칠하고 내용만 내립니다.
  pt: '[env(safe-area-inset-top)]',
  // 맨 위에서는 3D 화면처럼 바탕 없이 둡니다.
  borderBottom: '[1px solid transparent]',
  '&[data-scrolled="true"]': {
    backdropFilter: '[blur(18px) saturate(135%)]',
    backgroundColor: 'surfaceMuted',
    borderBottomColor: 'border',
    boxShadow: 'floating',
  },
  willChange: 'transform, opacity',
  transition:
    '[transform 240ms ease, opacity 240ms ease, background-color 200ms ease, box-shadow 200ms ease]',
  // 꽉 채운 3D 장면에서는 장면 위에 투명하게 얹고, 테마와 상관없이 어두운 테마의 색을 씁니다.
  // 장면을 가운데로 맞추는 스크롤에 숨지 않도록 항상 보이게 둡니다.
  '[data-app-scroll-viewport]:has([data-app-immersive]) &': {
    // `fixed`로 두면 iOS Safari가 상태 표시줄 뒤를 장면 대신 바탕색으로 칠합니다.
    position: 'absolute',
    top: '[var(--scene-bleed, 0px)]',
    insetInline: '0',
    transform: '[none]',
    opacity: '1',
    color: 'text',
    backgroundColor: 'transparent',
    backdropFilter: '[none]',
    borderBottomColor: 'transparent',
    boxShadow: '[none]',
    touchAction: 'none',
    // 빈 곳을 누르면 아래의 화살표와 보기 전환이 받습니다.
    pointerEvents: 'none',
    '& a, & button': { pointerEvents: 'auto' },
    '--colors-surface': 'var(--colors-zinc-900)',
    '--colors-surface-muted': 'var(--colors-zinc-800)',
    '--colors-text': 'var(--colors-zinc-50)',
    '--colors-text-subtle': 'var(--colors-zinc-800)',
    '--colors-muted': 'var(--colors-zinc-400)',
    '--colors-border': 'var(--colors-zinc-600)',
    '--colors-border-strong': 'var(--colors-zinc-500)',
    '--colors-primary': 'var(--colors-blue-300)',
    '--colors-primary-subtle': 'var(--colors-blue-900)',
    '--colors-primary-muted': 'var(--colors-blue-800)',
    '--colors-primary-contrast': 'var(--colors-zinc-900)',
  },
});

const adminHeaderClass = css({
  '&&': { boxShadow: '[none]', backgroundColor: 'surface', borderBottomColor: 'transparent' },
});

const visibleHeaderClass = css({
  transform: 'translateY(0)',
  opacity: '1',
});

const hiddenHeaderClass = css({
  transform: '[translateY(calc(-100% - 0.5rem))]',
  opacity: '0',
});

/* 3D 화면의 `SceneBar`와 여백이 같아, 화면을 바꿔도 로고와 버튼이 제자리에 있습니다. */
const innerClass = css({
  position: 'relative',
  width: 'full',
  boxSizing: 'border-box',
  // 가로로 든 폰에서는 노치가 한쪽 끝에 옵니다.
  pl: {
    base: '[max(var(--spacing-4), env(safe-area-inset-left))]',
    md: '[max(var(--spacing-6), env(safe-area-inset-left))]',
  },
  pr: {
    base: '[max(var(--spacing-2), env(safe-area-inset-right))]',
    // 스크롤바가 자리를 차지한 만큼(100vw - 100%) 여백을 줄여, 스크롤이 없는 페이지와 버튼 자리를 맞춥니다.
    md: '[max(calc(var(--spacing-4) - (100vw - 100%)), env(safe-area-inset-right))]',
  },
  py: '4',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '4',
  flexWrap: 'wrap',
});

const brandClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  minHeight: '11',
  fontSize: 'lg',
  fontWeight: 'bold',
  letterSpacing: '[0.18em]',
  textTransform: 'uppercase',
  textDecoration: 'none',
  color: 'text',
  '[data-app-scroll-viewport]:has([data-app-immersive]) &': {
    color: 'white',
    textShadow: '[0 1px 5px rgb(0 0 0 / 0.5)]',
    _focusVisible: { outline: '[2px solid white]', outlineOffset: '[2px]' },
  },
  // 가까이 들여다볼 때는 물러나는 화살표가, Tab으로 나가는 링크에 닿으면 그 링크가 로고 자리에 옵니다.
  // 헤더의 높이로 위쪽 줄의 자리를 정하므로, 없애지 않고 안 보이게만 합니다.
  '[data-app-scroll-viewport]:has([data-scene-back], [data-scene-exit]:focus-visible) &': {
    visibility: 'hidden',
  },
});
