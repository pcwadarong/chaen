'use client';

import React from 'react';
import { css, cva } from 'styled-system/css';

import {
  WORK_HALL_IDS,
  WORK_HALL_LABELS,
  type WorkHallId,
} from '@/features/manage-gallery/model/works';

type WorksBarProps = {
  countByHall: Readonly<Record<WorkHallId, number>>;
  hallId: WorkHallId | null;
  onChange: (hallId: WorkHallId | null) => void;
};

/**
 * 전체 또는 한 관의 작품만 골라 보는 목록입니다.
 */
export const WorksBar = ({ countByHall, hallId, onChange }: WorksBarProps) => {
  const total = WORK_HALL_IDS.reduce((sum, id) => sum + countByHall[id], 0);

  return (
    <div aria-label="보는 관" className={listClass} role="group">
      {[null, ...WORK_HALL_IDS].map(id => (
        <button
          aria-pressed={id === hallId}
          className={itemClass({ isActive: id === hallId })}
          key={id ?? 'all'}
          onClick={() => onChange(id)}
          type="button"
        >
          {id ? WORK_HALL_LABELS[id] : '전체'}
          {id === hallId ? (
            <small className={countClass}>{id ? countByHall[id] : total}</small>
          ) : null}
        </button>
      ))}
    </div>
  );
};

const listClass = css({
  display: 'flex',
  gap: '5',
  minWidth: '0',
  overflowX: 'auto',
  scrollbarWidth: '[none]',
  '&::-webkit-scrollbar': { display: 'none' },
});

const itemClass = cva({
  base: {
    flex: 'none',
    minHeight: '10',
    fontSize: 'sm',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    touchAction: 'manipulation',
    _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[-2px]' },
  },
  variants: {
    isActive: {
      false: { color: 'muted', '@media (hover: hover)': { _hover: { color: 'text' } } },
      true: { color: 'text', fontWeight: 'semibold' },
    },
  },
});

const countClass = css({
  ml: '1',
  color: 'muted',
  fontSize: 'xs',
  fontWeight: 'normal',
  fontVariantNumeric: 'tabular-nums',
});
