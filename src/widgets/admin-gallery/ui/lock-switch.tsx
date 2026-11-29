'use client';

import React from 'react';
import { css, cva } from 'styled-system/css';

import { LockIcon, LockOpenIcon } from '@/shared/ui/icons/app-icons';

type LockSwitchProps = {
  disabled?: boolean;
  isOpen: boolean;
  label: string;
  onChange: (isOpen: boolean) => void;
  size?: 'md' | 'sm';
};

/**
 * 열림과 닫힘을 바꾸는 자물쇠 스위치입니다.
 */
export const LockSwitch = ({ disabled, isOpen, label, onChange, size = 'md' }: LockSwitchProps) => (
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
    <span className={sideClass({ isActive: isOpen, size })}>
      <LockOpenIcon aria-hidden color="current" size="sm" />
    </span>
    <span className={sideClass({ isActive: !isOpen, size })}>
      <LockIcon aria-hidden color="current" size="sm" />
    </span>
  </button>
);

const switchClass = css({
  flex: 'none',
  display: 'inline-flex',
  gap: '0.5',
  padding: '[0.1875rem]',
  borderRadius: 'full',
  border: '[1px solid var(--colors-border)]',
  background: 'surfaceMuted',
  cursor: 'pointer',
  touchAction: 'manipulation',
  _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[2px]' },
  _disabled: { opacity: '0.5', cursor: 'not-allowed' },
});

const sideClass = cva({
  base: {
    display: 'grid',
    placeItems: 'center',
    borderRadius: 'full',
    color: 'muted',
    transition: '[background-color 150ms ease, color 150ms ease]',
  },
  variants: {
    isActive: { false: {}, true: { background: 'surface', color: 'text' } },
    size: { md: { width: '8', height: '7' }, sm: { width: '8', height: '6' } },
  },
});
