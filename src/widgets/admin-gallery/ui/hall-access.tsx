'use client';

import React from 'react';
import { css } from 'styled-system/css';

import { actionButtonClass } from '@/shared/ui/action-button/action-button';
import { CheckIcon, ChevronRightIcon } from '@/shared/ui/icons/app-icons';
import { MenuItem, menuPanelClass } from '@/shared/ui/menu-item/menu-item';
import { Popover } from '@/shared/ui/popover/popover';

export type HallMode = 'closed' | 'code' | 'everyone';

type HallAccessProps = {
  hallLabel: string;
  isPending: boolean;
  /** 이 관에서 고를 수 있는 값입니다. */
  modes: readonly HallMode[];
  onChange: (mode: HallMode) => void;
  value: HallMode;
};

const MODE_LABELS: Record<HallMode, string> = {
  closed: '아무도',
  code: '코드를 받은 사람',
  everyone: '누구나',
};

/**
 * 관을 볼 수 있는 사람을 정합니다. 작품을 고르는 탭과 헷갈리지 않게 문장으로 두고, 누르면 펼칩니다.
 */
export const HallAccess = ({ hallLabel, isPending, modes, onChange, value }: HallAccessProps) => (
  <div className={rootClass}>
    <span className={labelClass}>볼 수 있는 사람</span>
    <Popover
      panelClassName={menuPanelClass}
      panelLabel={`${hallLabel} 볼 수 있는 사람`}
      triggerAriaLabel={`${hallLabel} 볼 수 있는 사람: ${MODE_LABELS[value]}`}
      triggerClassName={actionButtonClass()}
      triggerContent={
        <>
          {MODE_LABELS[value]}
          <ChevronRightIcon aria-hidden className={arrowClass} color="current" />
        </>
      }
    >
      {({ closePopover }) =>
        modes.map(mode => (
          <MenuItem
            icon={
              <CheckIcon
                aria-hidden
                className={mode === value ? undefined : hiddenClass}
                color="current"
              />
            }
            isDisabled={isPending}
            isSelected={mode === value}
            key={mode}
            onClick={() => {
              closePopover();
              if (mode !== value) onChange(mode);
            }}
          >
            {MODE_LABELS[mode]}
          </MenuItem>
        ))
      }
    </Popover>
  </div>
);

const rootClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '2',
  ml: 'auto',
  // 메뉴가 버튼의 오른쪽 끝에 맞춰 열리므로, 좁은 화면에서는 버튼을 오른쪽에 둡니다.
  _tabletDown: { justifyContent: 'space-between', width: 'full' },
});

const labelClass = css({ color: 'muted', fontSize: 'sm', whiteSpace: 'nowrap' });

const arrowClass = css({ transform: '[rotate(90deg)]' });

const hiddenClass = css({ visibility: 'hidden' });
