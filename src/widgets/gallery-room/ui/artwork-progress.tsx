import React from 'react';
import { css, cx } from 'styled-system/css';

/**
 * 몇 번째 작품인지 숫자와 가는 선으로 보여줍니다. 읽어 주는 문장은 쓰는 곳에서 따로 둡니다.
 */
export const ArtworkProgress = ({
  className,
  count,
  index,
}: {
  className?: string;
  count: number;
  index: number;
}) => (
  <span aria-hidden="true" className={cx(progressClass, className)}>
    <span>{index + 1}</span>
    <span className={trackClass}>
      <span
        className={fillClass}
        style={{ transform: `scaleX(${count > 0 ? (index + 1) / count : 0})` }}
      />
    </span>
    <span>{count}</span>
  </span>
);

const progressClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '3',
  fontSize: 'xs',
  fontVariantNumeric: 'tabular-nums',
  lineHeight: 'none',
});

const trackClass = css({
  position: 'relative',
  width: '20',
  height: '[1px]',
  background: '[color-mix(in srgb, currentColor 28%, transparent)]',
});

const fillClass = css({
  position: 'absolute',
  inset: '0',
  background: '[currentColor]',
  transformOrigin: 'left',
  transition: '[transform 280ms cubic-bezier(0.23, 1, 0.32, 1)]',
  _motionReduce: { transition: '[none]' },
});
