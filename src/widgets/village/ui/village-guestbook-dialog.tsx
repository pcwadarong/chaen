'use client';

import { useLocale, useTranslations } from 'next-intl';
import React, { type PropsWithChildren, Suspense, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { css } from 'styled-system/css';

import { SceneErrorBoundary } from '@/entities/scene/ui/scene-error-boundary';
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
        className={frameClass}
      >
        <header className={headerClass}>
          <svg aria-hidden="true" viewBox="0 0 44 44" className={pinClass}>
            <g fill="#fff6d9">
              {[0, 72, 144, 216, 288].map(angle => (
                <ellipse
                  key={angle}
                  cx="22"
                  cy="12"
                  rx="8"
                  ry="10"
                  transform={`rotate(${angle} 22 22)`}
                />
              ))}
            </g>
            <circle cx="22" cy="22" r="8" fill="#dc8e26" />
            <circle cx="22" cy="20.5" r="7.5" fill="#ffcc4f" />
            <ellipse cx="20" cy="18" rx="3" ry="1.8" fill="#ffe89a" />
          </svg>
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

const backdropClass = css({
  position: 'fixed',
  inset: '0',
  zIndex: '1100',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'flex-end',
  backgroundColor: '[rgb(20 24 13 / 0.14)]',
  p: '[min(4vw, 2rem)]',
  overscrollBehavior: 'contain',
  _mobileLargeDown: {
    justifyContent: 'center',
    backgroundColor: '[rgb(23 29 16 / 0.43)]',
    pt: '[max(1rem, env(safe-area-inset-top))]',
    pb: '[max(1rem, env(safe-area-inset-bottom))]',
    pl: '[max(1rem, env(safe-area-inset-left))]',
    pr: '[max(1rem, env(safe-area-inset-right))]',
  },
});

const frameClass = css({
  '--colors-text': '#433627',
  '--colors-muted': '#70634e',
  '--colors-primary': '#51602c',
  '--colors-primary-contrast': '#fffdf4',
  '--colors-surface': '#fffcf2',
  '--colors-surface-muted': '#fffdf7',
  '--colors-border': '#dfcfac',
  '--colors-border-strong': '#948665',
  '--colors-focus-ring': '#2f5b42',
  '--colors-error': '#a12626',
  width: '[min(27rem, 100%)]',
  height: '[min(38rem, 100%)]',
  minHeight: '0',
  display: 'flex',
  flexDirection: 'column',
  color: 'text',
  backgroundColor: '[#f8eed6]',
  borderRadius: '[1.65rem]',
  overflow: 'hidden',
  border: '[1px solid #49512b]',
  boxShadow: '[0 0 0 0.28rem #636f39, 0 0.5rem 0 #414827, 0 1.5rem 4rem rgb(40 35 11 / 0.28)]',
  transition: '[opacity 180ms ease-out, translate 230ms cubic-bezier(.22,1,.36,1)]',
  '@starting-style': { opacity: '0', translate: '[0 0.8rem]' },
  _motionReduce: { transition: '[none]' },
});
const headerClass = css({
  flexShrink: '0',
  display: 'flex',
  alignItems: 'center',
  gap: '2.5',
  px: '4',
  py: '3',
  color: '[#fffbe6]',
  background: '[linear-gradient(#77874a, #5a682f)]',
  boxShadow: '[inset 0 2px 0 #96a563, inset 0 -3px 0 #495421, 0 3px 0 #d8bd87]',
  position: 'relative',
  zIndex: '1',
});
const titleClass = css({
  fontSize: 'xl',
  fontWeight: 'bold',
  letterSpacing: '[-0.035em]',
  textShadow: '[0 2px 0 #435125]',
});
const pinClass = css({
  width: '9',
  height: '9',
  filter: '[drop-shadow(0 2px 0 #465223)]',
  rotate: '[-12deg]',
});
const closeClass = css({
  '&&': {
    marginLeft: 'auto',
    p: '0',
    width: '11',
    height: '11',
    flexShrink: '0',
    color: '[#fffbe6]',
    backgroundColor: '[#465424]',
    boxShadow: '[inset 0 2px 2px rgb(0 0 0 / 0.2), 0 1px 0 #a8b377]',
    _hover: { backgroundColor: '[#35411a]' },
    _focusVisible: { outline: '[2px solid #fffbe6]' },
  },
});
const loadingClass = css({ m: 'auto', color: 'muted', fontSize: 'sm' });
