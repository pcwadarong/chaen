'use client';

import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { css } from 'styled-system/css';

import type { GalleryHallId } from '@/entities/gallery/model/halls';
import type { GalleryRoomItem } from '@/entities/gallery/model/schema';
import { SceneLoadingShell } from '@/entities/scene/ui/scene-loading-shell';
import { usePrefersReducedMotion } from '@/shared/lib/dom/use-prefers-reduced-motion';
import { useSceneWebglAvailability } from '@/shared/lib/dom/use-scene-webgl-availability';
import { Button } from '@/shared/ui/button/button';
import type { FrameRect, MeasureFrame } from '@/widgets/gallery-room/model/frame-rect';
import { createGalleryRoomLayout } from '@/widgets/gallery-room/model/gallery-room-layout';
import type { WalkInHallId } from '@/widgets/gallery-room/model/gallery-room-theme';
import { COMMERCIAL_ROOM_SPEC } from '@/widgets/gallery-room/model/rooms/commercial-room-spec';
import { ILLUSTRATION_ROOM_SPEC } from '@/widgets/gallery-room/model/rooms/illustration-room-spec';
import { PHOTO_ROOM_SPEC } from '@/widgets/gallery-room/model/rooms/photo-room-spec';
import { BakedGalleryRoom } from '@/widgets/gallery-room/ui/baked-room/baked-gallery-room';
import { GalleryArtworkDialog } from '@/widgets/gallery-room/ui/gallery-artwork-dialog';
import { GalleryReadingList } from '@/widgets/gallery-room/ui/gallery-reading-list';
import { GalleryRoomBar } from '@/widgets/gallery-room/ui/gallery-room-bar';

const GalleryRoomCanvas = dynamic(
  () =>
    import('@/widgets/gallery-room/ui/gallery-room-canvas').then(
      module => module.GalleryRoomCanvas,
    ),
  { loading: () => <SceneLoadingShell />, ssr: false },
);

const OVERVIEW_INDEX = -1;

/** 빛을 구운 모델로 그리는 관입니다. 나머지 관은 걸어 다니며 봅니다. */
const BAKED_ROOM_SPECS = {
  commission: COMMERCIAL_ROOM_SPEC,
  illustration: ILLUSTRATION_ROOM_SPEC,
  photo: PHOTO_ROOM_SPEC,
} as const;

/**
 * 빛을 구운 모델로 그리는 관인지 확인합니다.
 */
const isBakedHall = (hallId: GalleryHallId): hallId is keyof typeof BAKED_ROOM_SPECS =>
  hallId in BAKED_ROOM_SPECS;

type GalleryRoomProps = { items: GalleryRoomItem[]; name: string };

/**
 * 걸어 다니며 보는 전시실입니다. WebGL을 쓸 수 없으면 같은 작품을 목록으로 보여줍니다.
 */
