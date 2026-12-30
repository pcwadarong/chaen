'use client';

import React, { type PropsWithChildren, Suspense, useRef } from 'react';
import { css } from 'styled-system/css';
import { useTranslations } from 'use-intl';

import { CorkBoard, CorkMessage } from '@/entities/guestbook/ui/cork-board';
import { SceneBackCorner } from '@/entities/scene/ui/scene-back-button';
import { SceneErrorBoundary } from '@/entities/scene/ui/scene-error-boundary';
import { Link } from '@/i18n/navigation';
import { useBackdropDismiss } from '@/shared/lib/react/use-backdrop-dismiss';
import { useBodyScrollLock } from '@/shared/lib/react/use-body-scroll-lock';
import { useDialogFocusManagement } from '@/shared/lib/react/use-dialog-focus-management';

/** 마을의 게시판 앞으로 다가간 화면입니다. 화살표나 게시판 바깥을 누르면 물러납니다. */
export const VillageGuestbookDialog = ({
  children,
  onClose,
}: PropsWithChildren<{ onClose: () => void }>) => {
  const t = useTranslations('Guest');
  const frame = useRef<HTMLElement>(null);
  const backdrop = useBackdropDismiss(onClose);
  useDialogFocusManagement({ containerRef: frame, isEnabled: true, onEscape: onClose });
  useBodyScrollLock(true);

  return (
    <section
      aria-label={t('villageTitle')}
      aria-modal="true"
      className={viewerClass}
      {...backdrop}
      ref={frame}
      role="dialog"
      tabIndex={-1}
    >
      <SceneBackCorner label={t('close')} onBack={onClose} />
      <SceneErrorBoundary
        fallback={
          <CorkBoard>
            <CorkMessage role="alert">
              {t('loadError')}{' '}
              <Link className={linkClass} href="/guest" prefetch={false}>
                {t('title')}
              </Link>
            </CorkMessage>
          </CorkBoard>
        }
      >
        <Suspense
          fallback={
            <CorkBoard>
              <CorkMessage role="status">{t('loading')}</CorkMessage>
            </CorkBoard>
          }
        >
          {children}
        </Suspense>
      </SceneErrorBoundary>
    </section>
  );
};

/* 마을은 멈춰 있어 흐림을 매 프레임 다시 그리지 않습니다. 느린 기기에서는 흐림 대신 조금 더 어둡게 합니다. */
const viewerClass = css({
  position: 'absolute',
  insetInline: '0',
  insetBlock: '[var(--scene-bleed, 0px)]',
  zIndex: '100',
  boxSizing: 'border-box',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '4',
  pt: '[var(--global-nav-height, 4.5rem)]',
  pb: '[max(var(--spacing-4), env(safe-area-inset-bottom))]',
  pl: '[max(var(--spacing-3), env(safe-area-inset-left))]',
  pr: '[max(var(--spacing-3), env(safe-area-inset-right))]',
  backgroundColor: '[rgb(28 32 24 / 0.3)]',
  backdropFilter: '[blur(6px)]',
  opacity: '1',
  transition: '[opacity 180ms ease-out]',
  '@starting-style': { opacity: '0' },
  '[data-scene-quality="low"] &': {
    backdropFilter: '[none]',
    backgroundColor: '[rgb(28 32 24 / 0.55)]',
  },
  _motionReduce: { transition: '[none]' },
});

const linkClass = css({
  textDecoration: 'underline',
  _focusVisible: { outline: '[2px solid white]', outlineOffset: '[2px]' },
});
