'use client';

import { useTranslations } from 'next-intl';
import React, { useLayoutEffect, useRef, useState } from 'react';
import { css } from 'styled-system/css';

import type { GalleryRoomItem } from '@/entities/gallery/model/schema';
import { Button } from '@/shared/ui/button/button';
import { ChevronRightIcon } from '@/shared/ui/icons/app-icons';
import { Modal } from '@/shared/ui/modal/modal';
import { srOnlyClass } from '@/shared/ui/styles/sr-only-style';
import type { FrameRect } from '@/widgets/gallery-room/model/frame-rect';
import { createSwipeTracker } from '@/widgets/gallery-room/model/resolve-swipe-step';
import { ArtworkProgress } from '@/widgets/gallery-room/ui/artwork-progress';
import { GalleryArtworkDetails } from '@/widgets/gallery-room/ui/gallery-artwork-details';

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
 * 좌우로 밀 수 있는 그림입니다. 작품마다 새로 만들어, 이전 그림에 닿아 있던 손가락이 남지 않게 합니다.
 */
const ArtworkImage = ({
  item,
  label,
  onMove,
}: Pick<ArtworkArticleProps, 'item' | 'label' | 'onMove'>) => {
  const [swipeTracker] = useState(createSwipeTracker);

  return (
    // 권한을 확인하는 비공개 응답이 이미지 최적화 캐시에 남지 않도록 next/image를 쓰지 않습니다.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      alt={label}
      className={imageClass}
      draggable={false}
      onContextMenu={event => event.preventDefault()}
      onPointerCancel={event => swipeTracker.cancel(event)}
      onPointerDown={event => {
        if (event.pointerType === 'touch') swipeTracker.down(event);
      }}
      onPointerUp={event => {
        const step = event.pointerType === 'touch' ? swipeTracker.up(event) : null;
        if (step) onMove(step);
      }}
      src={item.fullSrc}
      style={{ aspectRatio: item.aspect }}
    />
  );
};

/**
 * 감상 화면의 내용입니다. 그림을 좌우로 밀면 이웃한 작품으로 넘어갑니다.
 */
const ArtworkArticle = ({ index, item, items, label, onMove, originRect }: ArtworkArticleProps) => {
  const t = useTranslations('Gallery');
  const articleRef = useExpandFrom(originRect);

  return (
    <article className={articleClass} ref={articleRef}>
      <ArtworkImage item={item} key={item.id} label={label} onMove={onMove} />
      <section className={captionClass}>
        {item.title || item.period || item.description ? (
          // 좁은 화면에서는 안에서 스크롤되므로, 키보드로 내려 읽을 수 있게 초점을 받습니다.

          <section aria-label={label} className={textClass} tabIndex={0}>
            {item.title ? <h2 className={titleClass}>{item.title}</h2> : null}
            <GalleryArtworkDetails item={item} />
          </section>
        ) : null}
        <nav aria-label={t('artworkNavigation')} className={navigationClass}>
          <Button
            aria-label={t('previous')}
            className={stepClass}
            disabled={index === 0}
            onClick={() => onMove(-1)}
            variant="ghost"
          >
            <ChevronRightIcon aria-hidden="true" className={previousIconClass} size="md" />
          </Button>
          <span aria-live="polite" className={countClass}>
            <span className={srOnlyClass}>{`${index + 1} / ${items.length}`}</span>
            <ArtworkProgress count={items.length} index={index} />
          </span>
          <Button
            aria-label={t('next')}
            className={stepClass}
            disabled={index === items.length - 1}
            onClick={() => onMove(1)}
            variant="ghost"
          >
            <ChevronRightIcon aria-hidden="true" size="md" />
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
    <Modal
      ariaLabel={label}
      closeAriaLabel={t('closeArtwork')}
      isFullScreenOnMobile
      isOpen={isOpen}
      onClose={onClose}
    >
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

/* 좁은 화면은 그림이 화면을 다 쓰고, 설명과 이동은 아래에 붙습니다. 그림이 바뀌어도 버튼 자리는 그대로입니다. */
const articleClass = css({
  display: 'grid',
  width: { base: '[100vw]', md: '[min(92vw, 72rem)]' },
  height: { base: '[100dvh]', md: 'auto' },
  maxHeight: { base: '[100dvh]', md: '[90dvh]' },
  overflowY: { base: 'hidden', md: 'auto' },
  background: { base: '[#101115]', md: 'surface' },
  color: { base: 'white', md: 'text' },
  minHeight: { md: '96' },
  gridTemplateColumns: { base: '[minmax(0, 1fr)]', md: '[minmax(0, 1fr) 20rem]' },
  gridTemplateRows: { base: '[minmax(0, 1fr) auto]', md: '[none]' },
});

/* 비율을 먼저 잡아, 그림을 받는 동안 대화상자의 크기가 바뀌지 않게 합니다. */
const imageClass = css({
  width: 'full',
  height: { base: 'full', md: 'auto' },
  display: 'block',
  alignSelf: 'center',
  minWidth: '0',
  minHeight: '0',
  maxHeight: { base: 'full', md: '[90dvh]' },
  objectFit: 'contain',
  pt: { base: '[calc(3.25rem + env(safe-area-inset-top))]', md: '0' },
  background: { md: 'surfaceMuted' },
  userSelect: 'none',
  /* 가로는 작품 넘기기에 쓰고, 세로 스크롤과 두 손가락 확대는 브라우저에 맡깁니다. */
  touchAction: '[pan-y pinch-zoom]',
});

const captionClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: { base: '2', md: '4' },
  px: { base: '5', md: '6' },
  pt: { base: '4', md: '12' },
  pb: { base: '[max(0.75rem, env(safe-area-inset-bottom))]', md: '6' },
});

const textClass = css({
  _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[2px]' },
  display: 'flex',
  flexDirection: 'column',
  gap: { base: '2', md: '4' },
  maxHeight: { base: '[28dvh]', md: '[none]' },
  overflowY: 'auto',
  fontSize: { base: 'sm', md: 'md' },
  '& dt': { color: { base: '[rgb(255 255 255 / 0.72)]', md: 'muted' } },
});

const titleClass = css({
  fontSize: { base: 'md', md: 'xl' },
  fontWeight: { base: 'semibold', md: 'bold' },
  lineHeight: 'tight',
  pr: { md: '6' },
});

const navigationClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '3',
  mt: 'auto',
  mx: { base: '-3', md: '0' },
  pt: { base: '0', md: '4' },
});

const stepClass = css({
  width: '11',
  height: '11',
  p: '0',
  borderRadius: 'full',
  '& svg': { color: '[currentColor]' },
  '&&': { color: { base: 'white', md: 'text' } },
});

const previousIconClass = css({ transform: '[rotate(180deg)]' });

const countClass = css({ color: { base: '[rgb(255 255 255 / 0.72)]', md: 'muted' } });
