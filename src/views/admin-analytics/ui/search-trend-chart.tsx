'use client';

import React, { type KeyboardEvent, type PointerEvent, useState } from 'react';
import { css } from 'styled-system/css';

import type { AdminGoogleTrafficDay } from '@/entities/article/model/types';
import { srOnlyClass } from '@/shared/ui/styles/sr-only-style';
import { getNiceMax } from '@/views/admin-analytics/model/summarize-dashboard';

type SearchTrendChartProps = {
  days: readonly AdminGoogleTrafficDay[];
  metric: 'clicks' | 'impressions';
  metricLabel: string;
};

const VIEW_WIDTH = 100;
const VIEW_HEIGHT = 100;

/**
 * `YYYY-MM-DD`를 짧은 날짜로 바꿉니다.
 */
const formatDay = (date: string) => {
  const [, month, day] = date.split('-').map(Number);

  return `${month}월 ${day}일`;
};

/**
 * 하루 단위 검색 유입을 그린 선 그래프입니다.
 * 마우스나 방향키로 하루를 고르면 그날의 값을 보여줍니다.
 */
export const SearchTrendChart = ({ days, metric, metricLabel }: SearchTrendChartProps) => {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const values = days.map(day => day[metric]);
  const max = getNiceMax(values);
  const lastIndex = days.length - 1;
  const toX = (index: number) => (lastIndex > 0 ? (index / lastIndex) * VIEW_WIDTH : 0);
  const toY = (value: number) => VIEW_HEIGHT - (value / max) * VIEW_HEIGHT;
  const line = values
    .map((value, index) => `${index === 0 ? 'M' : 'L'}${toX(index)} ${toY(value)}`)
    .join('');
  const activeDay = activeIndex === null ? undefined : days[activeIndex];

  /**
   * 포인터와 가장 가까운 날을 고릅니다.
   */
  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (event.clientX - left) / width));

    setActiveIndex(Math.round(ratio * lastIndex));
  };

  /**
   * 좌우 방향키로 하루씩 옮깁니다.
   */
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;

    event.preventDefault();
    setActiveIndex(current => Math.min(lastIndex, Math.max(0, (current ?? lastIndex) + step)));
  };

  return (
    <figure className={figureClass}>
      <div
        aria-label={`날짜별 ${metricLabel}. 좌우 방향키로 하루씩 볼 수 있어요`}
        aria-valuemax={lastIndex}
        aria-valuemin={0}
        aria-valuenow={activeIndex ?? lastIndex}
        aria-valuetext={`${formatDay(days[activeIndex ?? lastIndex].date)} ${days[activeIndex ?? lastIndex][metric]}`}
        className={plotClass}
        onBlur={() => setActiveIndex(null)}
        onKeyDown={handleKeyDown}
        onPointerLeave={() => setActiveIndex(null)}
        onPointerMove={handlePointerMove}
        role="slider"
        tabIndex={0}
      >
        {[max, max / 2, 0].map(tick => (
          <span aria-hidden className={gridLineClass} key={tick} style={{ top: `${toY(tick)}%` }}>
            {Number.isInteger(tick) && tick > 0 ? tick.toLocaleString('ko-KR') : null}
          </span>
        ))}
        <svg
          aria-hidden
          className={svgClass}
          preserveAspectRatio="none"
          viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        >
          <path
            className={areaClass}
            d={`${line}L${VIEW_WIDTH} ${VIEW_HEIGHT}L0 ${VIEW_HEIGHT}Z`}
          />
          <path className={lineClass} d={line} vectorEffect="non-scaling-stroke" />
        </svg>
        {activeDay && activeIndex !== null ? (
          <>
            <span aria-hidden className={crosshairClass} style={{ left: `${toX(activeIndex)}%` }} />
            <span
              aria-hidden
              className={dotClass}
              style={{ left: `${toX(activeIndex)}%`, top: `${toY(activeDay[metric])}%` }}
            />
            <span
              aria-hidden
              className={tooltipClass}
              style={{
                left: `${toX(activeIndex)}%`,
                // 양 끝에서도 상자가 그래프 밖으로 나가지 않게 기준점을 함께 옮깁니다.
                transform: `translateX(-${toX(activeIndex)}%)`,
              }}
            >
              <b>{activeDay[metric].toLocaleString('ko-KR')}</b>
              <small>{formatDay(activeDay.date)}</small>
            </span>
          </>
        ) : null}
      </div>
      <p aria-hidden className={axisClass}>
        <span>{formatDay(days[0].date)}</span>
        <span>{formatDay(days[lastIndex].date)}</span>
      </p>
      <table className={srOnlyClass}>
        <caption>날짜별 {metricLabel}</caption>
        <tbody>
          {days.map(day => (
            <tr key={day.date}>
              <th scope="row">{formatDay(day.date)}</th>
              <td>{day[metric]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
};

const figureClass = css({ position: 'relative', m: '0' });

const plotClass = css({
  position: 'relative',
  height: '[12rem]',
  cursor: 'crosshair',
  touchAction: 'pan-y',
  _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[6px]' },
  _mobileLargeDown: { height: '[10rem]' },
});

const gridLineClass = css({
  position: 'absolute',
  insetInline: '0',
  borderTop: '[1px solid var(--colors-surface-muted)]',
  pt: '1',
  color: 'muted',
  fontSize: 'xs',
  lineHeight: 'none',
  pointerEvents: 'none',
});

const svgClass = css({
  position: 'absolute',
  inset: '0',
  width: 'full',
  height: 'full',
  overflow: 'visible',
  color: { base: 'blue.500', _dark: 'blue.400' },
});

const areaClass = css({ fill: '[currentColor]', opacity: '0.08' });

const lineClass = css({
  fill: '[none]',
  stroke: '[currentColor]',
  strokeWidth: '[2]',
  strokeLinejoin: 'round',
  strokeLinecap: 'round',
});

const crosshairClass = css({
  position: 'absolute',
  insetBlock: '0',
  width: '[1px]',
  background: 'border',
  pointerEvents: 'none',
});

const dotClass = css({
  position: 'absolute',
  width: '2.5',
  height: '2.5',
  borderRadius: 'full',
  background: { base: 'blue.500', _dark: 'blue.400' },
  outline: '[2px solid var(--colors-surface)]',
  translate: '[-50% -50%]',
  pointerEvents: 'none',
});

const tooltipClass = css({
  position: 'absolute',
  top: '-2',
  display: 'inline-flex',
  alignItems: 'baseline',
  gap: '2',
  px: '3',
  py: '1.5',
  borderRadius: 'lg',
  background: 'text',
  color: 'surface',
  fontSize: 'sm',
  fontVariantNumeric: 'tabular-nums',
  whiteSpace: 'nowrap',
  pointerEvents: 'none',
  '& small': { fontSize: 'xs', opacity: '0.7' },
});

const axisClass = css({
  display: 'flex',
  justifyContent: 'space-between',
  m: '0',
  mt: '3',
  color: 'muted',
  fontSize: 'xs',
});
