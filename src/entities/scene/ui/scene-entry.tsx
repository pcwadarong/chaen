import React, { useState } from 'react';
import { css } from 'styled-system/css';
import { useTranslations } from 'use-intl';

import { SceneLoadingShell } from '@/entities/scene/ui/scene-loading-shell';

type Room = 'office' | 'lab' | 'lobby' | 'photo' | 'illustration' | 'commission';

/** WebGL 지원 여부나 시간대를 확인하는 동안은 null로 사진 요청을 미룹니다. */
type Props = {
  ready?: boolean;
  srLabel?: string;
} & ({ room: Room | null; village?: never } | { village: string | null; room?: never });

/**
 * 도착지 사진을 온전히 받았을 때만 보여 줍니다. 사진이 늦거나 실패해도 발자국과 안내는 유지합니다.
 * 첫 3D 프레임이 먼저 오면 사진을 기다리거나 뒤늦게 띄우지 않고 바로 조작을 받습니다.
 */
export const SceneEntry = ({ room, village, ready = false, srLabel }: Props) => {
  const t = useTranslations('Scene');
  const [finished, setFinished] = useState(ready);
  const [loaded, setLoaded] = useState<string>();
  if (ready && finished) return null;

  const isVillage = room === undefined;
  const src = room ? `/textures/entry-${room}.v2.webp` : village;
  return (
    <div
      className={coverClass}
      data-entry={isVillage ? 'village' : (room ?? 'room')}
      data-ready={ready}
      onTransitionEnd={event => {
        if (ready && event.target === event.currentTarget && event.propertyName === 'opacity')
          setFinished(true);
      }}
    >
      {src && (!ready || loaded === src) && (
        <div
          aria-hidden="true"
          className={photoClass}
          data-loaded={loaded === src}
          data-aperture={room ? (ready ? 'open' : 'waiting') : undefined}
        >
          <img
            alt=""
            className={imageClass}
            decoding="async"
            fetchPriority="low"
            key={src}
            onLoad={() => setLoaded(src)}
            src={src}
          />
        </div>
      )}
      {!ready && (
        <SceneLoadingShell
          caption={srLabel ?? (isVillage ? t('enteringVillage') : t('enteringRoom'))}
        />
      )}
    </div>
  );
};

const coverClass = css({
  position: 'absolute',
  inset: '0',
  overflow: 'hidden',
  pointerEvents: 'none',
  background: '[radial-gradient(ellipse at 50% 44%, #825b3d, #3d2a25 75%)]',
  '&[data-entry=village]': {
    background: '[radial-gradient(ellipse at 50% 44%, #385961, #182831 75%)]',
  },
  transition: '[opacity 230ms ease-out 60ms]',
  '&[data-ready=true]': { opacity: '0' },
  _motionReduce: { transition: '[opacity 120ms ease-out]' },
});

const photoClass = css({
  position: 'absolute',
  inset: '0',
  visibility: 'hidden',
  opacity: '0',
  transition: '[opacity 160ms ease-out]',
  '&[data-loaded=true]': { visibility: 'visible', opacity: '1' },
  // 실내는 같은 사진 위에 원 바깥만 어둡게 덮어, 밝은 창이 열려도 경계에서 구도가 어긋나지 않습니다.
  '@media (prefers-reduced-motion: no-preference)': {
    '&[data-aperture]::after': {
      content: '""',
      position: 'absolute',
      inset: '0',
      background:
        '[radial-gradient(circle, transparent 30vmin, rgb(24 15 10 / .56) calc(30vmin + 0.0625rem))]',
      transition: '[scale 320ms cubic-bezier(0.4, 0, 0.15, 1)]',
    },
    '&[data-aperture=open]::after': { scale: '[2.8]' },
  },
});

const imageClass = css({
  position: 'absolute',
  inset: '0',
  width: 'full',
  height: 'full',
  objectFit: 'cover',
});
