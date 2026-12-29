'use client';

import React, { Suspense } from 'react';
import { css } from 'styled-system/css';

import {
  MenuGrid,
  type MenuGridItem,
  MenuPanelIcon,
  MenuPanelName,
} from '@/entities/scene/ui/menu-grid';
import { ScenePreferences } from '@/features/change-preferences/ui/scene-preferences';
import { Popover } from '@/shared/ui/popover/popover';

type NavSettingsProps = {
  /** 언어를 고를 수 있는 화면인지입니다. */
  hasLocale: boolean;
  /** 좁은 화면에서 창의 맨 위에 넣는 메뉴입니다. */
  menu: readonly MenuGridItem[];
};

/**
 * 글 화면의 설정입니다. 3D 화면의 설정과 같은 아이콘, 같은 자리에서 언어와 테마를 고릅니다.
 * 좁은 화면에서는 메뉴도 여기에 있습니다.
 */
export const NavSettings = ({ hasLocale, menu }: NavSettingsProps) => (
  <Popover
    panelClassName={panelClass}
    panelLabel={<MenuPanelName />}
    triggerClassName={triggerClass}
    triggerContent={<MenuPanelIcon />}
  >
    {({ closePopover }) => (
      <div>
        <MenuGrid items={menu} onSelect={() => closePopover()} />
        <Suspense>
          <ScenePreferences hasLocale={hasLocale} />
        </Suspense>
      </div>
    )}
  </Popover>
);

const triggerClass = css({ '&&': { width: '11', height: '11', px: '0', borderRadius: 'full' } });

const panelClass = css({
  '&&': { width: '[min(20rem, calc(100vw - var(--spacing-4)))]', p: '4' },
  _desktopUp: { '&&': { width: '[17rem]' } },
});
