import React from 'react';
import { css } from 'styled-system/css';

import { GalleryLobby, type GalleryLobbyHall } from '@/widgets/gallery-room';

/**
 * 모든 관의 문이 있는 3D 로비입니다. 글로 보는 갤러리는 `GalleryCatalogPage`입니다.
 */
export const GalleryLobbyPage = ({ halls }: { halls: GalleryLobbyHall[] }) => (
  <main
    className={lobbyPageClass}
    data-hide-app-frame-footer="true"
    data-page-scroll-mode="independent"
  >
    <GalleryLobby halls={halls} />
  </main>
);

/* 모바일은 문서가 스크롤되므로 높이를 직접 정하고, 데스크톱은 앱 프레임의 남은 높이를 채웁니다. */
const lobbyPageClass = css({
  position: 'relative',
  width: 'full',
  height: '[calc(100dvh - var(--global-nav-height, 5.5rem))]',
  minHeight: '96',
  overflow: 'hidden',
  _desktopUp: { flex: '1', height: 'auto', minHeight: '0' },
  // 3D가 보이는 동안에는 메뉴 아래와 브라우저 막대 뒤까지 채웁니다(`useSceneBleed`).
  '&:has([data-app-immersive])': {
    flex: 'none',
    height: '[calc(100dvh + 2 * var(--scene-bleed, 0px))]',
  },
});
