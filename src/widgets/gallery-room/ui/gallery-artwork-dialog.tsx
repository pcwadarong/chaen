'use client';

import { useTranslations } from 'next-intl';
import React, { useLayoutEffect, useRef } from 'react';
import { css } from 'styled-system/css';

import type { GalleryRoomItem } from '@/entities/gallery/model/schema';
import { Button } from '@/shared/ui/button/button';
import { Modal } from '@/shared/ui/modal/modal';
import { resolveSwipeStep } from '@/widgets/gallery-room/model/resolve-swipe-step';
import { GalleryArtworkDetails } from '@/widgets/gallery-room/ui/gallery-artwork-details';
import type { FrameRect } from '@/widgets/gallery-room/ui/gallery-room-canvas';

type GalleryArtworkDialogProps = {
  index: number;
  isOpen: boolean;
  items: GalleryRoomItem[];
  onClose: () => void;
  onMove: (step: -1 | 1) => void;
  originRect: FrameRect | null;
};

const EXPAND_MS = 340;
const EXPAND_EASING = 'cubic-bezier(0.23, 1, 0.32, 1)';

/**
 * 벽에 걸린 액자의 자리와 크기에서 감상 화면으로 커지게 합니다.
 * 대화상자 전체를 옮깁니다. 안쪽만 옮기면 대화상자의 overflow에 잘립니다.
 */
const useExpandFrom = (originRect: FrameRect | null) => {
  const articleRef = useRef<HTMLElement>(null);
  const originRef = useRef(originRect);

  useLayoutEffect(() => {
    const dialog = articleRef.current?.closest<HTMLElement>('[role="dialog"]');
    const origin = originRef.current;
    if (!dialog || !origin || typeof dialog.animate !== 'function') return;

    const rect = dialog.getBoundingClientRect();
    const scale = Math.max(0.05, origin.height / rect.height);
    const deltaX = origin.left + origin.width / 2 - (rect.left + rect.width / 2);
    const deltaY = origin.top + origin.height / 2 - (rect.top + rect.height / 2);
    const animation = dialog.animate(
      [
        { opacity: 0, transform: `translate(${deltaX}px, ${deltaY}px) scale(${scale})` },
        { offset: 0.3, opacity: 1 },
        { opacity: 1, transform: 'none' },
      ],
      { duration: EXPAND_MS, easing: EXPAND_EASING },
    );

    return () => animation.cancel();
  }, []);

  return articleRef;
};

type ArtworkArticleProps = Omit<GalleryArtworkDialogProps, 'isOpen' | 'onClose'> & {
  item: GalleryRoomItem;
  label: string;
};

/**
 * 감상 화면의 내용입니다. 그림을 좌우로 밀면 이웃한 작품으로 넘어갑니다.
 */
const ArtworkArticle = ({ index, item, items, label, onMove, originRect }: ArtworkArticleProps) => {
  const t = useTranslations('Gallery');
  const articleRef = useExpandFrom(originRect);
  const swipeStartRef = useRef<{ time: number; x: number; y: number } | null>(null);

  return (
    <article className={articleClass} ref={articleRef}>
      {/* 권한을 확인하는 비공개 응답이 이미지 최적화 캐시에 남지 않도록 next/image를 쓰지 않습니다. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        alt={label}
        className={imageClass}
        draggable={false}
        key={item.id}
        onContextMenu={event => event.preventDefault()}
        onPointerDown={event => {
          if (event.pointerType !== 'touch') return;
          swipeStartRef.current = { time: event.timeStamp, x: event.clientX, y: event.clientY };
        }}
        onPointerUp={event => {
          const start = swipeStartRef.current;
          swipeStartRef.current = null;
          if (!start) return;

          const step = resolveSwipeStep({
            deltaX: event.clientX - start.x,
            deltaY: event.clientY - start.y,
            durationMs: event.timeStamp - start.time,
          });
          if (step) onMove(step);
        }}
        src={item.fullSrc}
        style={{ aspectRatio: item.aspect }}
      />
      <section className={captionClass}>
        {item.title ? <h2 className={titleClass}>{item.title}</h2> : null}
        <GalleryArtworkDetails item={item} />
        <nav aria-label={t('artworkNavigation')} className={navigationClass}>
          <Button disabled={index === 0} onClick={() => onMove(-1)} size="sm">
            {t('previous')}
          </Button>
          <span aria-live="polite" className={countClass}>{`${index + 1} / ${items.length}`}</span>
          <Button disabled={index === items.length - 1} onClick={() => onMove(1)} size="sm">
            {t('next')}
          </Button>
        </nav>
      </section>
    </article>
  );
};

/**
 * 선택한 작품을 큰 2D 이미지와 설명으로 보여줍니다.
 */
export const GalleryArtworkDialog = ({
  index,
  isOpen,
  items,
  onClose,
  onMove,
  originRect,
}: GalleryArtworkDialogProps) => {
  const t = useTranslations('Gallery');
  const item = items[index];

  if (!item) return null;

  const label = item.title || t('artworkLabel', { index: index + 1 });

  return (
    <Modal ariaLabel={label} closeAriaLabel={t('closeArtwork')} isOpen={isOpen} onClose={onClose}>
      <ArtworkArticle
        index={index}
        item={item}
        items={items}
        label={label}
        onMove={onMove}
        originRect={originRect}
      />
    </Modal>
  );
};

const articleClass = css({
  display: 'grid',
  width: '[min(92vw, 72rem)]',
  maxHeight: '[90dvh]',
  overflowY: 'auto',
  background: 'surface',
  color: 'text',
  minHeight: { md: '96' },
  gridTemplateColumns: { base: '1fr', md: '[minmax(0, 1fr) 20rem]' },
});

/* 비율을 먼저 잡아, 그림을 받는 동안 대화상자의 크기가 바뀌지 않게 합니다. */
const imageClass = css({
  width: 'full',
  display: 'block',
  alignSelf: 'center',
  minWidth: '0',
  maxHeight: { base: '[60dvh]', md: '[90dvh]' },
  objectFit: 'contain',
  background: 'surfaceMuted',
  userSelect: 'none',
  touchAction: 'pan-y',
});

const captionClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '4',
  p: '6',
  pt: { base: '6', md: '12' },
});

const titleClass = css({ fontSize: 'xl', fontWeight: 'bold', lineHeight: 'tight', pr: '6' });

const navigationClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '3',
  mt: 'auto',
  pt: '4',
});

const countClass = css({ color: 'muted', fontSize: 'sm', fontVariantNumeric: 'tabular-nums' });
