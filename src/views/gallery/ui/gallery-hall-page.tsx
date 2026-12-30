import React from 'react';
import { css } from 'styled-system/css';

import type { GalleryHallId } from '@/entities/gallery/model/halls';
import type { GalleryRoomItem } from '@/entities/gallery/model/schema';
import { srOnlyClass } from '@/shared/ui/styles/sr-only-style';
import { GalleryRoom } from '@/widgets/gallery-room';

type GalleryHallPageProps = {
  hallId: GalleryHallId;
  items: GalleryRoomItem[];
  name: string;
};

/**
 * 관 하나의 3D 전시실입니다. 글로 보는 갤러리는 `GalleryCatalogPage`입니다.
 */
export const GalleryHallPage = ({ hallId, items, name }: GalleryHallPageProps) => (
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
