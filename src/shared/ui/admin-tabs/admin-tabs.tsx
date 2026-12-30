import React from 'react';
import { css, cva } from 'styled-system/css';

type AdminTabsProps<T extends string> = {
  label: string;
  onChange: (value: T) => void;
  options: readonly { count?: number; label: string; value: T }[];
  value: T;
};

/**
 * 한 화면 안에서 목록을 바꾸는 글자 탭입니다. 설정을 고르는 `Segmented`와 헷갈리지 않게 상자를 두지 않습니다.
 */
export const AdminTabs = <T extends string>({
  label,
  onChange,
  options,
  value,
}: AdminTabsProps<T>) => (
  <div aria-label={label} className={listClass} role="group">
    {options.map(({ count, label: optionLabel, value: optionValue }) => (
      <button
        aria-pressed={optionValue === value}
        className={itemClass({ isActive: optionValue === value })}
        key={optionValue}
        onClick={() => onChange(optionValue)}
        type="button"
      >
        {optionLabel} {count === undefined ? null : <small className={countClass}>{count}</small>}
      </button>
    ))}
  </div>
);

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
  color: 'muted',
  fontSize: 'xs',
  fontWeight: 'normal',
  fontVariantNumeric: 'tabular-nums',
});
