'use client';

import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import React, { type ComponentProps, useCallback, useRef, useState } from 'react';
import { css } from 'styled-system/css';

import { useSceneBleed } from '@/entities/scene/lib/use-scene-bleed';
import { SceneErrorBoundary } from '@/entities/scene/ui/scene-error-boundary';
import { SceneLoadingShell } from '@/entities/scene/ui/scene-loading-shell';
import { createWalkInput } from '@/entities/walker/model/walk-input';
import { WalkStick } from '@/entities/walker/ui/walk-stick';
import { usePrefersReducedMotion } from '@/shared/lib/dom/use-prefers-reduced-motion';
import { useSceneWebglAvailability } from '@/shared/lib/dom/use-scene-webgl-availability';
import type { PlaceLabel } from '@/widgets/village/model/playcanvas/start-village';
import { VILLAGE_PLACES, type VillagePlaceId } from '@/widgets/village/model/village-map';
import { PlaceEntrance } from '@/widgets/village/ui/place-entrance';
import { SoundToggle } from '@/widgets/village/ui/sound-toggle';
import { VillageDirectory } from '@/widgets/village/ui/village-directory';
import { VillageGuestbookDialog } from '@/widgets/village/ui/village-guestbook-dialog';

const VillageCanvas = dynamic(
  () => import('@/widgets/village/ui/village-canvas').then(module => module.VillageCanvas),
  { ssr: false },
);

/**
 * 브라우저 막대 뒤까지 그리는 마을입니다. 스크롤을 가운데에 붙들기 때문에 3D를 그리는 동안에만 둡니다.
 * 목록이 대신 보일 때도 붙들면 아래쪽 링크까지 내려갈 수 없습니다.
 */
const BleedingCanvas = (props: Omit<ComponentProps<typeof VillageCanvas>, 'bleed'>) => (
  <VillageCanvas {...props} bleed={useSceneBleed()} />
);

type VillageWorldProps = {
  /** 주소의 `?time=`으로 때를 골라도 되는지입니다. */
  canPickTime: boolean;
  /** 게시판 앞에서 열 방명록입니다. 없으면 방명록 페이지로 연결합니다. */
  guestbook?: React.ReactNode;
};

/**
 * 캐릭터로 걸어 다니는 마을입니다. 문 앞에 서면 건물에 들어갈 수 있습니다.
 * 3D를 그릴 수 없으면 같은 곳으로 가는 목록을 보여줍니다.
 */
export const VillageWorld = ({ canPickTime, guestbook }: VillageWorldProps) => {
  const t = useTranslations('Village');
  const isWebglAvailable = useSceneWebglAvailability();
  const isReducedMotion = usePrefersReducedMotion();
  const [input] = useState(createWalkInput);
  const [isGuestbookOpen, setIsGuestbookOpen] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [entrance, setEntrance] = useState<VillagePlaceId | null>(null);
  const [hasWalked, setHasWalked] = useState(false);
  const labelsRef = useRef(new Map<VillagePlaceId, HTMLElement>());

  /** 방명록을 열기 전 누르고 있던 방향과 아직 처리하지 않은 점프를 비웁니다. */
  const openGuestbook = () => {
    input.release();
    input.takeJump();
    setIsGuestbookOpen(true);
  };
  const closeGuestbook = useCallback(() => setIsGuestbookOpen(false), []);
  const handleReady = useCallback(() => setIsReady(true), []);
  const handleFirstStep = useCallback(() => setHasWalked(true), []);
  /** 프레임마다 불려서, 상태를 거치지 않고 이름표를 바로 옮깁니다. */
  const handleLabel = useCallback((id: VillagePlaceId, { opacity, x, y }: PlaceLabel) => {
    const label = labelsRef.current.get(id);
    if (!label) return;
    label.style.opacity = opacity.toFixed(2);
    // 지붕이 화면 위로 벗어나도 이름은 메뉴 아래에 남습니다.
    const top = label.parentElement?.offsetTop ?? 0;
    label.style.transform = `translate(calc(${x.toFixed(1)}px - 50%), max(0px, calc(${(y - top).toFixed(1)}px - 100%)))`;
  }, []);

  const unavailable = <VillageDirectory />;

  if (isWebglAvailable === false) return unavailable;

  return (
    <SceneErrorBoundary fallback={unavailable}>
      <section aria-label={t('name')} className={worldClass} data-app-immersive="">
        {isWebglAvailable ? (
          <BleedingCanvas
            canPickTime={canPickTime}
            input={input}
            isPaused={isGuestbookOpen}
            isReducedMotion={isReducedMotion}
            onEntrance={setEntrance}
            onFirstStep={handleFirstStep}
            onLabel={handleLabel}
            onReady={handleReady}
          />
        ) : null}
        <div aria-hidden="true" className={shadeClass} />
        <div className={labelsClass} data-visible={isReady}>
          {VILLAGE_PLACES.map(({ id }) => (
            <span
              className={labelClass}
              key={id}
              ref={element => {
                if (element) labelsRef.current.set(id, element);
                else labelsRef.current.delete(id);
              }}
            >
              {t(`places.${id}`)}
            </span>
          ))}
        </div>
        {isReady ? (
          <>
            <p className={hintClass} data-visible={!hasWalked}>
              <span className={keyHintClass}>{t('keyHint')}</span>
              <span className={touchHintClass}>{t('touchHint')}</span>
            </p>
            <SoundToggle />
            <PlaceEntrance
              isGuestbookOpen={isGuestbookOpen}
              onOpenGuestbook={guestbook ? openGuestbook : undefined}
              placeId={entrance}
            />
            {!isGuestbookOpen ? (
              <>
                <WalkStick onMove={input.setStick} />
                <button
                  className={jumpClass}
                  // 손가락이 닿자마자 뜁니다. 키보드와 스크린리더의 누르기는 `detail`이 0입니다.
                  onClick={event => {
                    if (event.detail === 0) input.requestJump();
                  }}
                  onPointerDown={input.requestJump}
                  type="button"
                >
                  {t('jump')}
                </button>
              </>
            ) : null}
          </>
        ) : (
          <SceneLoadingShell className={loadingClass} />
        )}
      </section>
      {isGuestbookOpen && (
        <VillageGuestbookDialog onClose={closeGuestbook}>{guestbook}</VillageGuestbookDialog>
      )}
    </SceneErrorBoundary>
  );
};

