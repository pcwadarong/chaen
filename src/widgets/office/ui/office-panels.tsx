'use client';

import { useLocale, useTranslations } from 'next-intl';
import React, { type RefObject, useRef } from 'react';
import { createPortal } from 'react-dom';
import { css, cx } from 'styled-system/css';

import { sceneGlassPanelClass, sceneGlassThemeClass } from '@/entities/scene/ui/scene-glass';
import { useBodyScrollLock } from '@/shared/lib/react/use-body-scroll-lock';
import { useDialogFocusManagement } from '@/shared/lib/react/use-dialog-focus-management';
import { XButton } from '@/shared/ui/x-button/x-button';
import type { OfficeStation, PrinterState } from '@/widgets/office/model/office';
import { OfficePrinter } from '@/widgets/office/ui/office-printer';

/** 이력서는 글과 프로젝트처럼 `SceneReading`이 엽니다. */
type PanelStation = Exclude<OfficeStation, 'resume'>;

type OfficePanelsProps = {
  station: PanelStation | null;
  onClose: () => void;
  onPrintState: (state: PrinterState) => void;
  paperRef: RefObject<HTMLAnchorElement | null>;
  reelsUrl?: string;
};

/** 선택한 물건에 맞는 창만 열어 이전 창의 스크롤·문서·포커스를 정리합니다. */
export const OfficePanels = ({ station, ...props }: OfficePanelsProps) =>
  station ? <StationPanel key={station} station={station} {...props} /> : null;

/** 프린터와 게임기는 장면을 가리지 않게 하단에 표시합니다. */
const StationPanel = ({
  station,
  onClose,
  onPrintState,
  paperRef,
  reelsUrl,
}: OfficePanelsProps & { station: PanelStation }) => {
  const t = useTranslations('Office');
  const locale = useLocale();
  const frame = useRef<HTMLElement>(null);
  useBodyScrollLock(true);
  useDialogFocusManagement({
    containerRef: frame,
    isEnabled: true,
    onEscape: onClose,
  });
  return createPortal(
    <div lang={locale} className={dockClass}>
      <section
        ref={frame}
        role="dialog"
        aria-modal="true"
        aria-label={t(station)}
        tabIndex={-1}
        className={cx(sceneGlassThemeClass, sceneGlassPanelClass, consoleClass)}
      >
        {station === 'printer' ? (
          <OfficePrinter paperRef={paperRef} onPrintState={onPrintState} />
        ) : (
          <>
            <p role="status">{t(reelsUrl ? 'gameIntro' : 'gamePending')}</p>
            {reelsUrl && (
              <a href={reelsUrl} target="_blank" rel="noopener noreferrer">
                {t('openReels')}
                <span aria-hidden="true"> ↗</span>
              </a>
            )}
          </>
        )}
        <XButton ariaLabel={t('close')} onClick={onClose} className={closeClass} />
      </section>
    </div>,
    document.body,
  );
};

// 3D 인쇄물을 누를 수 있게 조작부 바깥의 터치는 캔버스로 통과시킵니다.
const dockClass = css({
  position: 'fixed',
  insetInline: '0',
  bottom: '[max(1rem, env(safe-area-inset-bottom))]',
  zIndex: '1100',
  display: 'flex',
  justifyContent: 'center',
  pointerEvents: 'none',
  px: '[max(.75rem, env(safe-area-inset-left), env(safe-area-inset-right))]',
});

const consoleClass = css({
  pointerEvents: 'auto',
  display: 'grid',
  gridTemplateColumns: '[auto minmax(0, 1fr) 2.75rem]',
  rowGap: '3',
  width: 'full',
  maxWidth: '[26rem]',
  maxHeight: { base: '[46dvh]', md: '[40dvh]' },
  overflowY: 'auto',
  overscrollBehavior: 'contain',
  p: '3',
  pb: '4',
  fontSize: 'sm',
  fontWeight: 'semibold',
  opacity: '1',
  translate: '[0 0]',
  transition: '[opacity 180ms ease-out, translate 230ms cubic-bezier(0.22, 1, 0.36, 1)]',
  '@starting-style': { opacity: '0', translate: '[0 .5rem]' },
  _motionReduce: { transition: '[none]' },
  '& > p': {
    gridColumn: '2',
    gridRow: '1',
    mr: '1',
    px: '3',
    py: '2',
    minHeight: '[2.75rem]',
    display: 'flex',
    alignItems: 'center',
    fontWeight: 'medium',
    lineHeight: 'snug',
    textWrap: 'balance',
    color: 'text',
  },
  '& > p[role="alert"]': { color: 'error' },
  '& > a, & button:where(:not([aria-label]))': {
    minHeight: '[2.75rem]',
    px: '2',
    py: '2',
    bg: 'surfaceMuted',
    borderRadius: 'full',
    lineHeight: 'snug',
    cursor: 'pointer',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    gap: '2',
    textAlign: 'center',
    '@media (hover: hover)': { _hover: { bg: 'border' } },
    _active: { bg: 'border' },
    _disabled: { opacity: 0.6, cursor: 'wait' },
  },
  '&& > a, && form button': {
    color: 'white',
    bg: 'zinc.800',
    '@media (hover: hover)': { _hover: { bg: 'zinc.900' } },
  },
  '& :focus-visible': { outline: '[2px solid var(--colors-focus-ring)]', outlineOffset: '[2px]' },
  '& > a, & > div, & > form': { gridColumn: '[1 / -1]', gridRow: '2' },
});

const closeClass = css({
  '&&': {
    width: '[2.75rem]',
    height: '[2.75rem]',
    p: '0',
    gridColumn: '3',
    gridRow: '1',
    color: 'text',
  },
});
