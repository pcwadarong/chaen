'use client';

import { useLinkStatus } from 'next/link';
import React, { type ReactNode } from 'react';
import { css } from 'styled-system/css';

/**
 * 누른 링크가 화면을 불러오는 중인지 표시합니다. 링크 안에 두고, 모양은 바깥 링크가 정합니다.
 */
export const LinkPendingMark = () => {
  const { pending } = useLinkStatus();

  return pending ? <span aria-hidden className={markClass} data-pending="" /> : null;
};

/**
 * 링크의 아이콘입니다. 누르면 화면이 뜰 때까지 돌아가는 표시로 바뀝니다.
 */
export const LinkPendingIcon = ({ children }: { children: ReactNode }) => {
  const { pending } = useLinkStatus();

  return pending ? <span aria-hidden className={spinnerClass} data-pending="" /> : children;
};

const markClass = css({ display: 'none' });

const spinnerClass = css({
  flex: 'none',
  display: 'block',
  width: '4',
  height: '4',
  borderRadius: 'full',
  border: '[2px solid currentColor]',
  borderTopColor: 'transparent',
  animation: 'spin',
  _motionReduce: { animationDuration: '[2s]' },
});
