'use client';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import React, { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { css } from 'styled-system/css';

import { useSceneBleed } from '@/entities/scene/lib/use-scene-bleed';
import { SceneErrorBoundary } from '@/entities/scene/ui/scene-error-boundary';
import { SceneLoadingShell } from '@/entities/scene/ui/scene-loading-shell';
import { createWalkInput } from '@/entities/walker/model/walk-input';
import { WalkStick } from '@/entities/walker/ui/walk-stick';
import { Link } from '@/i18n/navigation';
import { isTypingTarget } from '@/shared/lib/dom/is-typing-target';
import { usePrefersReducedMotion } from '@/shared/lib/dom/use-prefers-reduced-motion';
import { useSceneWebglAvailability } from '@/shared/lib/dom/use-scene-webgl-availability';
import type { OfficeStation, PrinterState } from '@/widgets/office/model/office';
import { createPrinterSound } from '@/widgets/office/model/printer-sound';
import { OfficePanels } from '@/widgets/office/ui/office-panels';

const OfficeCanvas = dynamic(
  () => import('@/widgets/office/ui/office-canvas').then(m => m.OfficeCanvas),
  { ssr: false },
);
type Props = { resume: ReactNode; fallback: ReactNode; reelsUrl?: string };
/** 그래픽 장치나 장면을 준비할 수 없으면 같은 이력서의 공개 페이지가 열립니다. */
export const Office = ({ fallback, ...props }: Props) => {
  const webgl = useSceneWebglAvailability();
  if (webgl === false) return fallback;
  return (
    <SceneErrorBoundary fallback={fallback}>
      <main
        data-app-immersive=""
        data-hide-app-frame-footer="true"
        data-page-scroll-mode="independent"
        className={roomClass}
      >
        {webgl ? <OfficeWorld {...props} /> : <SceneLoadingShell />}
      </main>
    </SceneErrorBoundary>
  );
};
/** 키보드, 터치와 3D 클릭이 같은 창을 엽니다. 용지가 다 나온 뒤에만 화면의 링크를 따라갑니다. */
const OfficeWorld = ({ resume, reelsUrl }: Omit<Props, 'fallback'>) => {
  const t = useTranslations('Office');
  const project = useTranslations('Project');
  const [input] = useState(createWalkInput);
  const [sound] = useState(createPrinterSound);
  const [ready, setReady] = useState(false);
  const [station, setStation] = useState<OfficeStation | null>(null);
  const [near, setNear] = useState<OfficeStation | null>(null);
  const [print, setPrint] = useState<PrinterState>('idle');
  const paperRef = useRef<HTMLAnchorElement>(null);
  const bleed = useSceneBleed();
  const reduced = usePrefersReducedMotion();
  const pick = useCallback(
    (id: OfficeStation | 'paper') => {
      if (id === 'paper') {
        paperRef.current?.click();
        return;
      }
      input.release();
      if (id === 'printer') sound.enable();
      setStation(id);
    },
    [input, sound],
  );
  const close = useCallback(() => {
    sound.dispose();
    setPrint('idle');
    setStation(null);
  }, [sound]);
  const onPrintState = useCallback(
    (state: PrinterState) => {
      if (state === 'printing') sound.play();
      setPrint(state);
    },
    [sound],
  );
  useEffect(() => sound.dispose, [sound]);
  useEffect(() => {
    if (station || !near || !ready) return;
    const key = (event: KeyboardEvent) => {
      if (
        event.repeat ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        isTypingTarget(event.target)
      )
        return;
      if (event.code === 'KeyE') pick(near);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [station, near, pick, ready]);
  return (
    <>
      <OfficeCanvas
        {...{ input, station, print, bleed, reduced }}
        onReady={() => setReady(true)}
        onPick={pick}
        onNearby={setNear}
      />
      <div
        aria-hidden
        className={css({
          position: 'absolute',
          inset: '0',
          pointerEvents: 'none',
          background:
            '[linear-gradient(180deg,rgba(29,13,1,.48),transparent 18%,transparent 81%,rgba(35,13,6,.35)),radial-gradient(ellipse at center,transparent 44%,rgba(47,22,7,.18))]',
        })}
      />
      {!ready && <SceneLoadingShell className={css({ position: 'absolute', inset: '0' })} />}
      {ready && (
        <nav aria-label={t('hint')} inert={!!station} className={overlay}>
          <Link className={back} href="/" prefetch={false}>
            ← {t('village')}
          </Link>
          <div className={row}>
            {(['game', 'resume', 'printer'] as const).map(id => (
              <button
                key={id}
                type="button"
                aria-label={t(id)}
                className={button}
                data-near={near === id}
                onClick={() => pick(id)}
              >
                {near === id && <kbd aria-hidden>E</kbd>}
                {t(id)}
              </button>
            ))}
          </div>
        </nav>
      )}
      {ready && !station && <WalkStick onMove={input.setStick} />}
      <OfficePanels
        {...{ reelsUrl, station, paperRef, onPrintState }}
        onClose={close}
        resume={
          <article className={css({ mx: 'auto', maxWidth: 'contentCompact', px: '4', py: '8' })}>
            {resume}
            <Link
              className={css({
                display: 'inline-block',
                mt: '6',
                textDecoration: 'underline',
                textUnderlineOffset: '[.26em]',
              })}
              href="/project"
              prefetch={false}
            >
              {project('viewProject')} <span aria-hidden>↗</span>
            </Link>
          </article>
        }
      />
    </>
  );
};
const roomClass = css({
  position: 'relative',
  flex: 'none',
  width: 'full',
  height: '[calc(100dvh + 2 * var(--scene-bleed, 0px))]',
  overflow: 'hidden',
  background: '[#352414]',
  userSelect: 'none',
});
const overlay = css({
  position: 'absolute',
  insetInline: '0',
  insetBlock: '[var(--scene-bleed, 0px)]',
  pointerEvents: 'none',
  '&[inert]': { visibility: 'hidden' },
});
const control = {
  borderRadius: 'full',
  backgroundColor: '[rgb(46 29 15 / .83)]',
  color: 'white',
  fontSize: 'sm',
  px: '3',
  py: '2',
  minHeight: '10',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '1',
  pointerEvents: 'auto',
  _focusVisible: { outline: '[2px solid white]', outlineOffset: '[2px]' },
  _hover: { backgroundColor: '[#482c17]' },
} as const;
const back = css(control, {
  position: 'absolute',
  top: '[calc(var(--global-nav-height,5.5rem) + .5rem)]',
  left: '4',
});
const row = css({
  position: 'absolute',
  insetInline: '2',
  bottom: '[max(1.25rem,env(safe-area-inset-bottom))]',
  display: 'flex',
  gap: '2',
  justifyContent: 'center',
  flexWrap: 'wrap',
  '@media (any-pointer:coarse) and (orientation:portrait)': {
    bottom: '[max(8.75rem,env(safe-area-inset-bottom))]',
  },
});
const button = css(control, {
  '&[data-near=true]': { backgroundColor: '[#ffe5b1]', color: '[#402c1e]' },
});
