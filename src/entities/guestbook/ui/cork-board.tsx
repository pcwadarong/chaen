import React, { type ReactNode } from 'react';
import { css } from 'styled-system/css';

/** 마을 게시판의 초록 나무 틀과 코르크판입니다. 쪽지나 불러오는 중이라는 안내를 안에 놓습니다. */
export const CorkBoard = ({ children }: { children: ReactNode }) => (
  <div className={frameClass}>
    <div className={corkClass}>{children}</div>
  </div>
);

/** 코르크판에 바로 적는 짧은 안내입니다. */
export const CorkMessage = ({
  children,
  role,
}: {
  children: ReactNode;
  role?: 'alert' | 'status';
}) => (
  <p className={messageClass} role={role}>
    {children}
  </p>
);

const frameClass = css({
  boxSizing: 'border-box',
  display: 'flex',
  width: 'full',
  maxWidth: '[76rem]',
  minHeight: '0',
  flex: '[0 1 46rem]',
  p: { base: '3', md: '6' },
  '@media (max-height: 479px)': { p: '3' },
  borderRadius: 'xl',
  background: '[linear-gradient(#55682f, #3d4c22)]',
  boxShadow: '[0 1.25rem 3rem rgb(0 0 0 / 0.4), inset 0 2px 0 #7f9350]',
  pointerEvents: 'auto',
});

const corkClass = css({
  boxSizing: 'border-box',
  display: 'grid',
  flex: '1',
  minWidth: '0',
  overflowY: 'auto',
  overscrollBehavior: 'contain',
  borderRadius: 'sm',
  background: '[radial-gradient(#8a5838, #6b4029)]',
  boxShadow: '[inset 0 6px 16px rgb(0 0 0 / 0.45)]',
});

const messageClass = css({
  m: 'auto',
  p: '6',
  color: '[#fff0cd]',
  fontWeight: 'medium',
  textAlign: 'center',
  wordBreak: 'keep-all',
});
