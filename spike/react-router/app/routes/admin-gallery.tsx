import { readGalleryStateForAdmin } from '@/entities/gallery/api/gallery-store';
import { listPhotoFiles } from '@/entities/hero-photo/api/list-photo-files';
import { requireAdmin } from '@/shared/lib/auth/require-admin';
import { AdminGalleryPage } from '@/views/admin-gallery';

import type { Route } from './+types/admin-gallery';

/**
 * 관리자 갤러리입니다(src/app/admin/(console)/gallery/page.tsx와 같습니다).
 * 입장권 서명 키는 브라우저로 내려보내지 않습니다.
 */
export const loader = async () => {
  await requireAdmin();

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

const AdminGalleryRoute = ({ loaderData }: Route.ComponentProps) => (
  <AdminGalleryPage {...loaderData} />
);

export default AdminGalleryRoute;
