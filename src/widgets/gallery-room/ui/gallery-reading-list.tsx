import { useTranslations } from 'next-intl';
import React from 'react';
import { css } from 'styled-system/css';

import type { GalleryRoomItem } from '@/entities/gallery/model/schema';
import { GalleryArtworkDetails } from '@/widgets/gallery-room/ui/gallery-artwork-details';

/**
 * 3D 없이 보는 전시 목록입니다. 글로 보기와 WebGL 미지원 환경이 함께 씁니다.
 */
export const GalleryReadingList = ({ items }: { items: GalleryRoomItem[] }) => {
  const t = useTranslations('Gallery');

  if (items.length === 0) return <p className={emptyClass}>{t('empty')}</p>;

  return (
    <ol className={listClass}>
      {items.map((item, index) => (
        <li key={item.id}>
          <article className={itemClass}>
            {/* 권한을 확인하는 비공개 응답이 이미지 최적화 캐시에 남지 않도록 next/image를 쓰지 않습니다. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              alt={item.title || t('artworkLabel', { index: index + 1 })}
              className={imageClass}
              decoding="async"
              draggable={false}
              loading="lazy"
              src={item.fullSrc}
              style={{ aspectRatio: item.aspect }}
            />
            {item.title || item.period || item.description ? (
              <div className={textClass}>
                {item.title ? <h2 className={titleClass}>{item.title}</h2> : null}
                <GalleryArtworkDetails item={item} />
              </div>
            ) : null}
          </article>
        </li>
      ))}
    </ol>
  );
};

const listClass = css({ display: 'grid', gap: '16' });

const itemClass = css({ display: 'grid', gap: '4' });

const imageClass = css({
  width: 'auto',
  maxWidth: 'full',
  maxHeight: '[80dvh]',
  mx: 'auto',
  background: 'surfaceMuted',
});

const textClass = css({ display: 'grid', gap: '3' });

const titleClass = css({ fontSize: 'xl', fontWeight: 'bold' });

const emptyClass = css({ color: 'muted', py: '16', textAlign: 'center' });
