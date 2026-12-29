'use client';

import React, { type ReactNode } from 'react';
import { createPath, useNavigation } from 'react-router';
import { css } from 'styled-system/css';

type LinkPendingMarkProps = {
  /** 바깥 링크의 주소입니다. 이 주소로 이동하는 중인지 비교합니다. */
  href: string;
};

type LinkPendingIconProps = LinkPendingMarkProps & { children: ReactNode };

/** 지금 `href`로 이동하는 중인지 알려줍니다. */
const useIsPending = (href: string) => {
  const { location } = useNavigation();

  return location !== undefined && createPath(location) === href;
};

/**
 * 누른 링크가 화면을 불러오는 중인지 표시합니다. 링크 안에 두고, 모양은 바깥 링크가 정합니다.
 */
export const LinkPendingMark = ({ href }: LinkPendingMarkProps) => {
  const pending = useIsPending(href);

  return pending ? <span aria-hidden className={markClass} data-pending="" /> : null;
};

/**
 * 링크의 아이콘입니다. 누르면 화면이 뜰 때까지 돌아가는 표시로 바뀝니다.
 */
export const LinkPendingIcon = ({ children, href }: LinkPendingIconProps) => {
  const pending = useIsPending(href);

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
