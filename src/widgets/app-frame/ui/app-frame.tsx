import React, { type ReactNode } from 'react';
import { css } from 'styled-system/css';

import { AppFrameFooter } from '@/widgets/app-frame/ui/app-frame-footer';
import { AppFrameScrollTopButton } from '@/widgets/app-frame/ui/app-frame-scroll-top-button';

type AppFrameProps = {
  children: ReactNode;
};

/**
 * 모든 페이지가 화면 전체를 쓰는 바깥 틀입니다. 데스크톱에서는 안쪽 영역이, 좁은 화면에서는 문서가 스크롤됩니다.
 * `data-app-immersive`가 있는 3D 장면은 데스크톱에서도 문서가 스크롤됩니다.
 * `data-app-fullbleed`가 있는 글 홈은 그림이 오른쪽 끝까지 닿도록 스크롤바 자리를 비워 두지 않습니다.
 */
export const AppFrame = ({ children }: AppFrameProps) => (
  <div className={appFrameClass}>
    <div className={`${appFrameScrollViewportClass} group`} data-app-scroll-viewport="true">
      {children}
      <AppFrameFooter />
    </div>
    <AppFrameScrollTopButton />
  </div>
);

const appFrameClass = css({
  width: 'full',
  minHeight: '[100dvh]',
  position: 'relative',
  display: 'flex',
  flexDirection: 'column',
  backgroundColor: 'surface',
  _desktopUp: {
    height: 'dvh',
    minHeight: '0',
    overflow: 'hidden',
    // 장면은 막대 뒤까지 문서와 함께 스크롤돼야 해서 높이도 풉니다.
    '&:has([data-app-immersive])': {
      height: 'auto',
      minHeight: '[100dvh]',
      overflow: 'visible',
    },
  },
});

const appFrameScrollViewportClass = css({
  flex: '[1 1 auto]',
  minHeight: '0',
  _desktopUp: {
    display: 'flex',
    flexDirection: 'column',
    overflowY: 'auto',
    overscrollBehaviorY: 'contain',
    scrollbarGutter: 'stable',
    '&:has([data-page-scroll-mode="independent"])': {
      overflowY: 'hidden',
      scrollbarGutter: 'auto',
    },
    '&:has([data-app-immersive])': { overflowY: 'visible', scrollbarGutter: 'auto' },
    '&:has([data-app-fullbleed])': { scrollbarGutter: 'auto' },
  },
});
