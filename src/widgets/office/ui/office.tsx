'use client';
import React, {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { css } from 'styled-system/css';
import { useLocale, useTranslations } from 'use-intl';

import { useSceneBleed } from '@/entities/scene/lib/use-scene-bleed';
import { useSceneExit } from '@/entities/scene/lib/use-scene-exit';
import { useSceneReader } from '@/entities/scene/lib/use-scene-reader';
import { useWalkHint } from '@/entities/scene/lib/use-walk-hint';
import { SceneBar } from '@/entities/scene/ui/scene-bar';
import { SceneEntry } from '@/entities/scene/ui/scene-entry';
import { SceneErrorBoundary } from '@/entities/scene/ui/scene-error-boundary';
import { SceneAction, SceneFoot } from '@/entities/scene/ui/scene-foot';
import { SceneLoadingShell } from '@/entities/scene/ui/scene-loading-shell';
import { SceneSettings } from '@/entities/scene/ui/scene-settings';
import { sceneTabItemClass, sceneTabRowClass } from '@/entities/scene/ui/scene-tab-class';
import { WalkHint } from '@/entities/scene/ui/walk-hint';
import type { RoomActions } from '@/entities/walker/model/playcanvas/room-controls';
import { createWalkInput } from '@/entities/walker/model/walk-input';
import { RoomButtons } from '@/entities/walker/ui/room-buttons';
import { WalkStick } from '@/entities/walker/ui/walk-stick';
import { ScenePreferences } from '@/features/change-preferences/ui/scene-preferences';
import { useSceneCloset } from '@/features/customize-character/ui/use-scene-closet';
import { DocumentDialog } from '@/features/document-access/ui/document-dialog';
import { isInModal, isTypingTarget } from '@/shared/lib/dom/is-typing-target';
import { usePrefersReducedMotion } from '@/shared/lib/dom/use-prefers-reduced-motion';
import { useSceneWebglAvailability } from '@/shared/lib/dom/use-scene-webgl-availability';
import { clientOnly } from '@/shared/lib/react/client-only';
import { srOnlyClass } from '@/shared/ui/styles/sr-only-style';
import { SceneReading } from '@/widgets/detail-page/ui/scene-reading';
import { type OfficeStation, PRINT_MS, type PrinterState } from '@/widgets/office/model/office';
import { createPrinterSound } from '@/widgets/office/model/printer-sound';

const OfficeCanvas = clientOnly(() =>
  import('@/widgets/office/ui/office-canvas').then(m => m.OfficeCanvas),
);
const actions = {
  resume: 'reading',
  printer: 'print',
  documents: 'openDrawer',
} as const satisfies Record<OfficeStation, string>;

type Props = { resume: ReactNode; fallback: ReactNode };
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
        {webgl ? <OfficeWorld {...props} /> : <SceneEntry />}
      </main>
    </SceneErrorBoundary>
  );
};
/**
 * 키보드, 터치와 3D 클릭이 같은 것을 엽니다. 프린터는 창 없이 안내 쪽지를 3D 종이로 뽑습니다.
 * 서랍을 누르면 코드를 묻고 파일을 주는 창이 뜹니다.
 */
