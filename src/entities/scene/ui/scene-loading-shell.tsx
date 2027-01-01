'use client';

import React from 'react';
import { css, cx } from 'styled-system/css';

import { LoadingDots } from '@/shared/ui/loading/loading-dots';
import { srOnlyClass } from '@/shared/ui/styles/sr-only-style';

type SceneLoadingShellProps = Readonly<{
  className?: string;
  srLabel?: string;
  /** 장면 위에서는 잠시 뒤 화면 아래에 작은 흰 점을 표시합니다. */
  isSubtle?: boolean;
}>;

/**
 * 3D 화면과 모델을 기다리는 동안 로딩 상태를 안내합니다.
 */
export const SceneLoadingShell = ({
  className,
  srLabel = 'Loading 3D scene',
  isSubtle = false,
}: SceneLoadingShellProps) => (
  <div
    aria-atomic="true"
    aria-busy="true"
    aria-live="polite"
    className={cx(wrapperClass, className)}
    data-subtle={isSubtle}
    role="status"
  >
    <span className={srOnlyClass}>{srLabel}</span>
    <div aria-hidden="true" className={panelClass}>
      <LoadingDots dotClassName={isSubtle ? subtleDotClass : undefined} />
    </div>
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
