'use client';

import { useTranslations } from 'next-intl';
import React, { type CSSProperties, useState } from 'react';
import { css } from 'styled-system/css';

import type { GalleryRoomItem } from '@/entities/gallery/model/schema';
import { GalleryArtworkDialog } from '@/widgets/gallery-room/ui/gallery-artwork-dialog';

/**
 * 3D 없이 보는 전시 목록입니다. 글로 보기와 WebGL 미지원 환경이 함께 씁니다.
 * 한 줄의 그림은 높이가 모두 같고, 누르면 크게 봅니다.
 */
export const GalleryReadingList = ({ items }: { items: GalleryRoomItem[] }) => {
  const t = useTranslations('Gallery');
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  if (items.length === 0) return <p className={emptyClass}>{t('empty')}</p>;

  return (
    <>
      <ol className={listClass}>
        {items.map((item, index) => (
          <li
            className={itemClass}
            key={item.id}
            style={{ '--aspect': item.aspect } as CSSProperties}
          >
            <article className={articleClass}>
              <button className={buttonClass} onClick={() => setOpenIndex(index)} type="button">
                {/* 권한을 확인하는 비공개 응답이 이미지 최적화 캐시에 남지 않도록 next/image를 쓰지 않습니다. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  alt={item.title || t('artworkLabel', { index: index + 1 })}
                  className={imageClass}
                  decoding="async"
                  draggable={false}
                  loading="lazy"
                  onContextMenu={event => event.preventDefault()}
                  src={item.wallSrc}
                />
              </button>
              {item.title || item.period || item.description ? (
                <div className={textClass}>
                  {item.title ? <h2 className={titleClass}>{item.title}</h2> : null}
                  {item.period ? <p className={periodClass}>{item.period}</p> : null}
                  {item.description ? <p className={descriptionClass}>{item.description}</p> : null}
                </div>
              ) : null}
            </article>
          </li>
        ))}
      </ol>
      <GalleryArtworkDialog
        index={openIndex ?? -1}
        isOpen={openIndex !== null}
        items={items}
        onClose={() => setOpenIndex(null)}
        onMove={step =>
          setOpenIndex(index =>
            index === null ? null : Math.min(items.length - 1, Math.max(0, index + step)),
          )
        }
        originRect={null}
      />
    </>
  );
};

/* 폭을 비율만큼 나눠 가지면 한 줄의 높이가 같아집니다. 늘어나는 값의 합이 1보다 작으면 줄을 다 채우지 못해 10배로 씁니다.
   마지막 줄은 채움 칸이 있어 커지지 않습니다. */
const listClass = css({
  display: 'flex',
  flexWrap: 'wrap',
  columnGap: { base: '4', md: '6' },
  rowGap: { base: '10', md: '12' },
  _tabletUp: { _after: { content: '""', flex: '[100 1 0]' } },
});

const itemClass = css({
  minWidth: '0',
  flex: {
    base: '[calc(var(--aspect) * 10) 1 calc(var(--aspect) * 15rem)]',
    md: '[calc(var(--aspect) * 10) 1 calc(var(--aspect) * 17rem)]',
  },
});

const articleClass = css({ display: 'grid', gap: '3' });

const buttonClass = css({
  display: 'block',
  width: 'full',
  cursor: 'zoom-in',
  _focusVisible: { outline: '[2px solid var(--colors-primary)]', outlineOffset: '[4px]' },
});

const imageClass = css({
  width: 'full',
  height: 'auto',
  aspectRatio: '[var(--aspect)]',
  objectFit: 'cover',
  background: 'surfaceMuted',
  '@media (hover: hover) and (pointer: fine)': {
    transition: '[opacity 160ms ease]',
    _hover: { opacity: '0.92' },
  },
});

const textClass = css({
  display: 'grid',
  gridTemplateColumns: '[minmax(0, 1fr) auto]',
  columnGap: '3',
  rowGap: '1',
  fontSize: 'sm',
});

const titleClass = css({ fontWeight: 'semibold', overflowWrap: 'anywhere' });

const periodClass = css({
  gridColumn: '[-2 / -1]',
  color: 'muted',
  fontVariantNumeric: 'tabular-nums',
  whiteSpace: 'nowrap',
});

const descriptionClass = css({
  gridColumn: '[1 / -1]',
  color: 'muted',
  lineHeight: 'relaxed',
  whiteSpace: 'pre-line',
  overflowWrap: 'anywhere',
});

const emptyClass = css({ color: 'muted', py: '16', textAlign: 'center' });
