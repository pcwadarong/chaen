import { readGalleryState } from '@/entities/gallery/api/gallery-store';
import type { GalleryVisitor } from '@/entities/gallery/lib/gallery-access';
import { readHeldTickets } from '@/entities/gallery/lib/gallery-secret';
import { getServerAuthState } from '@/shared/lib/auth/get-server-auth-state';
import { cookies } from '@/shared/lib/http/request-context';

import 'server-only';

/** 방문자가 가진 입장권을 담는 쿠키 이름입니다. */
export const GALLERY_PASS_COOKIE_NAME = 'chaen_gallery_pass';

/**
 * 관리자 확인에 실패하면 방문자로 취급합니다.
 */
const readIsAdmin = async () => {
  try {
    return (await getServerAuthState()).isAdmin;
  } catch {
    return false;
  }
};

/**
 * 현재 요청의 갤러리 설정, 관리자 여부, 유효한 티켓을 읽습니다.
 */
export const getGalleryVisitor = async (): Promise<GalleryVisitor> => {
  const [state, cookieStore, isAdmin] = await Promise.all([
    readGalleryState(),
    cookies(),
    readIsAdmin(),
  ]);

  return {
    heldTickets: readHeldTickets(
      cookieStore.get(GALLERY_PASS_COOKIE_NAME)?.value,
      state?.tickets ?? [],
    ),
    isAdmin,
    state,
  };
};
