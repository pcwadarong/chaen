'use client';

import React, { type ReactNode } from 'react';

import { iconButtonClass } from '@/shared/ui/icon-button/icon-button';
import { KebabIcon } from '@/shared/ui/icons/app-icons';
import { MenuItem, menuPanelClass } from '@/shared/ui/menu-item/menu-item';
import { Popover } from '@/shared/ui/popover/popover';

export type RowMenuItem = {
  icon: ReactNode;
  isDanger?: boolean;
  isDisabled?: boolean;
  label: string;
  /** 주소가 있으면 링크, 없으면 버튼입니다. */
} & ({ href: string; onSelect?: never } | { href?: never; onSelect: () => void });

type RowMenuProps = {
  isOpen?: boolean;
  items: readonly RowMenuItem[];
  /** 무엇의 메뉴인지 나타내는 이름입니다. */
  label: string;
  onOpenChange?: (isOpen: boolean) => void;
  size?: 'md' | 'sm';
  tone?: 'ghost' | 'overlay';
};

/**
 * 자주 쓰지 않는 일을 모아 두는 더보기 메뉴입니다.
 */
export const RowMenu = ({
  isOpen,
  items,
  label,
  onOpenChange,
  size = 'sm',
  tone = 'ghost',
}: RowMenuProps) => (
  <Popover
    isOpen={isOpen}
    onOpenChange={onOpenChange}
    panelClassName={menuPanelClass}
    panelLabel={`${label} 메뉴`}
    triggerAriaLabel={`${label} 메뉴 열기`}
    triggerClassName={iconButtonClass({ size, tone })}
    triggerContent={<KebabIcon aria-hidden color="current" data-small size={13} />}
  >
    {({ closePopover }) =>
      items.map(({ href, icon, isDanger, isDisabled, label: itemLabel, onSelect }) => (
        <MenuItem
          href={href}
          icon={icon}
          isDanger={isDanger}
          isDisabled={isDisabled}
          key={itemLabel}
          onClick={() => {
            closePopover({ restoreFocus: !href });
            onSelect?.();
          }}
        >
          {itemLabel}
        </MenuItem>
      ))
    }
  </Popover>
);
