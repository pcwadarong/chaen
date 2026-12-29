import React, { type ReactNode } from 'react';
import { css } from 'styled-system/css';

import { AppFrameFooter } from '@/widgets/app-frame/ui/app-frame-footer';
import { AppFrameScrollTopButton } from '@/widgets/app-frame/ui/app-frame-scroll-top-button';

type AppFrameProps = {
  children: ReactNode;
};

/**
 * 데스크톱에서는 앱 전체를 중앙 프레임 안에 렌더링하고,
 * 좁은 화면에서는 프레임을 해제해 기존처럼 화면 전체를 사용합니다.
 * `data-app-immersive`가 있는 3D 장면이나 `data-app-fullbleed`가 있는 글 홈에서는 데스크톱에서도 프레임을 풉니다.
 */
export const AppFrame = ({ children }: AppFrameProps) => (
  <div className={appFrameRootClass}>
    <div className={appFrameClass}>
      <div className={`${appFrameScrollViewportClass} group`} data-app-scroll-viewport="true">
        {children}
        <AppFrameFooter />
      </div>
      <AppFrameScrollTopButton />
    </div>
  </div>
);

const appFrameRootClass = css({
  minHeight: '[100dvh]',
  _desktopUp: {
    p: '[1.25rem]',
    '&:has([data-app-immersive], [data-app-fullbleed])': { p: '0' },
  },
});

const appFrameClass = css({
  width: 'full',
  minHeight: '[100dvh]',
  mx: 'auto',
  position: 'relative',
  display: 'flex',
  flexDirection: 'column',
  backgroundColor: 'surface',
  _desktopUp: {
    width: 'full',
    maxWidth: 'appFrameMax',
    height: '[calc(100dvh - 2.5rem)]',
    minHeight: '0',
    overflow: 'hidden',
    border: '[1px solid var(--colors-border)]',
    borderRadius: '[2rem]',
    boxShadow: 'floating',
    backdropFilter: '[blur(24px) saturate(120%)]',
    transform: 'translateZ(0)',
    // 장면은 막대 뒤까지 문서와 함께 스크롤돼야 해서 높이도 풉니다.
    '&:has([data-app-immersive], [data-app-fullbleed])': {
      maxWidth: 'full',
      height: 'auto',
      minHeight: '[100dvh]',
      overflow: 'visible',
      border: 'none',
      borderRadius: '[0px]',
      boxShadow: '[none]',
      backdropFilter: '[none]',
      transform: '[none]',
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
    '&:has([data-app-immersive], [data-app-fullbleed])': {
      overflowY: 'visible',
      scrollbarGutter: 'auto',
    },
  },
});
