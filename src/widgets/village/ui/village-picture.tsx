import React, { type CSSProperties } from 'react';
import { css } from 'styled-system/css';

/** 여름 낮의 마을 입구입니다. 3D 카메라와 같은 방향에서 가로와 세로를 따로 찍었습니다. */
export const VillagePicture = () => (
  <picture className={pictureClass}>
    <source media="(aspect-ratio < 1/1)" srcSet="/textures/village_home_tall.v2.webp" />
    <img alt="" className={imageClass} src="/textures/village_home.v2.webp" />
  </picture>
);

type VillageCoverProps = {
  /** 글 화면에서 그림이 시작하던 높이(px)입니다. 거기서부터 화면 전체로 커집니다. */
  from: number;
  isReady: boolean;
};

/** 사진을 누르면 먼저 길을 따라 다가가고, 첫 프레임이 그려지면 3D 구도까지 확대하며 넘깁니다. */
export const VillageCover = ({ from, isReady }: VillageCoverProps) => (
  <div
    aria-hidden="true"
    className={coverClass}
    data-ready={isReady}
    style={{ '--cover-from': `${from}px` } as CSSProperties}
  >
    <VillagePicture />
  </div>
);

const pictureClass = css({
  position: 'absolute',
  inset: '0',
});

const imageClass = css({
  position: 'absolute',
  insetInline: '0',
  // 소개 아래와 브라우저 막대 뒤까지 늘어난 3D 화면 모두 사진의 중심을 기준으로 자릅니다.
  top: '[50%]',
  translate: '[0 -50%]',
  width: 'full',
  height: '[100dvh]',
  maxWidth: '[none]',
  objectFit: 'cover',
});

const coverClass = css({
  position: 'absolute',
  inset: '0',
  overflow: 'hidden',
  backgroundColor: 'surface',
  pointerEvents: 'none',
  transition: '[opacity 240ms ease-out 80ms]',
  '&[data-ready="true"]': { opacity: '0' },
  _motionReduce: { transition: '[opacity 150ms ease-out]' },
  '@media (prefers-reduced-motion: no-preference)': {
    // 사진 윗변과 중심을 함께 옮겨 소개 영역이 열리는 동안 빈틈이 생기지 않게 합니다.
    '& picture': {
      clipPath: '[inset(0)]',
      transitionProperty: '[translate, clip-path]',
      transitionDuration: '[400ms]',
      transitionTimingFunction: '[cubic-bezier(0.22, 0.8, 0.18, 1)]',
      '@starting-style': {
        translate: '[0 calc(var(--cover-from) / 2)]',
        clipPath: '[inset(calc(var(--cover-from) / 2 + var(--scene-bleed, 0px)) 0 0)]',
      },
    },
    '& img': {
      // 화면이 다 열린 뒤에도 3D를 기다리는 동안 천천히 전진합니다.
      scale: '[1.2]',
      transition: '[scale 1600ms cubic-bezier(0.18, 0.6, 0.35, 1)]',
      '@starting-style': { scale: '[1]' },
    },
    // 촬영 때 넓힌 시야각만큼 되돌려 실제 카메라의 시야에 맞춥니다.
    '&[data-ready="true"] img': {
      scale: '[1.4]',
      transition: '[scale 340ms cubic-bezier(0.28, 0.8, 0.18, 1)]',
      '@media (aspect-ratio < 1/1)': { scale: '[1.29]' },
    },
  },
});
