import { GALLERY_PASS_COOKIE_NAME } from '@/entities/gallery/api/get-gallery-visitor';
import {
  addGalleryPass,
  GALLERY_PASS_MAX_AGE_SECONDS,
} from '@/entities/gallery/lib/gallery-secret';
import type { GalleryTicket } from '@/entities/gallery/model/schema';

import 'server-only';

/**
 * 새 코드를 더한 입장권 쿠키를 만듭니다. 이미지 API도 같은 쿠키를 읽어야 해서 경로를 `/`로 둡니다.
 */
export const buildGalleryPassCookie = (
  currentValue: string | undefined,
  ticket: GalleryTicket,
) => ({
  httpOnly: true,
  maxAge: GALLERY_PASS_MAX_AGE_SECONDS,
  name: GALLERY_PASS_COOKIE_NAME,
  path: '/',
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  value: addGalleryPass(currentValue, ticket),
});
