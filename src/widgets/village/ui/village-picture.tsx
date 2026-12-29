import React, { type CSSProperties } from 'react';
import { css } from 'styled-system/css';

/** 화면을 꽉 채운 마을의 그림입니다. 처음 서는 자리에서 본 모습이라 3D로 바뀔 때 이어집니다. */
export const VillagePicture = () => (
  <picture>
    <source media="(max-aspect-ratio: 1/1)" srcSet="/textures/village_home_tall.v1.webp" />
    <img alt="" className={imageClass} src="/textures/village_home.v1.webp" />
  </picture>
);

type VillageCoverProps = {
  /** 글 화면에서 그림이 시작하던 높이(px)입니다. 거기서부터 화면 전체로 커집니다. */
  from: number;
  isReady: boolean;
};

/** 글 화면의 그림을 누른 뒤 3D가 준비될 때까지 그 그림으로 화면을 채웁니다. */
export const VillageCover = ({ from, isReady }: VillageCoverProps) => (
  <div
    aria-hidden="true"
    className={coverClass}
    data-ready={isReady}
    style={{ '--cover-from': `${from}px` } as CSSProperties}
  >
    <div className={growClass}>
      <VillagePicture />
    </div>
  </div>
);

const imageClass = css({
  position: 'absolute',
  insetInline: '0',
  // 3D 장면은 브라우저 막대 뒤까지 넘치므로, 눈에 보이는 자리에 맞춥니다. 글 화면에서는 0입니다.
  bottom: '[var(--scene-bleed, 0px)]',
  width: 'full',
  height: '[100dvh]',
  maxWidth: '[none]',
  objectFit: 'cover',
});

const coverClass = css({
  position: 'absolute',
  inset: '0',
  backgroundColor: 'surface',
  pointerEvents: 'none',
  transition: '[opacity 500ms ease-out]',
  '&[data-ready="true"]': { opacity: '0' },
  _motionReduce: { transition: '[none]' },
});

const growClass = css({
  position: 'absolute',
  inset: '0',
  clipPath: '[inset(0)]',
  transition: '[clip-path 600ms cubic-bezier(0.32, 0.72, 0, 1)]',
  '@starting-style': { clipPath: '[inset(var(--cover-from) 0 0 0)]' },
  _motionReduce: { transition: '[none]' },
});
