'use client';

import React, { type ReactNode } from 'react';
import { cva } from 'styled-system/css';

type SegmentedProps<T extends string> = {
  isFull?: boolean;
  label: string;
  onChange: (value: T) => void;
  options: readonly { ariaLabel?: string; label: ReactNode; value: T }[];
  value: T | null;
};

/**
 * 몇 가지 중 하나를 고르는 알약 모양 선택입니다.
 */
export const Segmented = <T extends string>({
  isFull = false,
  label,
  onChange,
  options,
  value,
}: SegmentedProps<T>) => (
  <div aria-label={label} className={rootClass({ isFull })} role="group">
    {options.map(option => (
      <button
        aria-label={option.ariaLabel}
        aria-pressed={option.value === value}
        className={optionClass({ isActive: option.value === value, isFull })}
        key={option.value}
        onClick={() => onChange(option.value)}
        type="button"
      >
        {option.label}
      </button>
    ))}
  </div>
);

const rootClass = cva({
  base: {
    flex: 'none',
    padding: '[0.1875rem]',
    borderRadius: 'full',
    border: '[1px solid var(--colors-border)]',
    background: 'surfaceMuted',
  },
  variants: {
    isFull: {
      false: { display: 'inline-flex', width: '[fit-content]' },
      true: { display: 'grid', gridAutoFlow: 'column', gridAutoColumns: '[1fr]', width: 'full' },
    },
  },
});

const optionClass = cva({
  base: {
    display: 'grid',
    placeItems: 'center',
    minHeight: '9',
    borderRadius: 'full',
    color: 'muted',
    cursor: 'pointer',
    touchAction: 'manipulation',
    transition: '[background-color 150ms ease, color 150ms ease]',
    _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[1px]' },
  },
  variants: {
    isActive: {
      false: { '@media (hover: hover)': { _hover: { color: 'text' } } },
      true: { background: 'surface', color: 'text', fontWeight: 'semibold' },
    },
    isFull: { false: { px: '4' }, true: { px: '1', fontSize: 'sm' } },
  },
});
