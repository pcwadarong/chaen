import React, { type ReactNode } from 'react';
import { css } from 'styled-system/css';

import type { StickMove } from '@/entities/walker/model/walk-input';
import { WalkStick } from '@/entities/walker/ui/walk-stick';

type WalkOverlayProps = {
  /** 앞에 있는 것으로 할 수 있는 일입니다. 나타나면 보조 기술에 읽어 줍니다. */
  children?: ReactNode;
  /** 걷는 법입니다. 보조 기술에는 부르는 쪽이 따로 읽어 줍니다. */
  hint?: { keys: string; touch: string } | null;
  /** 조이스틱을 민 방향을 받습니다. 걷지 않는 동안 빼면 조이스틱이 사라집니다. */
  onStick?: (move: StickMove) => void;
};

/**
 * 걸어 다니는 화면의 아래쪽입니다. 조이스틱과, 앞에 있는 것의 버튼이나 걷는 법을 놓습니다.
 */
export const WalkOverlay = ({ children, hint, onStick }: WalkOverlayProps) => (
  <>
    <div aria-live="polite" className={areaClass}>
      {children}
      {hint ? (
        <WalkNotice isHidden>
          <span className={keyHintClass}>{hint.keys}</span>
          <span className={touchHintClass}>{hint.touch}</span>
        </WalkNotice>
      ) : null}
    </div>
    {onStick ? <WalkStick onMove={onStick} /> : null}
  </>
);

/**
 * 누를 수 없는 안내입니다.
 */
export const WalkNotice = ({
  children,
  isHidden,
}: {
  children: ReactNode;
  /** 보조 기술에 다른 곳에서 읽어 주면 참입니다. */
  isHidden?: boolean;
}) => (
  <p aria-hidden={isHidden} className={noticeClass}>
    {children}
  </p>
);

/* 터치 기기에서는 조이스틱 위에 두고, 가로로 들면 낮아서 조이스틱 옆에 둡니다. */
const areaClass = css({
  position: 'absolute',
  insetInline: '4',
  bottom: '[calc(var(--scene-bleed, 0px) + max(1.75rem, env(safe-area-inset-bottom)))]',
  display: 'flex',
  justifyContent: 'center',
  pointerEvents: 'none',
  '@media (any-pointer: coarse)': {
    bottom:
      '[calc(var(--scene-bleed, 0px) + max(1.75rem, env(safe-area-inset-bottom)) + var(--spacing-28))]',
  },
  '@media (any-pointer: coarse) and (orientation: landscape)': {
    bottom: '[calc(var(--scene-bleed, 0px) + max(1.75rem, env(safe-area-inset-bottom)))]',
  },
});

const noticeClass = css({
  px: '4',
  py: '2',
  borderRadius: 'xl',
  backgroundColor: '[rgb(20 21 26 / 0.62)]',
  color: 'white',
  fontSize: 'sm',
  textAlign: 'center',
  wordBreak: 'keep-all',
});

const keyHintClass = css({ '@media (pointer: coarse)': { display: 'none' } });

const touchHintClass = css({
  display: 'none',
  '@media (pointer: coarse)': { display: 'inline' },
});
