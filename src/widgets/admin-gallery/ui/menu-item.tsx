'use client';

import React, { type ReactNode } from 'react';
import { css, cva } from 'styled-system/css';

type MenuItemProps = { children: ReactNode; isDanger?: boolean; onClick: () => void };

/**
 * 팝오버 메뉴의 한 줄입니다.
 */
export const MenuItem = ({ children, isDanger = false, onClick }: MenuItemProps) => (
  <button className={itemClass({ isDanger })} onClick={onClick} type="button">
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
  border: '[1px solid var(--colors-border)]',
  backgroundColor: 'surface',
  color: 'text',
  boxShadow: 'floating',
  zIndex: '20',
});

const itemClass = cva({
  base: {
    minHeight: '10',
    px: '3',
    borderRadius: 'xl',
    fontSize: 'sm',
    textAlign: 'left',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[-2px]' },
    '@media (hover: hover)': { _hover: { background: 'surfaceMuted' } },
  },
  variants: { isDanger: { false: {}, true: { color: 'error' } } },
});
