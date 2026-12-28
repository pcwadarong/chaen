'use client';

import { useTranslations } from 'next-intl';
import React, { type PropsWithChildren, useRef } from 'react';
import { css, cx } from 'styled-system/css';

import { useBodyScrollLock } from '@/shared/lib/react/use-body-scroll-lock';
import { useDialogFocusManagement } from '@/shared/lib/react/use-dialog-focus-management';
import { XButton } from '@/shared/ui/x-button/x-button';

type LabViewerProps = PropsWithChildren<{
  className: string;
  title: string;
  onClose: () => void;
  onKeyDown: React.KeyboardEventHandler<HTMLElement>;
}>;

/** 연구실 위에 여는 관측대와 노트의 공통 포커스와 닫기 동작입니다. */
export const LabViewer = ({ children, className, title, onClose, onKeyDown }: LabViewerProps) => {
  const frame = useRef<HTMLElement>(null);
  const t = useTranslations('Lab');
  useDialogFocusManagement({ containerRef: frame, isEnabled: true, onEscape: onClose });
  useBodyScrollLock(true);
  return (
    <section
      role="dialog"
      aria-modal="true"
      aria-label={title}
      tabIndex={-1}
      ref={frame}
      className={cx(viewerClass, className)}
      onKeyDown={onKeyDown}
    >
      <XButton ariaLabel={t('close')} className={closeClass} onClick={onClose} />
      {children}
    </section>
  );
};

const viewerClass = css({
  position: 'absolute',
  insetInline: '0',
  insetBlock: '[var(--scene-bleed, 0px)]',
  zIndex: '100',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  overflow: 'auto',
  overscrollBehavior: 'contain',
  pt: '[max(1rem,env(safe-area-inset-top))]',
  pb: '[max(1rem,env(safe-area-inset-bottom))]',
  px: '[1rem]',
  '& :focus-visible': { outline: '[2px solid currentColor]', outlineOffset: '[0.22rem]' },
});
const closeClass = css({
  '&&': {
    position: 'absolute',
    top: '[max(0.8rem,env(safe-area-inset-top))]',
    right: '[max(0.8rem,env(safe-area-inset-right))]',
    zIndex: 2,
    w: '[2.75rem]',
    h: '[2.75rem]',
    borderRadius: 'full',
    bg: '[#231913]',
    color: '[#ffedbf]',
    border: '[1px solid #e5be7c]',
    _hover: { bg: '[#564535]' },
  },
});
