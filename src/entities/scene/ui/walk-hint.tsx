import { useTranslations } from 'next-intl';
import React from 'react';
import { css } from 'styled-system/css';

import { SceneNotice } from '@/entities/scene/ui/scene-foot';

/** 처음 온 사람에게 걷는 법을 알리는 안내입니다. 키보드와 터치에 맞는 문구만 보입니다. */
export const WalkHint = () => {
  const t = useTranslations('Scene');

  return (
    <SceneNotice>
      <span className={keyHintClass}>{t('keyHint')}</span>
      <span className={touchHintClass}>{t('touchHint')}</span>
    </SceneNotice>
  );
};

const keyHintClass = css({ '@media (pointer: coarse)': { display: 'none' } });

const touchHintClass = css({
  display: 'none',
  '@media (pointer: coarse)': { display: 'inline' },
});
