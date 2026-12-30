'use client';

import React, { type ReactNode } from 'react';
import { css, cva } from 'styled-system/css';

import { AppLink } from '@/shared/ui/app-link/app-link';

type MenuItemProps = {
  children: ReactNode;
  href?: string;
  icon?: ReactNode;
  isDanger?: boolean;
  isDisabled?: boolean;
  /** 여럿 중 하나를 고르는 메뉴에서만 넘깁니다. */
  isSelected?: boolean;
  onClick: () => void;
};

/**
 * 팝오버 메뉴의 한 줄입니다. 주소가 있으면 링크가 됩니다.
 */
export const MenuItem = ({
  children,
  href,
  icon,
  isDanger = false,
  isDisabled,
  isSelected,
  onClick,
}: MenuItemProps) =>
  href ? (
    <AppLink className={itemClass({ isDanger })} href={href} onClick={onClick}>
      {icon}
      {children}
    </AppLink>
  ) : (
    <button
      aria-pressed={isSelected}
      className={itemClass({ isDanger })}
      disabled={isDisabled}
      onClick={onClick}
      type="button"
    >
      {icon}
      {children}
    </button>
  );

export const menuPanelClass = css({
  position: 'absolute',
  top: '[calc(100% + 0.4rem)]',
  right: '0',
  minWidth: '[9.5rem]',
  display: 'grid',
  padding: '1.5',
  borderRadius: '2xl',
  border: '[1px solid var(--colors-surface-strong)]',
  backgroundColor: 'surface',
  color: 'text',
  boxShadow: 'floating',
  zIndex: '20',
});

const itemClass = cva({
  base: {
    display: 'flex',
    alignItems: 'center',
    gap: '3',
    minHeight: '10',
    px: '3',
    borderRadius: 'xl',
    fontSize: 'sm',
    textAlign: 'left',
    textDecoration: 'none',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    '& svg': { width: '4', height: '4' },
    '& svg [stroke]': { strokeWidth: '[1.75]' },
    _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[-2px]' },
    _disabled: { opacity: '0.4', cursor: 'not-allowed' },
    '@media (hover: hover)': { _hover: { background: 'surfaceMuted' } },
  },
  variants: {
    isDanger: { false: { '& [stroke]': { color: 'muted' } }, true: { color: 'error' } },
  },
});
