'use client';

import { useTranslations } from 'next-intl';
import React from 'react';
import { css } from 'styled-system/css';

import { ScenePreferences } from '@/features/change-preferences/ui/scene-preferences';
import { SlidersIcon } from '@/shared/ui/icons/app-icons';
import { Popover } from '@/shared/ui/popover/popover';

/** 글 화면의 설정입니다. 3D 화면의 설정과 같은 아이콘, 같은 자리에서 언어와 테마를 고릅니다. */
export const NavSettings = () => {
  const t = useTranslations('Scene');

  return (
    <Popover
      panelClassName={panelClass}
      panelLabel={t('settings')}
      triggerClassName={triggerClass}
      triggerContent={<SlidersIcon aria-hidden="true" color="current" size={24} />}
    >
      <ScenePreferences />
    </Popover>
  );
};

const triggerClass = css({ '&&': { width: '11', height: '11', px: '0', borderRadius: 'full' } });

const panelClass = css({ '&&': { width: '[17rem]', p: '4' } });