const WalkInRoom = ({ hallId, items, name }: GalleryRoomProps & { hallId: WalkInHallId }) => {
  const t = useTranslations('Gallery');
  const isWebglAvailable = useSceneWebglAvailability();
  const reducedMotion = usePrefersReducedMotion();
  const [activeIndex, setActiveIndex] = useState(OVERVIEW_INDEX);
  const [isArtworkOpen, setIsArtworkOpen] = useState(false);
  const layout = useMemo(() => createGalleryRoomLayout(items), [items]);
  const activeItem = items[activeIndex];

  const measureFrameRef = useRef<MeasureFrame | null>(null);
  const openOnArriveRef = useRef<number | null>(null);
  const arrivedIndexRef = useRef<number | null>(null);
  const [originRect, setOriginRect] = useState<FrameRect | null>(null);

  /**
   * 화면에 보이는 액자 자리에서부터 감상 화면을 엽니다.
   */
  const openArtwork = useCallback((index: number) => {
    openOnArriveRef.current = null;
    setOriginRect(measureFrameRef.current?.(index) ?? null);
    setIsArtworkOpen(true);
  }, []);

  useEffect(() => {
    arrivedIndexRef.current = null;
  }, [activeIndex]);

  /**
   * 액자를 고르면 그 앞으로 걸어간 뒤 감상 화면을 엽니다.
   * 이미 앞에 서 있으면 바로 열고, 걸어가는 중이면 도착할 때까지 기다립니다.
   */
  const handleSelect = (index: number) => {
    if (index === activeIndex && arrivedIndexRef.current === index) return openArtwork(index);

    openOnArriveRef.current = index;
    setActiveIndex(index);
  };

  /**
   * 카메라가 작품 앞에 도착했을 때, 열기로 한 작품이면 감상 화면을 엽니다.
   */
  const handleArrive = (index: number) => {
    arrivedIndexRef.current = index;
    if (openOnArriveRef.current === index) openArtwork(index);
  };

  /**
   * 이웃한 작품으로 한 칸 이동합니다. 첫 작품 앞은 입구이고, 감상 중에는 작품 안에서만 움직입니다.
   */
  const handleMove = useCallback(
    (step: -1 | 1) => {
      const firstIndex = isArtworkOpen ? 0 : OVERVIEW_INDEX;

      openOnArriveRef.current = null;
      setActiveIndex(index => Math.min(items.length - 1, Math.max(firstIndex, index + step)));
    },
    [isArtworkOpen, items.length],
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.target instanceof Element && event.target.closest('input, textarea, select'))
        return;

      if (event.key === 'ArrowLeft') handleMove(-1);
      if (event.key === 'ArrowRight') handleMove(1);
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleMove]);

  if (isWebglAvailable === false) {
    return (
      <div className={fallbackClass}>
        <GalleryRoomBar canToggle={false} hallId={hallId} isReading />
        <GalleryReadingList items={items} />
      </div>
    );
  }

  return (
    <section aria-label={name} className={roomClass}>
      {isWebglAvailable ? (
        <GalleryRoomCanvas
          activeIndex={activeIndex}
          hallId={hallId}
          layout={layout}
          measureFrameRef={measureFrameRef}
          onArrive={handleArrive}
          onSelect={handleSelect}
          onSwipe={handleMove}
          reducedMotion={reducedMotion}
        />
      ) : (
        <SceneLoadingShell />
      )}
      <GalleryRoomBar hallId={hallId} />
      <div className={panelClass}>
        <p aria-live="polite" className={statusClass}>
          {items.length === 0
            ? t('empty')
            : activeItem
              ? [`${activeIndex + 1} / ${items.length}`, activeItem.title]
                  .filter(Boolean)
                  .join(' · ')
              : t('roomHint')}
        </p>
        {items.length > 0 ? (
          <div className={controlsClass}>
            <Button
              disabled={activeIndex === OVERVIEW_INDEX}
              onClick={() => handleMove(-1)}
              size="sm"
            >
              {t('previous')}
            </Button>
            <Button
              disabled={!activeItem}
              onClick={() => openArtwork(activeIndex)}
              size="sm"
              tone="black"
            >
              {t('viewArtwork')}
            </Button>
            <Button
              disabled={activeIndex === items.length - 1}
              onClick={() => handleMove(1)}
              size="sm"
            >
              {t('next')}
            </Button>
          </div>
        ) : null}
      </div>
      <GalleryArtworkDialog
        index={activeIndex}
        isOpen={isArtworkOpen}
        items={items}
        onClose={() => setIsArtworkOpen(false)}
        onMove={handleMove}
        originRect={reducedMotion ? null : originRect}
      />
    </section>
  );
};

/**
 * 관에 맞는 전시실을 고릅니다.
 */
export const GalleryRoom = ({ hallId, ...props }: GalleryRoomProps & { hallId: GalleryHallId }) =>
  isBakedHall(hallId) ? (
    <BakedGalleryRoom spec={BAKED_ROOM_SPECS[hallId]} {...props} />
  ) : (
    <WalkInRoom hallId={hallId} {...props} />
  );

const roomClass = css({ position: 'absolute', inset: '0', overflow: 'hidden' });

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

const panelClass = css({
  position: 'absolute',
  left: '[max(var(--spacing-4), env(safe-area-inset-left))]',
  right: '[max(var(--spacing-4), env(safe-area-inset-right))]',
  bottom: '[max(1rem, env(safe-area-inset-bottom))]',
  mx: 'auto',
  width: 'fit',
  maxWidth: '[calc(100% - 2rem)]',
  display: 'grid',
  gap: '2',
  justifyItems: 'center',
  px: '4',
  py: '3',
  borderRadius: '2xl',
  background: 'surface',
  boxShadow: 'floating',
});

const statusClass = css({
  fontSize: 'sm',
  textAlign: 'center',
  wordBreak: 'keep-all',
  overflowWrap: 'anywhere',
});

const controlsClass = css({
  display: 'flex',
  gap: '2',
  flexWrap: 'wrap',
  justifyContent: 'center',
});
