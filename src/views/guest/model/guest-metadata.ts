import type { Metadata } from 'next';

/** 방명록은 검색에 노출하지 않습니다. */
export const guestMetadata: Metadata = {
  robots: {
    follow: false,
    index: false,
  },
};
