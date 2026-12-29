import React from 'react';
import { css, cx } from 'styled-system/css';

import { sceneIconButtonClass } from '@/entities/scene/ui/scene-glass';
import { ArrowUpIcon } from '@/shared/ui/icons/app-icons';

type SceneBackButtonProps = {
  className?: string;
  /** 화면에는 보이지 않고 보조 기술에만 읽어 줍니다. */
  label: string;
  onBack: () => void;
};

/** 가까이 들여다보다 물러나는 화살표입니다. 어느 장소에서나 로고 자리인 왼쪽 위에 놓습니다. */
export const SceneBackButton = ({ className, label, onBack }: SceneBackButtonProps) => (
  <button
    aria-label={label}
    className={cx(sceneIconButtonClass, className)}
    onClick={onBack}
    type="button"
  >
    <ArrowUpIcon aria-hidden="true" className={iconClass} color="current" size={26} />
  </button>
);

/**
 * 장면을 덮는 창 안에 화살표를 둘 때 씁니다. 초점이 창 안을 돌므로 `SceneBar`의 화살표를 함께 쓸 수 없습니다.
 * 자리는 `SceneBar`의 화살표와 같습니다.
 */
export const SceneBackCorner = (props: Omit<SceneBackButtonProps, 'className'>) => (
  <div className={cornerClass} data-scene-back="">
    <SceneBackButton {...props} />
  </div>
);

const iconClass = css({ flexShrink: '0', transform: '[rotate(-90deg)]' });

const cornerClass = css({
  position: 'absolute',
  top: '0',
  left: '0',
  zIndex: '2',
  boxSizing: 'border-box',
  display: 'flex',
  alignItems: 'center',
  height: '[var(--global-nav-height, 4.5rem)]',
  pt: '[env(safe-area-inset-top)]',
  pl: {
    base: '[max(var(--spacing-2), env(safe-area-inset-left))]',
    md: '[max(var(--spacing-4), env(safe-area-inset-left))]',
  },
  pointerEvents: 'none',
});
