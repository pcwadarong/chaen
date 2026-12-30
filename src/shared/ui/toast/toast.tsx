'use client';

import React from 'react';
import { css, cva, cx } from 'styled-system/css';

import { Button } from '@/shared/ui/button/button';
import { ReportIcon } from '@/shared/ui/icons/app-icons';
import { XButton } from '@/shared/ui/x-button/x-button';

export type ToastItem = {
  /** 알림에서 바로 할 수 있는 일입니다. */
  action?: { label: string; onSelect: () => void };
  description?: string;
  id: string;
  message: string;
  tone: 'error' | 'info' | 'success';
};

type ToastViewportProps = {
  closeLabel?: string;
  items: ToastItem[];
  onClose?: (id: string) => void;
};

/**
 * 전역 상태 없이 페이지 단위에서 사용할 수 있는 간단한 토스트 뷰포트입니다.
 */
export const ToastViewport = ({ closeLabel: _closeLabel, items, onClose }: ToastViewportProps) => (
  <div aria-live="polite" className={viewportClass}>
    {items.map(item => (
      <div
        className={toastRecipe({ tone: item.tone })}
        key={item.id}
        role={item.tone === 'error' ? 'alert' : 'status'}
      >
        <span aria-hidden className={cx(toneIconClass, toneIconRecipe({ tone: item.tone }))}>
          <ReportIcon color="current" size="lg" />
        </span>
        <div className={contentClass}>
          <p className={titleClass}>{item.message}</p>
          {item.description ? <p className={descriptionClass}>{item.description}</p> : null}
          {item.action ? (
            <Button className={actionClass} onClick={item.action.onSelect} size="sm">
              {item.action.label}
            </Button>
          ) : null}
        </div>
        {onClose ? (
          <XButton ariaLabel={_closeLabel ?? 'Close'} onClick={() => onClose(item.id)} />
        ) : null}
      </div>
    ))}
  </div>
);

const viewportClass = css({
  position: 'fixed',
  right: '[max(var(--spacing-4), env(safe-area-inset-right))]',
  bottom: '[max(var(--spacing-4), env(safe-area-inset-bottom))]',
  zIndex: '70',
  display: 'grid',
  gap: '3',
  width: '[min(24rem, calc(100vw - 1.5rem))]',
  _mobileLargeDown: {
    right: '[max(var(--spacing-3), env(safe-area-inset-right))]',
    bottom: '[max(var(--spacing-3), env(safe-area-inset-bottom))]',
  },
});

const toastRecipe = cva({
  base: {
    display: 'flex',
    gap: '2',
    borderRadius: '2xl',
    borderWidth: '1px',
    borderStyle: 'solid',
    backgroundColor: 'surface',
    color: 'text',
    px: '4',
    py: '4',
    boxShadow: 'floating',
  },
  variants: {
    tone: {
      error: {
        borderColor: {
          base: 'red.200',
          _dark: 'red.800',
        },
        backgroundColor: {
          base: 'red.50',
          _dark: 'gray.900',
        },
      },
      info: {
        borderColor: {
          base: 'blue.100',
          _dark: 'blue.800',
        },
        backgroundColor: {
          base: 'blue.50',
          _dark: 'gray.900',
        },
      },
      success: {
        borderColor: {
          base: 'green.200',
          _dark: 'green.800',
        },
        backgroundColor: {
          base: 'green.50',
          _dark: 'gray.900',
        },
      },
    },
  },
});

const toneIconClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
});

const toneIconRecipe = cva({
  variants: {
    tone: {
      error: {
        color: 'error',
      },
      info: {
        color: {
          base: 'blue.400',
          _dark: 'blue.300',
        },
      },
      success: {
        color: 'success',
      },
    },
  },
});

const contentClass = css({
  display: 'grid',
  gap: '1',
  alignItems: 'center',
});

const actionClass = css({ justifySelf: 'start', mt: '2' });

const titleClass = css({
  fontSize: 'lg',
  lineHeight: 'tight',
  fontWeight: '[700]',
  letterSpacing: '[-0.02em]',
  color: 'text',
});

const descriptionClass = css({
  m: '0',
  fontSize: 'sm',
  lineHeight: 'relaxed',
  letterSpacing: '[-0.01em]',
  color: {
    base: 'muted',
    _dark: 'gray.300',
  },
});
