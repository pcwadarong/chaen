'use client';

import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { css } from 'styled-system/css';

import type { GalleryRoomItem } from '@/entities/gallery/model/schema';
import { useSceneBleed } from '@/entities/scene/lib/use-scene-bleed';
import { SceneErrorBoundary } from '@/entities/scene/ui/scene-error-boundary';
import { SceneLoadingShell } from '@/entities/scene/ui/scene-loading-shell';
import { createWalkInput } from '@/entities/walker/model/walk-input';
import { WalkStick } from '@/entities/walker/ui/walk-stick';
import { isTypingTarget } from '@/shared/lib/dom/is-typing-target';
import { usePrefersReducedMotion } from '@/shared/lib/dom/use-prefers-reduced-motion';
import { useSceneWebglAvailability } from '@/shared/lib/dom/use-scene-webgl-availability';
import { srOnlyClass } from '@/shared/ui/styles/sr-only-style';
import type { FrameRect, MeasureFrame } from '@/widgets/gallery-room/model/frame-rect';
import { hangWorks, resolveNextIndex } from '@/widgets/gallery-room/model/room-layout';
import type { RoomLamp, RoomSpec } from '@/widgets/gallery-room/model/room-spec';
import type { NearbySubject } from '@/widgets/gallery-room/model/room-walk';
import { ArtworkProgress } from '@/widgets/gallery-room/ui/artwork-progress';
import { GalleryArtworkDialog } from '@/widgets/gallery-room/ui/gallery-artwork-dialog';
import { GalleryReadingList } from '@/widgets/gallery-room/ui/gallery-reading-list';
import { GalleryRoomBar } from '@/widgets/gallery-room/ui/gallery-room-bar';
import { NearbyPrompt } from '@/widgets/gallery-room/ui/lit-room/nearby-prompt';

const LitRoomCanvas = dynamic(
  () =>
    import('@/widgets/gallery-room/ui/lit-room/lit-room-canvas').then(
      module => module.LitRoomCanvas,
    ),
  { ssr: false },
);

const OVERVIEW_INDEX = -1;
/**
 * 캐릭터로 걸어 다니는 관입니다. 그림 앞에 서거나 액자를 누르면 다가가고, 앞에서 한 번 더 누르면 큰 그림과 설명이 열립니다.
 */
