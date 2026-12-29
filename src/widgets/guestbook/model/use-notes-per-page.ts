'use client';

import { useSyncExternalStore } from 'react';

/** 휴대폰을 세로나 가로로 든 폭과 높이입니다. */
const SMALL_SCREEN = '(max-width: 767px), (max-height: 479px)';

const subscribe = (onChange: () => void) => {
  const query = window.matchMedia(SMALL_SCREEN);
  query.addEventListener('change', onChange);

  return () => query.removeEventListener('change', onChange);
};

/**
 * 게시판 한 장에 꽂을 쪽지의 수입니다.
 *
 * @returns 휴대폰이면 4, 넓은 화면이면 8
 */
export const useNotesPerPage = () =>
  useSyncExternalStore(
    subscribe,
    () => (window.matchMedia(SMALL_SCREEN).matches ? 4 : 8),
    () => 8,
  );
