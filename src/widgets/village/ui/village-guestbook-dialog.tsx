'use client';

import { useLocale, useTranslations } from 'next-intl';
import React, { type PropsWithChildren, Suspense, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { css, cx } from 'styled-system/css';

import { SceneErrorBoundary } from '@/entities/scene/ui/scene-error-boundary';
import { sceneGlassPanelClass, sceneGlassThemeClass } from '@/entities/scene/ui/scene-glass';
import { Link } from '@/i18n/navigation';
import { useBodyScrollLock } from '@/shared/lib/react/use-body-scroll-lock';
import { useDialogFocusManagement } from '@/shared/lib/react/use-dialog-focus-management';
import { XButton } from '@/shared/ui/x-button/x-button';

/** 게시판을 연 동안 마을은 그대로 두고, 작은 화면에서는 창을 가운데로 옮깁니다. */
export const VillageGuestbookDialog = ({
  children,
  onClose,
}: PropsWithChildren<{ onClose: () => void }>) => {
  const t = useTranslations('Guest');
  const locale = useLocale();
  const title = useId();
  const frame = useRef<HTMLElement>(null);
  useDialogFocusManagement({ containerRef: frame, isEnabled: true, onEscape: onClose });
  useBodyScrollLock(true);

  return createPortal(
    <div
      lang={locale}
      className={backdropClass}
      onClick={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={title}
        ref={frame}
        tabIndex={-1}
        className={cx(sceneGlassThemeClass, sceneGlassPanelClass, frameClass)}
      >
        <header className={headerClass}>
          <h2 id={title} className={titleClass}>
            {t('villageTitle')}
          </h2>
          <XButton ariaLabel={t('close')} className={closeClass} onClick={onClose} />
        </header>
        <SceneErrorBoundary
          fallback={
            <p className={loadingClass} role="alert">
              {t('loadError')}{' '}
              <Link href="/guest" prefetch={false} className={css({ textDecoration: 'underline' })}>
                {t('title')}
              </Link>
            </p>
          }
        >
          <Suspense
            fallback={
              <p className={loadingClass} role="status">
                {t('loading')}
              </p>
            }
          >
            {children}
          </Suspense>
        </SceneErrorBoundary>
      </section>
    </div>,
    document.body,
  );
};

/* 뒤의 마을은 어둡게 덮지 않습니다. 바깥을 누르면 닫힙니다. */
const backdropClass = css({
  position: 'fixed',
  inset: '0',
  zIndex: '1100',
  display: 'flex',
  justifyContent: 'flex-end',
  overscrollBehavior: 'contain',
  pt: '[max(var(--spacing-3), env(safe-area-inset-top))]',
  pr: '[max(var(--spacing-3), env(safe-area-inset-right))]',
  pb: '[max(var(--spacing-3), env(safe-area-inset-bottom))]',
  pl: '[max(var(--spacing-3), env(safe-area-inset-left))]',
});

const frameClass = css({
  width: '[min(26rem, 100%)]',
  height: 'full',
  minHeight: '0',
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
  opacity: '1',
  translate: '[0 0]',
  transition: '[opacity 180ms ease-out, translate 230ms cubic-bezier(0.22, 1, 0.36, 1)]',
  '@starting-style': { opacity: '0', translate: '[0.8rem 0]' },
  _focusVisible: { outline: '[2px solid white]' },
  _motionReduce: { transition: '[none]' },
});

const headerClass = css({
  flexShrink: '0',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  pl: '5',
  pr: '3',
  pt: '3',
});

const titleClass = css({ fontSize: 'xl', fontWeight: 'bold' });
const closeClass = css({ '&&': { p: '0', width: '11', height: '11', flexShrink: '0' } });
const loadingClass = css({ m: 'auto', color: 'muted', fontSize: 'sm' });
