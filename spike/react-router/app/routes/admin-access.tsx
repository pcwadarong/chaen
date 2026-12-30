import { getAdminGalleryData } from '@/features/manage-gallery/api/get-admin-gallery-data';
import { readAfterGallerySaves } from '@/features/manage-gallery/model/gallery-save-queue';
import { requireAdmin } from '@/shared/lib/auth/require-admin';
import { AdminAccessPage } from '@/views/admin-access';

import type { Route } from './+types/admin-access';

/** 누구에게 무엇을 보여줄지 정하는 권한 화면입니다. */
export const loader = async () => {
  await requireAdmin();

  return getAdminGalleryData();
};

/** 다른 관리자 화면에서 시작한 저장이 끝난 뒤에 읽습니다. 먼저 읽으면 방금 끈 코드가 켜진 것으로 보입니다. */
export const clientLoader = ({ serverLoader }: Route.ClientLoaderArgs) =>
  readAfterGallerySaves(serverLoader);

const AdminAccessRoute = ({ loaderData }: Route.ComponentProps) => (
  <AdminAccessPage {...loaderData} />
);

export default AdminAccessRoute;