const OfficeWorld = ({ resume }: Omit<Props, 'fallback'>) => {
  const t = useTranslations('Office');
  const locale = useLocale();
  const scene = useTranslations('Scene');
  const [isLeaving, leave] = useSceneExit('/');
  const [input] = useState(createWalkInput);
  const [sound] = useState(createPrinterSound);
  const [controls, onReady] = useState<RoomActions>();
  const ready = controls !== undefined;
  const closet = useSceneCloset(false, true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const isSettingsOpen = settingsOpen || !!closet.portrait;
  const [isHintShown, dismissHint] = useWalkHint(ready);
  const action = useRef<HTMLButtonElement>(null);
  const [print, setPrint] = useState<PrinterState>('idle');
  const isPrinter = print !== 'idle';
  const reader = useSceneReader({ hasResume: true });
  const { open: read } = reader;
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const station: OfficeStation | null = reader.target
    ? 'resume'
    : isPrinter
      ? 'printer'
      : isDrawerOpen
        ? 'documents'
        : null;
  const [near, setNear] = useState<OfficeStation | null>(null);
  const note = {
    locale,
    title: t('noteTitle'),
    lines: [t('noteGreeting'), t('noteResume'), t('noteDrawer'), t('noteProjects')],
  };
  const spoken = useRef<HTMLParagraphElement>(null);
  const trigger = useRef<Element | null>(null);
  const bleed = useSceneBleed();
  const reduced = usePrefersReducedMotion();
  const isCovered = station !== null || isSettingsOpen;
  /** 설정이 열리거나 닫히는 순간에 누르던 방향을 놓습니다. */
  const openSettings = useCallback(
    (open: boolean) => {
      input.release();
      setSettingsOpen(open);
    },
    [input],
  );
  /** 3D 물건과 키보드가 같은 일을 합니다. */
  const pick = useCallback(
    (id: OfficeStation) => {
      if (isLeaving || isSettingsOpen || station) return;
      input.release();
      dismissHint();
      if (id === 'printer') {
        sound.enable();
        sound.play();
        trigger.current = document.activeElement;
        setPrint('printing');
      }
      if (id === 'documents') setIsDrawerOpen(true);
      if (id === 'resume') read({ kind: 'resume' });
    },
    [input, sound, isSettingsOpen, isLeaving, station, dismissHint, read],
  );
  /** 종이를 내려놓고 걷기를 재개합니다. */
  const close = useCallback(() => {
    sound.dispose();
    setPrint('idle');
  }, [sound]);
  // 앞으로 가기로 이력서가 다시 열리면 닫기를 거치지 않고 프린터가 사라집니다. 출력 상태가 남지 않게 합니다.
  const isReading = reader.target !== null;
  useEffect(() => {
    if (!isReading) return;
    if (isPrinter) close();
    setIsDrawerOpen(false);
  }, [close, isReading, isPrinter]);
  useEffect(() => {
    if (print !== 'printing') return;
    const timer = window.setTimeout(() => setPrint('ready'), PRINT_MS);
    return () => window.clearTimeout(timer);
  }, [print]);
  // 누른 버튼이 숨으므로 초점을 쪽지의 글로 옮기고, 물러나면 그 버튼으로 돌려놓습니다.
  useEffect(() => {
    if (!isPrinter) return;
    spoken.current?.focus({ preventScroll: true });
    return () => {
      const button = trigger.current;
      if (button instanceof HTMLElement) requestAnimationFrame(() => button.focus());
    };
  }, [isPrinter]);
  useLayoutEffect(() => {
    if (!isPrinter || isSettingsOpen) return;
    /** 설정 창이 먼저 닫히도록 그 안의 키는 넘깁니다. */
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isInModal(event.target)) close();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [close, isPrinter, isSettingsOpen]);
  useEffect(() => sound.dispose, [sound]);
  useLayoutEffect(() => {
    if (!ready || !near || isCovered || isLeaving) return;
    /** 한글 자판에서도 E가 인식되고, 창을 닫으면 같은 근접 버튼으로 초점이 돌아옵니다. */
    const key = (event: KeyboardEvent) => {
      if (
        event.repeat ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        isTypingTarget(event.target) ||
        isInModal(event.target)
      )
        return;
      if (event.code === 'KeyE') action.current?.click();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [isCovered, isLeaving, near, ready]);
  return (
    <>
      <OfficeCanvas
        portrait={closet.portrait}
        {...{ input, station, print, note, bleed, reduced, isSettingsOpen, isLeaving }}
        onExit={leave}
        onReady={onReady}
        onPick={pick}
        onPutBack={close}
        onNearby={setNear}
        onFirstStep={dismissHint}
        onCall={sound.call}
      />
      <div
        aria-hidden
        data-holding={isPrinter || undefined}
        hidden={!!closet.portrait}
        className={css({
          position: 'absolute',
          inset: '0',
          pointerEvents: 'none',
          transition: '[opacity 300ms ease-out]',
          // 가장자리의 어둠이 흰 종이에 얼룩처럼 비칩니다.
          '&[data-holding]': { opacity: '0' },
          background:
            '[linear-gradient(180deg,transparent 81%,rgba(35,13,6,.35)),radial-gradient(ellipse at center,transparent 44%,rgba(47,22,7,.18))]',
        })}
      />
      {closet.editor}
      {isLeaving ? (
        <SceneLoadingShell isSubtle srLabel={t('loading')} />
      ) : (
        <SceneEntry ready={ready} srLabel={t('loading')} />
      )}
      {!isLeaving && !closet.portrait && (
        <div className={overlay} inert={station === 'resume'}>
          {isPrinter && (
            <p ref={spoken} role="status" tabIndex={-1} className={srOnlyClass}>
              {print === 'ready' ? [note.title, ...note.lines].join(' ') : t('printing')}
            </p>
          )}
          <SceneBar
            back={isPrinter ? { label: t('close'), onBack: close } : undefined}
            exit={{ href: '/', label: scene('leaveToVillage') }}
            readingHref="/resume"
            settings={
              <SceneSettings
                canJump={false}
                onOpenChange={openSettings}
                sound={sound}
                onCustomize={() => {
                  openSettings(false);
                  closet.open();
                }}
              >
                <ScenePreferences isCompact />
              </SceneSettings>
            }
          />
          {ready && (
            <div inert={isSettingsOpen || isPrinter}>
              <div role="group" aria-label={t('name')} className={sceneTabRowClass}>
                {(['resume', 'printer', 'documents'] as const)
                  .filter(id => id !== near)
                  .map(id => (
                    <button
                      key={id}
                      type="button"
                      aria-haspopup={id === 'printer' ? undefined : 'dialog'}
                      aria-label={id === 'printer' ? `${t('printer')} ${t('print')}` : undefined}
                      className={sceneTabItemClass}
                      onClick={() => pick(id)}
                    >
                      {t(actions[id])}
                    </button>
                  ))}
                <RoomButtons actions={controls} />
              </div>
              <SceneFoot isCovered={isCovered}>
                {near ? (
                  <SceneAction
                    key={near}
                    ref={action}
                    about={near === 'printer' ? t('printer') : undefined}
                    opensDialog={near !== 'printer'}
                    onAct={() => pick(near)}
                  >
                    {t(actions[near])}
                  </SceneAction>
                ) : isHintShown ? (
                  <WalkHint />
                ) : null}
              </SceneFoot>
            </div>
          )}
        </div>
      )}
      {ready && !isCovered && !isLeaving && <WalkStick onMove={input.setStick} />}
      <SceneReading reader={reader} resume={resume} />
      {isDrawerOpen && (
        <DocumentDialog isOverScene onClose={() => setIsDrawerOpen(false)} source={null} />
      )}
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
  inset: '0',
  pointerEvents: 'none',
  '&[inert]': { visibility: 'hidden' },
});
