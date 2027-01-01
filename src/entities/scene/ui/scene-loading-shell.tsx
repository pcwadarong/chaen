'use client';

import React from 'react';
import { css, cx } from 'styled-system/css';

import { LoadingDots } from '@/shared/ui/loading/loading-dots';
import { srOnlyClass } from '@/shared/ui/styles/sr-only-style';

type SceneLoadingShellProps = Readonly<{
  className?: string;
  srLabel?: string;
  /** 도착할 곳을 기다리는 동안 발자국 아래에 표시할 안내입니다. */
  caption?: string;
  /** 장면 위에서는 잠시 뒤 화면 아래에 작은 흰 점을 표시합니다. */
  isSubtle?: boolean;
}>;

/**
 * 3D 화면과 모델을 기다리는 동안 로딩 상태를 안내합니다.
 */
export const SceneLoadingShell = ({
  className,
  caption,
  srLabel,
  isSubtle = false,
}: SceneLoadingShellProps) => (
  <div
    aria-atomic="true"
    aria-busy={caption ? undefined : true}
    aria-live="polite"
    className={cx(wrapperClass, className)}
    data-subtle={isSubtle}
    role="status"
  >
    {/* 마을 풍경을 묘사하는 문구가 바뀌어도 화면 읽기 프로그램에는 입장 상태만 한 번 전합니다. */}
    {caption && srLabel && <span className={srOnlyClass}>{srLabel}</span>}
    {caption ? (
      <span aria-hidden={srLabel ? true : undefined} className={captionClass}>
        <svg aria-hidden="true" className={stepsClass} viewBox="0 0 28 28" fill="currentColor">
          <path d="M4 16C3 13 3 10 4 7C5 4 9 4 11 7C12 9 12 12 11 15ZM4.5 18L11 17C12 21 11 23 9 23S5 22 4.5 18Z" />
          <path d="M17 12C16 9 16 6 17 4C19 1 23 1 24 4C25 7 25 10 24 13ZM17 14L23.5 15C23 19 21 20 19 20S16 18 17 14Z" />
        </svg>
        <span key={caption} className={messageClass}>
          {caption}
        </span>
      </span>
    ) : (
      <>
        <span className={srOnlyClass}>{srLabel ?? 'Loading 3D scene'}</span>
        <div aria-hidden="true" className={panelClass}>
          <LoadingDots dotClassName={isSubtle ? subtleDotClass : undefined} />
        </div>
      </>
    )}
  </div>
);

const wrapperClass = css({
  width: 'full',
  height: 'full',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '6',
  // 짧은 진입에는 점이 깜빡이지 않도록 점의 표시만 늦춥니다.
  '&[data-subtle=true]': {
    position: 'absolute',
    inset: '0',
    pointerEvents: 'none',
    alignItems: 'flex-end',
    pb: '[calc(4dvh + var(--scene-bleed, 0px))]',
    transition: '[opacity 160ms ease-out 450ms]',
    '@starting-style': { opacity: '0' },
  },
});

const captionClass = css({
  display: 'inline-flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: '3',
  color: '[#fff3d9]',
  fontSize: 'sm',
  fontWeight: 'medium',
  // 짧은 이동은 덮개만 지나가고, 기다림이 길어질 때만 발자국과 안내가 나타납니다.
  transition: '[opacity 160ms ease-out 600ms]',
  '@starting-style': { opacity: '0' },
});

const messageClass = css({
  textAlign: 'center',
  '@media (prefers-reduced-motion: no-preference)': {
    transition: '[opacity 180ms ease-out]',
    '@starting-style': { opacity: '0' },
  },
});

const stepsClass = css({
  width: '9',
  height: '9',
  '@media (prefers-reduced-motion: no-preference)': {
    '& path': { animation: '[scene-footstep 920ms ease-in-out infinite]' },
    '& path:last-child': { animationDelay: '[-460ms]' },
  },
});

const subtleDotClass = css({
  '&&': {
    width: '1.5',
    height: '1.5',
    backgroundColor: 'white',
    boxShadow: '[0 1px 5px rgba(0,0,0,.4)]',
    _motionReduce: { animation: '[none]' },
  },
});

const panelClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  px: '6',
  py: '5',
});
