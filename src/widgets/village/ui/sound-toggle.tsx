'use client';

import { useTranslations } from 'next-intl';
import React, { useState } from 'react';
import { css } from 'styled-system/css';

import { SoundOffIcon, SoundOnIcon } from '@/shared/ui/icons/app-icons';
import { villageSound } from '@/widgets/village/model/village-sound';

/** 마을의 소리를 켜고 끄는 버튼입니다. 새로고침하면 꺼진 채로 시작합니다. */
export const SoundToggle = () => {
  const t = useTranslations('Village');
  const [isOn, setIsOn] = useState(villageSound.isOn);
  const Icon = isOn ? SoundOnIcon : SoundOffIcon;

  return (
    <button
      aria-label={t('sound')}
      aria-pressed={isOn}
      className={buttonClass}
      onClick={event => {
        villageSound.setOn(!isOn);
        setIsOn(!isOn);
        // 마우스로 누른 뒤의 스페이스가 소리를 끄지 않고 점프가 되게 합니다. 키보드로 누르면 `detail`이 0입니다.
        if (event.detail > 0) event.currentTarget.blur();
      }}
      type="button"
    >
      <Icon aria-hidden="true" color="current" size={20} />
    </button>
  );
};

/* 엄지가 닿는 아래쪽은 조이스틱과 점프의 자리라, 위쪽 메뉴 아래에 둡니다. */
const buttonClass = css({
  position: 'absolute',
  top: '[calc(var(--scene-bleed, 0px) + var(--global-nav-height, 5.5rem) + var(--spacing-2))]',
  right: '[calc(env(safe-area-inset-right) + var(--spacing-4))]',
  display: 'grid',
  placeItems: 'center',
  width: '11',
  height: '11',
  borderRadius: 'full',
  backgroundColor: '[rgb(20 21 26 / 0.62)]',
  color: 'white',
  transition: '[scale 120ms ease-out]',
  _active: { scale: '[0.94]' },
  _focusVisible: { outline: '[2px solid white]', outlineOffset: '[2px]' },
  _motionReduce: { transition: '[none]' },
});