const worldClass = css({
  position: 'absolute',
  inset: '0',
  overflow: 'hidden',
  // 손가락이 페이지를 밀거나 글자를 고르지 않게 합니다.
  touchAction: 'none',
  userSelect: 'none',
  WebkitTouchCallout: 'none',
  background: '[#14151a]',
});

const loadingClass = css({ position: 'absolute', inset: '0', pointerEvents: 'none' });

/* 흰 건물 앞에서도 위쪽 메뉴의 흰 글자가 읽히게 합니다. */
const shadeClass = css({
  position: 'absolute',
  insetInline: '0',
  top: '0',
  height: '[calc(var(--scene-bleed, 0px) + var(--global-nav-height, 5.5rem) * 1.4)]',
  background:
    '[linear-gradient(to bottom, rgb(16 17 21 / 0.5), rgb(16 17 21 / 0.3) 55%, transparent)]',
  pointerEvents: 'none',
});

/* 메뉴와 겹치지 않게 그 아래에서 시작합니다. */
const labelsClass = css({
  position: 'absolute',
  insetInline: '0',
  bottom: '0',
  top: '[calc(var(--scene-bleed, 0px) + var(--global-nav-height, 5.5rem))]',
  overflow: 'hidden',
  pointerEvents: 'none',
  visibility: 'hidden',
  '&[data-visible="true"]': { visibility: 'visible' },
});

const labelClass = css({
  position: 'absolute',
  top: '0',
  left: '0',
  px: '3',
  py: '1',
  borderRadius: 'full',
  backgroundColor: '[rgb(20 21 26 / 0.62)]',
  color: 'white',
  fontSize: 'sm',
  fontWeight: 'medium',
  whiteSpace: 'nowrap',
  opacity: '0',
  willChange: 'transform',
});

/* 이름표와 소리 버튼 아래입니다. */
const hintClass = css({
  position: 'absolute',
  top: '[calc(var(--scene-bleed, 0px) + var(--global-nav-height, 5.5rem) + var(--spacing-16))]',
  insetInline: '0',
  width: 'fit',
  maxWidth: '[calc(100% - var(--spacing-8))]',
  marginInline: 'auto',
  px: '4',
  py: '2',
  borderRadius: 'xl',
  backgroundColor: '[rgb(20 21 26 / 0.62)]',
  color: 'white',
  fontSize: 'sm',
  textAlign: 'center',
  wordBreak: 'keep-all',
  pointerEvents: 'none',
  opacity: '0',
  transition: '[opacity 280ms cubic-bezier(0.23, 1, 0.32, 1)]',
  '&[data-visible="true"]': { opacity: '1' },
  _motionReduce: { transition: '[none]' },
});

const keyHintClass = css({ '@media (pointer: coarse)': { display: 'none' } });

const touchHintClass = css({
  display: 'none',
  '@media (pointer: coarse)': { display: 'inline' },
});

/* 터치로 쓰는 기기에서만 보입니다. 키보드에서는 스페이스로 뜁니다. */
const jumpClass = css({
  position: 'absolute',
  right: '[calc(env(safe-area-inset-right) + var(--spacing-7))]',
  bottom: '[calc(var(--scene-bleed, 0px) + max(1.75rem, env(safe-area-inset-bottom)))]',
  display: 'none',
  width: '20',
  height: '20',
  borderRadius: 'full',
  borderWidth: '1px',
  borderStyle: 'solid',
  borderColor: '[rgb(255 255 255 / 0.5)]',
  backgroundColor: '[rgb(20 21 26 / 0.42)]',
  color: 'white',
  fontSize: 'sm',
  fontWeight: 'semibold',
  touchAction: 'none',
  transition: '[scale 120ms ease-out]',
  _active: { scale: '[0.94]' },
  _motionReduce: { transition: '[none]' },
  '@media (any-pointer: coarse)': { display: 'block' },
});
