import React from 'react';
import { css, cx } from 'styled-system/css';
import { useTranslations } from 'use-intl';

import { Link } from '@/i18n/navigation';
import { AppLink } from '@/shared/ui/app-link/app-link';
import { HamburgerIcon, SlidersIcon } from '@/shared/ui/icons/app-icons';

export type MenuGridItem = {
  href: string;
  /** 지금 보고 있는 페이지인지입니다. */
  isCurrent?: boolean;
  label: string;
};

type MenuGridProps = {
  items: readonly MenuGridItem[];
  /** 안내판에서 직접 연 메뉴는 화면 너비와 관계없이 보입니다. */
  showOnDesktop?: boolean;
  /** 누르면 메뉴가 든 창을 닫습니다. */
  onSelect: () => void;
};

/**
 * 설정 창 맨 위의 메뉴입니다. 넓은 화면에서는 직접 메뉴를 열 때만 보여 줍니다.
 */
export const MenuGrid = ({ items, onSelect, showOnDesktop }: MenuGridProps) => {
  const t = useTranslations('Navigation');

  return (
    <nav aria-label={t('ariaLabel')} className={cx(gridClass, !showOnDesktop && narrowClass)}>
      {items.map(({ href, isCurrent, label }) => {
        // 관리자 화면의 주소에는 언어가 없습니다.
        const MenuLink = href === '/admin' ? AppLink : Link;

        return (
          <MenuLink
            aria-current={isCurrent ? 'page' : undefined}
            className={itemClass}
            href={href}
            key={label}
            onClick={onSelect}
            prefetch={false}
          >
            {label}
          </MenuLink>
        );
      })}
    </nav>
  );
};

/** 창을 여는 버튼과 창의 이름입니다. 이동 경로가 보일 때는 `메뉴`, 그 외에는 `설정`입니다. */
export const MenuPanelName = ({ showOnDesktop }: Pick<MenuGridProps, 'showOnDesktop'>) => {
  const navigation = useTranslations('Navigation');
  const scene = useTranslations('Scene');
  if (showOnDesktop) return navigation('menu');

  return (
    <>
      <span className={narrowClass}>{navigation('menu')}</span>
      <span className={wideClass}>{scene('settings')}</span>
    </>
  );
};

/** 창을 여는 아이콘입니다. 좁은 화면에서는 햄버거, 넓은 화면에서는 설정입니다. */
export const MenuPanelIcon = () => (
  <>
    <span aria-hidden="true" className={narrowClass}>
      <HamburgerIcon color="current" size={24} />
    </span>
    <span aria-hidden="true" className={wideClass}>
      <SlidersIcon color="current" size={24} />
    </span>
  </>
);

const narrowClass = css({ _desktopUp: { display: 'none' } });
const wideClass = css({ _tabletDown: { display: 'none' } });

const gridClass = css({
  display: 'grid',
  gridTemplateColumns: '[repeat(3, minmax(0, 1fr))]',
  mb: '3',
  pb: '3',
  borderBottom: '[1px solid var(--colors-border)]',
});

const itemClass = css({
  display: 'grid',
  placeItems: 'center',
  minHeight: '11',
  borderRadius: 'xl',
  color: 'text',
  fontSize: 'sm',
  fontWeight: 'semibold',
  textAlign: 'center',
  transition: '[background-color 160ms ease-out]',
  '&[aria-current="page"]': { color: 'primary' },
  '@media (hover: hover)': { _hover: { backgroundColor: 'surfaceMuted' } },
  _active: { backgroundColor: 'surfaceMuted' },
  _focusVisible: { outline: '[2px solid var(--colors-focus-ring)]', outlineOffset: '[-2px]' },
  _motionReduce: { transition: '[none]' },
});
