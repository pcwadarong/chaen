import React from 'react';
import { css } from 'styled-system/css';

import type { GalleryHallId } from '@/entities/gallery/model/halls';
import type { GalleryRoomItem } from '@/entities/gallery/model/schema';
import { srOnlyClass } from '@/shared/ui/styles/sr-only-style';
import { GalleryReadingList, GalleryRoom, GalleryRoomBar } from '@/widgets/gallery-room';

type GalleryHallPageProps = {
  hallId: GalleryHallId;
  isReading: boolean;
  items: GalleryRoomItem[];
  name: string;
};

/**
 * 관 하나의 페이지입니다. 3D 전시실과 글 버전이 같은 작품 목록을 씁니다.
 */
export const GalleryHallPage = ({ hallId, isReading, items, name }: GalleryHallPageProps) =>
  isReading ? (
    <main className={readingPageClass}>
      <GalleryRoomBar hallId={hallId} isReading />
      <header className={readingHeaderClass}>
        <h1 className={readingTitleClass}>{name}</h1>
        {items.length > 0 ? <span className={readingCountClass}>{items.length}</span> : null}
      </header>
      <GalleryReadingList items={items} />
    </main>
  ) : (
    <main
      className={roomPageClass}
      data-hide-app-frame-footer="true"
      data-page-scroll-mode="independent"
    >
      <h1 className={srOnlyClass}>{name}</h1>
      <GalleryRoom hallId={hallId} items={items} name={name} />
    </main>
  );

/* 모바일은 문서가 스크롤되므로 높이를 직접 정하고, 데스크톱은 앱 프레임의 남은 높이를 채웁니다. */
const roomPageClass = css({
  position: 'relative',
  width: 'full',
  height: '[calc(100dvh - var(--global-nav-height, 5.5rem))]',
  minHeight: '80',
  overflow: 'hidden',
  _desktopUp: { flex: '1', height: 'auto', minHeight: '0' },
  // 3D가 보이는 동안에는 메뉴 아래와 브라우저 막대 뒤까지 채웁니다(`useSceneBleed`).
  '&:has([data-app-immersive])': {
    flex: 'none',
    height: '[calc(100dvh + 2 * var(--scene-bleed, 0px))]',
  },
});

const readingPageClass = css({
  width: 'full',
  maxWidth: 'contentWide',
  mx: 'auto',
  // 위쪽 막대가 왼쪽으로 3만큼 나가 있어서, 노치가 있으면 그만큼 더 비킵니다.
  pl: {
    base: '[max(var(--spacing-4), calc(env(safe-area-inset-left) + var(--spacing-3)))]',
    md: '[max(var(--spacing-8), calc(env(safe-area-inset-left) + var(--spacing-3)))]',
  },
  pr: {
    base: '[max(var(--spacing-4), env(safe-area-inset-right))]',
    md: '[max(var(--spacing-8), env(safe-area-inset-right))]',
  },
  pt: { base: '4', md: '5' },
  pb: '20',
});

const readingHeaderClass = css({
  display: 'flex',
  alignItems: 'baseline',
  gap: '3',
  pt: { base: '8', md: '12' },
  pb: { base: '6', md: '8' },
});

const readingTitleClass = css({
  fontSize: '32',
  fontWeight: 'semibold',
  lineHeight: 'none',
  letterSpacing: '[-0.03em]',
});

const readingCountClass = css({ color: 'muted', fontVariantNumeric: 'tabular-nums' });
