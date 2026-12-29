import React from 'react';
import { css, cx } from 'styled-system/css';

import { sceneGlassPillClass, sceneGlassThemeClass } from '@/entities/scene/ui/scene-glass';

type ScenePagerProps = {
  canGoNext: boolean;
  canGoPrevious: boolean;
  nextLabel: string;
  onTurn: (direction: 1 | -1) => void;
  /** 1부터 셉니다. */
  page: number;
  /** 모두 몇 장인지 아직 모르면 비웁니다. */
  pageCount?: number | null;
  previousLabel: string;
};

/** 장면 속 노트나 게시판을 한 장씩 넘기는 알약입니다. 넘길 수 없는 쪽도 초점을 잃지 않게 자리에 둡니다. */
export const ScenePager = ({
  canGoNext,
  canGoPrevious,
  nextLabel,
  onTurn,
  page,
  pageCount,
  previousLabel,
}: ScenePagerProps) => (
  <div className={cx(sceneGlassThemeClass, sceneGlassPillClass, rowClass)}>
    <button
      aria-disabled={!canGoPrevious}
      aria-label={previousLabel}
      className={arrowClass}
      onClick={() => {
        if (canGoPrevious) onTurn(-1);
      }}
      type="button"
    >
      ←
    </button>
    <span aria-live="polite">
      {page}
      {pageCount != null && ` / ${pageCount}`}
    </span>
    <button
      aria-disabled={!canGoNext}
      aria-label={nextLabel}
      className={arrowClass}
      onClick={() => {
        if (canGoNext) onTurn(1);
      }}
      type="button"
    >
      →
    </button>
  </div>
);

const rowClass = css({
  display: 'flex',
  gap: '2',
  alignItems: 'center',
  padding: '1',
  fontSize: 'sm',
  fontWeight: 'semibold',
  fontVariantNumeric: 'tabular-nums',
  pointerEvents: 'auto',
});

const arrowClass = css({
  cursor: 'pointer',
  width: '11',
  height: '11',
  fontSize: 'xl',
  borderRadius: 'full',
  '&[aria-disabled="true"]': { opacity: '0.4', cursor: 'default' },
  '@media (hover: hover)': {
    '&[aria-disabled="false"]:hover': { backgroundColor: 'surfaceMuted' },
  },
});
