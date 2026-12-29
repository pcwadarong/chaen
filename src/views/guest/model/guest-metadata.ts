import type { PageMetadata } from '@/shared/lib/seo/metadata';

/** 방명록은 검색에 노출하지 않습니다. */
export const guestMetadata: PageMetadata = {
  robots: {
    follow: false,
    index: false,
  },
};
