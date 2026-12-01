import React, { type ReactNode } from 'react';
import { css } from 'styled-system/css';

type EditorFrameProps = {
  children: ReactNode;
};

/**
 * 글을 쓰는 동안 화면 전체를 에디터에 내어 주는 틀입니다.
 * 사이트 메뉴는 `data-editor-frame`을 본 관리자 레이아웃이 숨깁니다.
 */
export const EditorFrame = ({ children }: EditorFrameProps) => (
  <main className={frameClass} data-editor-frame="true">
    {children}
  </main>
);

const frameClass = css({
  display: 'flex',
  flexDirection: 'column',
  width: 'full',
  minWidth: '0',
  height: 'dvh',
  overflow: 'hidden',
  background: 'surface',
});