export const LitGalleryRoom = ({
  items: visibleItems,
  name,
  spec,
}: {
  items: GalleryRoomItem[];
  name: string;
  /** 그릴 방입니다. 방이 바뀌지 않는 동안 같은 객체여야 합니다. */
  spec: RoomSpec;
}) => {
  const t = useTranslations('Gallery');
  const isWebglAvailable = useSceneWebglAvailability();
  const reducedMotion = usePrefersReducedMotion();
  const bleed = useSceneBleed();
  const hasFigure = spec.figure !== undefined;
  const { items, slots, works } = useMemo(
    () => hangWorks(spec.slots, visibleItems),
    [spec.slots, visibleItems],
  );
  const [activeIndex, setActiveIndex] = useState(OVERVIEW_INDEX);
  const [isArtworkOpen, setIsArtworkOpen] = useState(false);
  const [isFigureFocused, setIsFigureFocused] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [input] = useState(createWalkInput);
  /** 캐릭터가 앞에 서 있는 그림이나 피규어입니다. */
  const [nearby, setNearby] = useState<NearbySubject>(null);
  const [lamps, setLamps] = useState({ shelf: true, stand: true });
  const [originRect, setOriginRect] = useState<FrameRect | null>(null);
  /** 한 번 해 본 조작은 더 안내하지 않습니다. */
  const [learned, setLearned] = useState({ focus: false, open: false });
  const measureFrameRef = useRef<MeasureFrame | null>(null);
  // 방에서 고른 번호는 액자 자리이고, 감상 화면의 번호는 작품입니다. 걸린 작품까지만 둘이 같습니다.
  // 빈 자리 번호로 작품을 찾으면 벽에 걸리지 않은 다른 작품의 제목이 빈 액자에 뜹니다.
  const activeItem = isArtworkOpen ? items[activeIndex] : works[activeIndex]?.item;

  /**
   * 화면에 보이는 액자 자리에서부터 감상 화면을 엽니다.
   */
  const openArtwork = useCallback((index: number) => {
    setLearned({ focus: true, open: true });
    setOriginRect(measureFrameRef.current?.(index) ?? null);
    setIsArtworkOpen(true);
  }, []);

  /**
   * 걸린 작품이 하나도 없을 때 벽 밖의 작품부터 감상 화면으로 봅니다. 돌아갈 액자가 없어 펼침 효과는 없습니다.
   */
  const openUnhung = useCallback(() => {
    setLearned({ focus: true, open: true });
    setActiveIndex(0);
    setOriginRect(null);
    setIsArtworkOpen(true);
  }, []);

  /**
   * 처음 고르면 그 앞으로 가고, 앞에서 다시 고르면 감상 화면을 엽니다. 빈 액자에서는 물러납니다.
   */
  const handleSelect = useCallback(
    (index: number) => {
      setLearned(current => ({ ...current, focus: true }));
      setIsFigureFocused(false);
      if (index !== activeIndex) setActiveIndex(index);
      else if (works[index]) openArtwork(index);
      else setActiveIndex(OVERVIEW_INDEX);
    },
    [activeIndex, openArtwork, works],
  );

  /**
   * 이웃한 작품으로 한 칸 이동합니다.
   */
  const handleMove = useCallback(
    (step: -1 | 1) =>
      setActiveIndex(index =>
        resolveNextIndex(index, step, {
          hungCount: works.length,
          isArtworkOpen,
          itemCount: items.length,
        }),
      ),
    [isArtworkOpen, items.length, works.length],
  );

  /**
   * 작품이나 피규어 앞을 떠나 방 전체를 봅니다.
   */
  const handleLeave = useCallback(() => {
    setActiveIndex(OVERVIEW_INDEX);
    setIsFigureFocused(false);
  }, []);

  /**
   * 탁자 위 피규어 앞으로 갑니다. 작품이 아니라서 넘겨 보는 순서에는 없습니다.
   */
  const handleSelectFigure = useCallback(() => {
    setActiveIndex(OVERVIEW_INDEX);
    setIsFigureFocused(true);
  }, []);

  /**
   * 감상 화면을 닫습니다. 벽에 걸리지 않은 작품을 보고 있었다면 돌아갈 액자가 없어 방 전체를 봅니다.
   */
  const handleClose = () => {
    setIsArtworkOpen(false);
    if (!works[activeIndex]) handleLeave();
  };

  /**
   * 조명 하나를 켜거나 끕니다.
   */
  const handleToggleLamp = useCallback(
    (lamp: RoomLamp) => setLamps(current => ({ ...current, [lamp]: !current[lamp] })),
    [],
  );

  /**
   * 방이 준비되면 로딩 표시를 걷습니다.
   */
  const handleReady = useCallback(() => setIsReady(true), []);

  /**
   * 캐릭터 앞에 있는 그림이나 피규어로 다가갑니다.
   */
  const handleViewNearby = useCallback(() => {
    if (nearby === 'figure') handleSelectFigure();
    else if (nearby !== null) handleSelect(nearby);
  }, [handleSelect, handleSelectFigure, nearby]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (isTypingTarget(event.target)) return;

      // 방 전체를 볼 때의 방향키는 걷는 데 씁니다.
      const isViewing = isArtworkOpen || activeIndex !== OVERVIEW_INDEX;
      if (event.key === 'ArrowLeft' && isViewing) handleMove(-1);
      if (event.key === 'ArrowRight' && isViewing) handleMove(1);
      if (event.key === 'Escape' && !isArtworkOpen) handleLeave();

      // 링크에 초점이 있을 때의 Enter는 그 링크의 것입니다.
      const isOnControl = event.target instanceof Element && event.target.closest('a, button');
      // 한글 자판에서도 되도록 E는 글자가 아닌 자리로 찾습니다.
      const isAction = event.code === 'KeyE' || (event.key === 'Enter' && !isOnControl);
      if (isAction && !event.repeat && !isArtworkOpen && !isFigureFocused) {
        if (!isViewing && nearby !== null) handleViewNearby();
        // E는 앞에 있는 것에만 씁니다. Enter는 걷지 않아도 첫 작품부터 볼 수 있게 합니다.
        else if (event.code === 'KeyE' && !isViewing) return;
        else if (works.length > 0) handleSelect(Math.max(0, activeIndex));
        else if (items.length > 0) openUnhung();
      }
      // 피규어와 조명은 눌러 보다 발견하는 것이라 버튼이 없습니다. 키보드로도 쓸 수 있게 합니다.
      if (event.code === 'KeyF' && hasFigure && !event.repeat && !isArtworkOpen) {
        if (isFigureFocused) handleLeave();
        else handleSelectFigure();
      }
      if (event.code === 'KeyL' && !event.repeat && !isArtworkOpen)
        setLamps(({ shelf, stand }) => ({ shelf: !(shelf || stand), stand: !(shelf || stand) }));
    };

    // 감상 화면이 Escape로 먼저 닫히면 작품 앞까지 떠나게 되어, 그보다 앞서 듣습니다.
    window.addEventListener('keydown', handleKeyDown, true);

    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [
    activeIndex,
    handleLeave,
    handleMove,
    handleSelect,
    handleSelectFigure,
    handleViewNearby,
    hasFigure,
    isArtworkOpen,
    isFigureFocused,
    items.length,
    nearby,
    openUnhung,
    works.length,
  ]);

  const activeSlot = slots[activeIndex] as (typeof slots)[number] | undefined;
  const isWalking = !activeSlot && !isFigureFocused && !isArtworkOpen;
  const nearbyTitle =
    nearby === 'figure' ? t('figure') : works[nearby ?? OVERVIEW_INDEX]?.item.title;
  const title = activeItem?.title ?? (activeSlot ? t('emptyFrame') : '');
  const hint =
    items.length === 0 && !activeSlot
      ? t('empty')
      : activeItem
        ? !learned.open && t('openHint')
        : '';
  const isWalkHintShown = !hint && isWalking && !nearbyTitle && !learned.focus;

  const readingList = (
    <div className={fallbackClass}>
      <GalleryRoomBar canToggle={false} hallId={spec.hall} isReading />
      <GalleryReadingList items={items} />
    </div>
  );

  if (isWebglAvailable === false) return readingList;

  return (
    <SceneErrorBoundary fallback={readingList}>
      <section aria-label={name} className={roomClass} data-app-immersive="">
        {isWebglAvailable ? (
          <LitRoomCanvas
            activeIndex={activeIndex}
            bleed={bleed}
            input={input}
            isFigureFocused={isFigureFocused}
            isPaused={isArtworkOpen}
            lamps={lamps}
            measureFrameRef={measureFrameRef}
            onLeave={handleLeave}
            onMove={handleMove}
            onNearby={setNearby}
            onReady={handleReady}
            onSelect={handleSelect}
            onSelectFigure={handleSelectFigure}
            onToggleLamp={handleToggleLamp}
            reducedMotion={reducedMotion}
            slots={slots}
            spec={spec}
            works={works}
          />
        ) : null}
        {isReady ? null : <SceneLoadingShell className={loadingClass} />}
        <GalleryRoomBar
          hallId={spec.hall}
          onBack={activeIndex === OVERVIEW_INDEX && !isFigureFocused ? undefined : handleLeave}
        />
        <div className={captionClass} data-visible={isReady && Boolean(activeSlot || hint)}>
          <p aria-live="polite" className={srOnlyClass}>
            {[
              activeItem ? `${activeIndex + 1} / ${items.length}` : '',
              title,
              hint || (isWalkHintShown && t('walkHint')),
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          {title ? (
            <p aria-hidden="true" className={titleClass}>
              {title}
            </p>
          ) : null}
          {activeItem ? <ArtworkProgress count={items.length} index={activeIndex} /> : null}
          {hint ? (
            <p aria-hidden="true" className={hintClass}>
              {hint}
            </p>
          ) : null}
        </div>
        {isReady && isWalking ? (
          <>
            <div aria-live="polite" className={promptAreaClass}>
              {nearbyTitle ? (
                <NearbyPrompt
                  action={t('viewNearby')}
                  onView={handleViewNearby}
                  title={nearbyTitle}
                />
              ) : null}
              {isWalkHintShown ? (
                <p aria-hidden="true" className={walkHintClass}>
                  <span className={keyHintClass}>{t('walkHint')}</span>
                  <span className={touchHintClass}>{t('walkHintTouch')}</span>
                </p>
              ) : null}
            </div>
            <WalkStick onMove={input.setStick} />
          </>
        ) : null}
        <GalleryArtworkDialog
          index={activeIndex}
          isOpen={isArtworkOpen}
          items={items}
          onClose={handleClose}
          onMove={handleMove}
          originRect={reducedMotion ? null : originRect}
        />
      </section>
    </SceneErrorBoundary>
  );
};

const roomClass = css({
  position: 'absolute',
  inset: '0',
  overflow: 'hidden',
  // 손가락이 페이지를 밀어 장면이 가운데에서 벗어나지 않게 합니다.
  touchAction: 'none',
  // Panda는 정적인 값만 읽어 방의 `spec.background`를 그대로 적었습니다. 지금은 모든 방이 같은 색입니다.
  background: '[#14151a]',
});

const fallbackClass = css({
  position: 'absolute',
  inset: '0',
  overflowY: 'auto',
  // 위쪽 막대가 왼쪽으로 3만큼 나가 있어서, 노치가 있으면 그만큼 더 비킵니다.
  pl: '[max(var(--spacing-4), calc(env(safe-area-inset-left) + var(--spacing-3)))]',
  pr: '[max(var(--spacing-4), env(safe-area-inset-right))]',
  pt: '4',
  pb: '12',
});

const loadingClass = css({ position: 'absolute', inset: '0', pointerEvents: 'none' });

/* 글자는 방의 검정 속에 놓습니다. 상자를 띄우면 그림을 가립니다. */
const captionClass = css({
  position: 'absolute',
  insetInline: '0',
  bottom: '0',
  display: 'grid',
  justifyItems: 'center',
  gap: '3',
  pl: '[max(var(--spacing-6), env(safe-area-inset-left))]',
  pr: '[max(var(--spacing-6), env(safe-area-inset-right))]',
  pt: '24',
  pb: '[calc(var(--scene-bleed, 0px) + max(1.75rem, env(safe-area-inset-bottom)))]',
  background:
    '[linear-gradient(to top, rgb(16 17 21 / 0.86), rgb(16 17 21 / 0.5) 45%, transparent)]',
  color: 'white',
  textAlign: 'center',
  pointerEvents: 'none',
  opacity: '0',
  transition: '[opacity 280ms cubic-bezier(0.23, 1, 0.32, 1)]',
  '&[data-visible="true"]': { opacity: '1' },
  _motionReduce: { transition: '[none]' },
  // 터치 기기에서는 조이스틱 위에 적습니다.
});

/* 터치 기기에서는 조이스틱 위에 두고, 가로로 들면 낮아서 조이스틱 옆에 둡니다. */
const promptAreaClass = css({
  position: 'absolute',
  insetInline: '4',
  bottom: '[calc(var(--scene-bleed, 0px) + max(1.75rem, env(safe-area-inset-bottom)))]',
  display: 'flex',
  justifyContent: 'center',
  pointerEvents: 'none',
  '@media (any-pointer: coarse)': {
    bottom:
      '[calc(var(--scene-bleed, 0px) + max(1.75rem, env(safe-area-inset-bottom)) + var(--spacing-28))]',
  },
  '@media (any-pointer: coarse) and (orientation: landscape)': {
    bottom: '[calc(var(--scene-bleed, 0px) + max(1.75rem, env(safe-area-inset-bottom)))]',
  },
});

const walkHintClass = css({
  px: '4',
  py: '2',
  borderRadius: 'xl',
  backgroundColor: '[rgb(20 21 26 / 0.62)]',
  color: 'white',
  fontSize: 'sm',
  textAlign: 'center',
  wordBreak: 'keep-all',
});

const keyHintClass = css({ '@media (pointer: coarse)': { display: 'none' } });

const touchHintClass = css({
  display: 'none',
  '@media (pointer: coarse)': { display: 'inline' },
});

const titleClass = css({
  fontSize: 'md',
  fontWeight: 'medium',
  lineHeight: 'tight',
  wordBreak: 'keep-all',
  overflowWrap: 'anywhere',
});

const hintClass = css({
  fontSize: 'sm',
  color: '[rgb(255 255 255 / 0.72)]',
  wordBreak: 'keep-all',
});
