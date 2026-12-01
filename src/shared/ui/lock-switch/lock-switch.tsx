'use client';

import React from 'react';
import { css, cva } from 'styled-system/css';

import { LockIcon } from '@/shared/ui/icons/app-icons';

type LockSwitchProps = {
  disabled?: boolean;
  isOpen: boolean;
  label: string;
  onChange: (isOpen: boolean) => void;
};

/**
 * 열림과 닫힘을 바꾸는 스위치입니다. 닫혀 있을 때만 손잡이에 자물쇠가 보입니다.
 */
export const LockSwitch = ({ disabled, isOpen, label, onChange }: LockSwitchProps) => (
  <button
    aria-checked={isOpen}
    aria-label={label}
    className={switchClass}
    disabled={disabled}
    onClick={event => {
      event.stopPropagation();
      onChange(!isOpen);
    }}
    role="switch"
    type="button"
  >
    <span className={trackClass({ isOpen })}>
      <span className={knobClass({ isOpen })}>
        {isOpen ? null : <LockIcon aria-hidden color="current" size={11} />}
      </span>
    </span>
  </button>
);

/** 보이는 크기는 작아도 손가락으로 누를 수 있는 넓이를 확보합니다. */
const switchClass = css({
  flex: 'none',
  display: 'inline-grid',
  placeItems: 'center',
  minWidth: '11',
  minHeight: '10',
  borderRadius: 'full',
  cursor: 'pointer',
  touchAction: 'manipulation',
  _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[-2px]' },
  _disabled: { opacity: '0.5', cursor: 'not-allowed' },
});

const trackClass = cva({
  base: {
    width: '9',
    height: '[1.375rem]',
    padding: '[3px]',
    borderRadius: 'full',
    transition: '[background-color 150ms ease]',
    _motionReduce: { transition: '[none]' },
  },
  variants: {
    isOpen: {
      false: { background: { base: 'zinc.400', _dark: 'zinc.600' } },
      true: { background: 'text' },
    },
  },
});

const knobClass = cva({
  base: {
    display: 'grid',
    placeItems: 'center',
    width: '4',
    height: '4',
    borderRadius: 'full',
    background: 'surface',
    color: 'text',
    transition: '[transform 150ms ease-out]',
    _motionReduce: { transition: '[none]' },
    '& [stroke]': { strokeWidth: '[2.5]' },
  },
  variants: { isOpen: { false: {}, true: { transform: 'translateX(0.875rem)' } } },
});
