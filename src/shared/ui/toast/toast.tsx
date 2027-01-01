'use client';

import React, { type ReactNode, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { css, cva, cx } from 'styled-system/css';

import { Button } from '@/shared/ui/button/button';
import { iconButtonClass } from '@/shared/ui/icon-button/icon-button';
import { CheckIcon, CloseIcon, ReportIcon } from '@/shared/ui/icons/app-icons';

export type ToastItem = {
  /** 알림에서 바로 할 수 있는 일입니다. */
  action?: { label: string; onSelect: () => void };
  description?: string;
  id: string;
  message: string;
  tone: 'error' | 'info' | 'success';
};

type ToastViewportProps = {
  closeLabel: string;
  items: ToastItem[];
  onClose: (id: string) => void;
};

/** 짧은 한 줄을 읽기에 넉넉한 시간입니다. */
const SUCCESS_TOAST_MS = 3000;
const TOAST_ROOT_ID = 'toast-root';

/**
 * 알림을 모두 모아 그리는 자리를 찾고, 없으면 만듭니다.
 * 한 화면에 `ToastViewport`가 둘이어도 서로 겹치지 않고 쌓입니다.
 */
const getToastRoot = (): HTMLElement => {
  const existing = document.getElementById(TOAST_ROOT_ID);
  if (existing) return existing;

  const root = document.createElement('div');
  root.id = TOAST_ROOT_ID;
  root.className = rootClass;
  root.setAttribute('aria-live', 'polite');
  document.body.append(root);

  return root;
};

/**
 * 우하단 알림입니다. 열려 있는 창보다 위에 그립니다.
 * 성공은 잠시 뒤 저절로 닫고, 실패와 안내는 읽고 조치할 수 있게 직접 닫을 때까지 남깁니다.
 */
export const ToastViewport = ({ closeLabel, items, onClose }: ToastViewportProps) => {
  const [root, setRoot] = useState<HTMLElement | null>(null);

  useEffect(() => setRoot(getToastRoot()), []);

  if (!root) return null;

  return createPortal(
    items.map(item => (
      <Toast closeLabel={closeLabel} item={item} key={item.id} onClose={onClose} />
    )),
    root,
  );
};

type ToastProps = {
  closeLabel: string;
  item: ToastItem;
  onClose: (id: string) => void;
};

/**
 * 알림 하나입니다. 읽거나 누르려고 가리키는 동안에는 닫지 않습니다.
 */
const Toast = ({ closeLabel, item, onClose }: ToastProps) => {
  const { action, description, id, message, tone } = item;
  const [isFocused, setIsFocused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const isHeld = isFocused || isHovered;
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (tone !== 'success' || isHeld) return;

    const timeoutId = window.setTimeout(() => onCloseRef.current(id), SUCCESS_TOAST_MS);

    return () => window.clearTimeout(timeoutId);
  }, [id, isHeld, tone]);

  return (
    <div
      className={toastClass}
      onBlur={() => setIsFocused(false)}
      onFocus={() => setIsFocused(true)}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      <span aria-hidden className={iconClass({ tone })}>
        {TONE_ICON[tone]}
      </span>
      <div className={contentClass}>
        <p className={messageClass}>{message}</p>
        {description ? <p className={descriptionClass}>{description}</p> : null}
        {action ? (
          <Button className={actionClass} onClick={action.onSelect} size="sm">
            {action.label}
          </Button>
        ) : null}
      </div>
      <button
        aria-label={closeLabel}
        className={cx(iconButtonClass({ size: 'sm', tone: 'ghost' }), closeClass)}
        onClick={() => onClose(id)}
        type="button"
      >
        <CloseIcon aria-hidden color="muted" />
      </button>
    </div>
  );
};

const TONE_ICON: Record<ToastItem['tone'], ReactNode> = {
  error: <ReportIcon color="current" size="md" />,
  info: <ReportIcon color="current" size="md" />,
  success: <CheckIcon color="current" size="md" />,
};

const rootClass = css({
  position: 'fixed',
  right: '[max(var(--spacing-4), env(safe-area-inset-right))]',
  bottom: '[max(var(--spacing-4), env(safe-area-inset-bottom))]',
  // 가장 위에 뜨는 창(이미지 뷰어, 1300)에도 가려지지 않아야 합니다.
  zIndex: '1400',
  display: 'grid',
  justifyItems: 'end',
  gap: '2',
  width: '[min(24rem, calc(100vw - 2rem))]',
  // 짧은 알림 옆의 빈 자리가 뒤의 버튼을 막지 않게 합니다.
  pointerEvents: 'none',
});

const toastClass = css({
  display: 'flex',
  alignItems: 'flex-start',
  gap: '2',
  maxWidth: 'full',
  p: '2',
  pl: '4',
  borderWidth: '1px',
  borderStyle: 'solid',
  borderColor: { base: 'surfaceMuted', _dark: 'border' },
  borderRadius: '2xl',
  background: 'surface',
  color: 'text',
  boxShadow: 'floating',
  pointerEvents: 'auto',
  _mobileLargeDown: { width: 'full' },
  _motionSafe: { animation: '[toast-rise 180ms ease-out]' },
});

/** 닫기 버튼과 높이를 맞춰, 한 줄일 때 아이콘과 글과 버튼이 한 선에 놓입니다. */
const iconClass = cva({
  base: { flex: 'none', display: 'grid', placeItems: 'center', height: '8' },
  variants: {
    tone: {
      error: { color: 'error' },
      info: { color: 'primary' },
      success: { color: 'success' },
    },
  },
});

const contentClass = css({ flex: '1', minWidth: '0', py: '1.5', fontSize: 'sm' });

const messageClass = css({ fontWeight: 'medium', lineHeight: 'snug', wordBreak: 'keep-all' });

const descriptionClass = css({
  mt: '1',
  color: 'muted',
  lineHeight: 'relaxed',
  wordBreak: 'keep-all',
});

const actionClass = css({ mt: '3' });

const closeClass = css({ ml: '1' });
