'use client';

import { useTranslations } from 'next-intl';
import React from 'react';
import { css } from 'styled-system/css';

import type { GalleryRoomItem } from '@/entities/gallery/model/schema';
import { Button } from '@/shared/ui/button/button';
import { Modal } from '@/shared/ui/modal/modal';
import { GalleryArtworkDetails } from '@/widgets/gallery-room/ui/gallery-artwork-details';

type GalleryArtworkDialogProps = {
  index: number;
  isOpen: boolean;
  items: GalleryRoomItem[];
  onClose: () => void;
  onMove: (step: -1 | 1) => void;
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
}: GalleryArtworkDialogProps) => {
  const t = useTranslations('Gallery');
  const item = items[index];

  if (!item) return null;

  const label = item.title || t('artworkLabel', { index: index + 1 });

  return (
    <Modal ariaLabel={label} closeAriaLabel={t('closeArtwork')} isOpen={isOpen} onClose={onClose}>
      <article className={articleClass}>
        {/* 권한을 확인하는 비공개 응답이 이미지 최적화 캐시에 남지 않도록 next/image를 쓰지 않습니다. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          alt={label}
          className={imageClass}
          draggable={false}
          key={item.id}
          onContextMenu={event => event.preventDefault()}
          src={item.fullSrc}
        />
        <section className={captionClass}>
          {item.title ? <h2 className={titleClass}>{item.title}</h2> : null}
          <GalleryArtworkDetails item={item} />
          <nav aria-label={t('artworkNavigation')} className={navigationClass}>
            <Button disabled={index === 0} onClick={() => onMove(-1)} size="sm">
              {t('previous')}
            </Button>
            <span
              aria-live="polite"
              className={countClass}
            >{`${index + 1} / ${items.length}`}</span>
            <Button disabled={index === items.length - 1} onClick={() => onMove(1)} size="sm">
              {t('next')}
            </Button>
          </nav>
        </section>
      </article>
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
  gridTemplateColumns: { base: '1fr', md: '[minmax(0, 1fr) 20rem]' },
});

const imageClass = css({
  width: 'full',
  height: 'full',
  maxHeight: { base: '[60dvh]', md: '[90dvh]' },
  objectFit: 'contain',
  background: 'surfaceMuted',
  userSelect: 'none',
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
