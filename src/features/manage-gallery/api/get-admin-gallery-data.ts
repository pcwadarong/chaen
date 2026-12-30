import { readGalleryStateForAdmin } from '@/entities/gallery/api/gallery-store';
import { listPhotoFiles } from '@/entities/hero-photo/api/list-photo-files';

import 'server-only';

/**
 * 작품 화면과 권한 화면이 함께 쓰는 갤러리 설정과 사진 목록을 읽습니다.
 * 입장권 서명 키는 브라우저로 내려보내지 않습니다.
 *
 * @returns 화면을 만든 시각과 설정, 사진입니다. 사진을 읽지 못하면 사진만 `null`입니다.
 */
export const getAdminGalleryData = async () => {
  const [{ tickets, ...state }, photos] = await Promise.all([
    readGalleryStateForAdmin(),
    // 사진 목록을 읽지 못해도 코드와 그림은 관리할 수 있어야 합니다.
    listPhotoFiles().catch(() => null),
  ]);

  return {
    initialNow: Date.now(),
    initialPhotos: photos,
    initialState: { ...state, tickets: tickets.map(ticket => ({ ...ticket, passSecret: '' })) },
  };
};
