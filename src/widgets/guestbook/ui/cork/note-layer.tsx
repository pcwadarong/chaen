'use client';

import React, { type ReactNode, type RefObject, useRef } from 'react';
import { css } from 'styled-system/css';
import { useTranslations } from 'use-intl';

import { NotePaper } from '@/entities/guestbook/ui/note-paper';
import { SceneBackCorner } from '@/entities/scene/ui/scene-back-button';
import { useBackdropDismiss } from '@/shared/lib/react/use-backdrop-dismiss';
import { useDialogFocusManagement } from '@/shared/lib/react/use-dialog-focus-management';

type NoteLayerProps = {
  children: ReactNode;
  initialFocusRef?: RefObject<HTMLElement | null>;
  /** 닫아도 쓰던 글이 남도록, 내용은 그대로 두고 숨기기만 합니다. */
  isOpen?: boolean;
  label: string;
  onClose: () => void;
  paperId: string;
};

/** 게시판에서 떼어 눈앞에 든 쪽지 한 장입니다. 화살표, 바깥, `Escape`로 게시판에 되돌립니다. */
export const NoteLayer = ({
  children,
  initialFocusRef,
  isOpen = true,
  label,
  onClose,
  paperId,
}: NoteLayerProps) => {
  const t = useTranslations('Guest');
  const frame = useRef<HTMLDivElement>(null);
  const backdrop = useBackdropDismiss(onClose);
  useDialogFocusManagement({
    containerRef: frame,
    initialFocusRef,
    isEnabled: isOpen,
    onEscape: onClose,
  });

  return (
    <div
      aria-label={label}
      aria-modal="true"
      className={layerClass}
      data-open={isOpen}
      {...backdrop}
      ref={frame}
      role="dialog"
      tabIndex={-1}
    >
      <SceneBackCorner label={t('backToBoard')} onBack={onClose} />
      <NotePaper className={paperClass} id={paperId}>
        <div className={scrollClass}>{children}</div>
      </NotePaper>
    </div>
  );
};

const layerClass = css({
  position: 'absolute',
  inset: '0',
  zIndex: '3',
  boxSizing: 'border-box',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'safe center',
  pt: '[calc(var(--global-nav-height, 4.5rem) + var(--spacing-3))]',
  pb: '[max(var(--spacing-6), env(safe-area-inset-bottom))]',
  px: '[max(var(--spacing-4), env(safe-area-inset-left), env(safe-area-inset-right))]',
  backgroundColor: '[rgb(28 20 12 / 0.55)]',
  pointerEvents: 'auto',
  '&[data-open="false"]': { display: 'none' },
});

const paperClass = css({
  display: 'flex',
  flexDirection: 'column',
  width: '[min(30rem, 100%)]',
  minHeight: '0',
  scale: '[1]',
  transition: '[scale 220ms cubic-bezier(0.22, 1, 0.36, 1)]',
  '@starting-style': { scale: '[0.92]' },
  _motionReduce: { transition: '[none]' },
});

const scrollClass = css({
  px: '6',
  pt: '8',
  pb: '5',
  minHeight: '0',
  overflowY: 'auto',
  overscrollBehavior: 'contain',
});
