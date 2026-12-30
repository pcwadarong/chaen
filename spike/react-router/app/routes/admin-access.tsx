import { getAdminGalleryData } from '@/features/manage-gallery/api/get-admin-gallery-data';
import { requireAdmin } from '@/shared/lib/auth/require-admin';
import { AdminAccessPage } from '@/views/admin-access';

import type { Route } from './+types/admin-access';

/** 누구에게 무엇을 보여줄지 정하는 권한 화면입니다. */
export const loader = async () => {
  await requireAdmin();

  return getAdminGalleryData();
};

const AdminAccessRoute = ({ loaderData }: Route.ComponentProps) => (
  <AdminAccessPage {...loaderData} />
);

export default AdminAccessRoute;
