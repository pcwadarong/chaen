'use client';
import { useTranslations } from 'next-intl';
import React, { useSyncExternalStore } from 'react';
import { css } from 'styled-system/css';

import type { RoomActions } from '@/entities/walker/model/playcanvas/room-controls';
import type { RoomLamps } from '@/entities/walker/model/playcanvas/room-lamps';

const names = ['desk', 'wallLeft', 'wallRight', 'platformLeft', 'platformRight'] as const;

/** 장면에 초점이 있을 때만 보이는 개별 전등 스위치입니다. 터치로 바꾼 상태도 읽어 줍니다. */
const LampButton = ({ lamps, index }: { lamps: RoomLamps; index: number }) => {
  const t = useTranslations('RoomLights');
  const on = useSyncExternalStore(lamps.subscribe, () => lamps.isOn(index));
  return (
    <button
      className={stationClass}
      type="button"
      aria-pressed={on}
      onClick={() => lamps.toggle(index)}
    >
      {t(names[index])}
    </button>
  );
};

/** 키보드로도 장면을 직접 누를 때와 같은 조명과 소품을 조작합니다. 컴퓨터 앞에서는 스탠드만 보입니다. */
export const RoomButtons = ({
  actions: { lamps, props },
  deskOnly,
}: {
  actions: RoomActions;
  deskOnly?: boolean;
}) => (
  <>
    {names.slice(0, deskOnly ? 1 : lamps.levels.length).map((name, index) => (
      <LampButton key={name} lamps={lamps} index={index} />
    ))}
    {!deskOnly && <PropButtons props={props} />}
  </>
);

/** 화면에 놓인 소품의 탭 동작을 키보드에서도 같은 순서로 제공합니다. */
export const PropButtons = ({ props }: { props: RoomActions['props'] }) => {
  const t = useTranslations('RoomProps');
  return props.map(({ name, touch }) => (
    <button type="button" key={name} className={stationClass} onClick={touch}>
      {t(name)}
    </button>
  ));
};

export const stationsClass = css({
  position: 'absolute',
  insetInline: '4',
  bottom: '[calc(var(--scene-bleed, 0px) + max(1.75rem, env(safe-area-inset-bottom)) + 4rem)]',
  display: 'flex',
  justifyContent: 'center',
});
export const stationClass = css({
  srOnly: true,
  _focusVisible: {
    srOnly: false,
    minHeight: '12',
    px: '5',
    borderRadius: 'full',
    backgroundColor: '[rgb(38 38 43 / 0.94)]',
    color: 'white',
    fontWeight: 'semibold',
    pointerEvents: 'auto',
    outline: '[2px solid white]',
    outlineOffset: '[2px]',
  },
});
