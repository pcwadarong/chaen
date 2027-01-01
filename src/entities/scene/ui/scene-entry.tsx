import React, { useEffect, useState } from 'react';
import { css } from 'styled-system/css';
import { useTranslations } from 'use-intl';

import { SceneLoadingShell } from '@/entities/scene/ui/scene-loading-shell';

const VILLAGE_MESSAGES = [
  'enteringVillage',
  'buildingCabin',
  'lightingCampfire',
  'feedingBunny',
] as const;
const MESSAGE_INTERVAL_MS = 2000;

/** 마을에 도착하기 전까지만 문구를 바꾸고, 마지막에는 타이머를 더 걸지 않습니다. */
const VillageLoading = () => {
  const t = useTranslations('Scene');
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (step === VILLAGE_MESSAGES.length - 1) return;
    const timer = window.setTimeout(() => setStep(step + 1), MESSAGE_INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [step]);

  return <SceneLoadingShell caption={t(VILLAGE_MESSAGES[step])} srLabel={t('enteringVillage')} />;
};

type Props = {
  ready?: boolean;
  village?: boolean;
  srLabel?: string;
};

/**
 * 첫 프레임이 그려지면 가운데부터 덮개를 걷어 실제 카메라 구도를 그대로 보여 줍니다.
 * 장면이 준비되자마자 입력을 받고, 전환이 끝나면 덮개도 렌더 트리에서 제거합니다.
 */
export const SceneEntry = ({ ready = false, village = false, srLabel }: Props) => {
  const t = useTranslations('Scene');
  const [finished, setFinished] = useState(ready);
  if (ready && finished) return null;

  return (
    <div
      className={coverClass}
      data-entry=""
      data-ready={ready}
      onAnimationEnd={event => {
        if (ready && event.target === event.currentTarget) setFinished(true);
      }}
    >
      {!ready &&
        (village ? (
          <VillageLoading />
        ) : (
          <SceneLoadingShell caption={srLabel ?? t('enteringRoom')} />
        ))}
    </div>
  );
};

const coverClass = css({
  position: 'absolute',
  inset: '0',
  // 키보드로 연 메뉴를 마우스로 누르면 :focus-visible이 먼저 풀립니다.
  // 클릭이 끝나기 전에 덮개가 메뉴 위로 돌아오지 않도록 실제 초점도 확인합니다.
  zIndex: '11',
  'html:has(:focus-visible, nav :focus, header :focus) &': { zIndex: '1' },
  background: '[#10131d]',
  '&[data-ready=true]': {
    pointerEvents: 'none',
    background:
      '[radial-gradient(circle farthest-corner, transparent var(--scene-iris, 0%), #10131d calc(var(--scene-iris, 0%) + 1px))]',
    // 첫 프레임 직후 셰이더 준비가 몰리는 구간이 지나면 작은 원부터 보입니다.
    animation: '[scene-open 490ms cubic-bezier(.32, .11, .42, 1) 100ms both]',
    // 재방문 때 첫 프레임이 빨리 와도 직전 장면의 페이드와 원이 겹치지 않게 합니다.
    'html:active-view-transition &': { animationPlayState: 'paused' },
    _motionReduce: {
      background: '[#10131d]',
      animation: '[scene-fade 120ms ease-out both]',
    },
  },
});
