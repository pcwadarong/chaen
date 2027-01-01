import React, { useState } from 'react';
import { css } from 'styled-system/css';

import commissionPreview from '@/entities/scene/assets/commission.webp';
import illustrationPreview from '@/entities/scene/assets/illustration.webp';
import labPreview from '@/entities/scene/assets/lab.webp';
import lobbyPreview from '@/entities/scene/assets/lobby.webp';
import officePreview from '@/entities/scene/assets/office.webp';
import photoPreview from '@/entities/scene/assets/photo.webp';
import { SceneLoadingShell } from '@/entities/scene/ui/scene-loading-shell';

/** 첫 HTML에 함께 들어가는 축소본입니다. 큰 사진을 내려받는 동안에도 배경이 끊기지 않습니다. */
const PREVIEWS = {
  commission: commissionPreview,
  illustration: illustrationPreview,
  lab: labPreview,
  lobby: lobbyPreview,
  office: officePreview,
  photo: photoPreview,
};

type Props = {
  ready?: boolean;
  srLabel?: string;
} & (
  | { room: keyof typeof PREVIEWS; village?: never }
  | { village: { preview: string; photo: string | null }; room?: never }
);

/**
 * 첫 프레임을 기다리는 동안 도착할 장소를 보여 줍니다. 실내의 원 안에만 선명한 사진을 겹칩니다.
 * 배경은 미리 흐리게 만든 작은 사진입니다. 장면 준비와 입력은 사진이나 전환이 끝나기를 기다리지 않습니다.
 */
export const SceneEntry = ({ room, village, ready = false, srLabel }: Props) => {
  const [finished, setFinished] = useState(ready);
  if (ready && finished) return null;

  const preview = room ? PREVIEWS[room] : village.preview;
  const soft = room ? `/textures/entry-${room}-soft.v1.webp` : village.photo;
  return (
    <div
      className={coverClass}
      data-entry={room ?? 'village'}
      data-ready={ready}
      onTransitionEnd={event => {
        if (ready && event.target === event.currentTarget && event.propertyName === 'opacity')
          setFinished(true);
      }}
    >
      <div
        aria-hidden="true"
        className={backdropClass}
        style={{ backgroundImage: soft ? `url(${soft}), url(${preview})` : `url(${preview})` }}
      />
      {room && (
        <div
          aria-hidden="true"
          className={windowClass}
          style={{ backgroundImage: `url(/textures/entry-${room}.v1.webp)` }}
        />
      )}
      {!ready && <SceneLoadingShell isSubtle srLabel={srLabel} />}
    </div>
  );
};

const coverClass = css({
  position: 'absolute',
  inset: '0',
  overflow: 'hidden',
  pointerEvents: 'none',
  background: '[#292723]',
  transition: '[opacity 260ms ease-in 30ms]',
  '&[data-ready=true]': { opacity: '0' },
  _motionReduce: { transition: '[opacity 120ms ease-out]' },
});

const backdropClass = css({
  position: 'absolute',
  inset: '0',
  backgroundSize: 'cover',
  backgroundPosition: 'center',
  '@media (prefers-reduced-motion: no-preference)': {
    '[data-ready=true] > &': { scale: '[1.06]', transition: '[scale 320ms ease-out]' },
  },
});

const windowClass = css({
  position: 'absolute',
  inset: '0',
  backgroundSize: 'cover',
  backgroundPosition: 'center',
  clipPath: '[circle(31vmin)]',
  '@media (prefers-reduced-motion: no-preference)': {
    transition: '[clip-path 1600ms ease-out]',
    '@starting-style': { clipPath: '[circle(22vmin)]' },
    '[data-ready=true] > &': {
      clipPath: '[circle(72vmax)]',
      transition: '[clip-path 320ms cubic-bezier(0.5, 0, 0.15, 1)]',
    },
  },
});
