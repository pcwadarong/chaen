import React from 'react';
import { css } from 'styled-system/css';

import { buildReadingHref } from '@/entities/scene/model/site-menu';
import { SceneModeToggle } from '@/entities/scene/ui/scene-mode-toggle';
import { Link as LocalizedLink } from '@/i18n/navigation';
import { AppLink } from '@/shared/ui/app-link/app-link';
import { Button } from '@/shared/ui/button/button';
import { isActiveNavigationItem } from '@/widgets/global-nav/ui/is-active-navigation-item';
import { NavSettings } from '@/widgets/global-nav/ui/nav-settings';
import type { GlobalNavItem } from '@/widgets/global-nav/ui/navigation-item';

type GlobalNavContentProps = {
  ariaLabel: string;
  /** 언어를 고를 수 있는 화면인지입니다. */
  hasLocale: boolean;
  navigationItems: readonly GlobalNavItem[];
  pathname: string;
  /** 짝이 되는 3D 화면의 주소입니다. 없으면 전환을 보이지 않습니다. */
  sceneHref: string | null;
};

/**
 * 글 화면 헤더의 오른쪽입니다. 메뉴는 넓은 화면에서만 펼치고, 좁으면 설정 창에 넣습니다.
 * 3D 화면에서는 같은 자리를 `SceneBar`가 맡습니다.
 */
export const GlobalNavContent = ({
  ariaLabel,
  hasLocale,
  navigationItems,
  pathname,
  sceneHref,
}: GlobalNavContentProps) => {
  const menu = navigationItems.map(({ href, label }) => ({
    href: buildReadingHref(href),
    isCurrent: isActiveNavigationItem(pathname, href),
    label,
  }));

  return (
    <div className={contentClass}>
      <nav aria-label={ariaLabel} className={menuClass}>
        <ul className={listClass}>
          {menu.map(({ href, isCurrent, label }) => {
            // 관리자 화면의 주소에는 언어가 없습니다.
            const MenuLink = href === '/admin' ? AppLink : LocalizedLink;

            return (
              <li key={href}>
                <Button
                  asChild
                  className={navLinkClass}
                  size="sm"
                  tone="white"
                  type={undefined}
                  variant="ghost"
                >
                  <MenuLink aria-current={isCurrent ? 'page' : undefined} href={href} prefetch>
                    {label}
                  </MenuLink>
                </Button>
              </li>
            );
          })}
        </ul>
      </nav>
      {sceneHref ? <SceneModeToggle href={sceneHref} isReading /> : null}
      <NavSettings hasLocale={hasLocale} menu={menu} />
    </div>
  );
};

const contentClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: { base: '1', md: '2' },
  ml: 'auto',
  '[data-app-scroll-viewport]:has([data-app-immersive]) &': { display: 'none' },
});

const menuClass = css({
  mr: '2',
  pr: '4',
  borderRight: '[1px solid var(--colors-border)]',
  _tabletDown: { display: 'none' },
});

const listClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '2',
});

const navLinkClass = css({
  fontSize: 'md',
  letterSpacing: '[0.04em]',
  _hover: {
    color: 'primary',
  },
  _focusVisible: {
    color: 'primary',
  },
  '&[aria-current="page"]': {
    color: 'primary',
  },
});
