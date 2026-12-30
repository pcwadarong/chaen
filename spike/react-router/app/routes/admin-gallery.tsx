import { redirect } from 'react-router';

import { getAdminGalleryData } from '@/features/manage-gallery/api/get-admin-gallery-data';
import { requireAdmin } from '@/shared/lib/auth/require-admin';
import { AdminGalleryPage } from '@/views/admin-gallery';

import { keepOnSearchChange } from '../should-revalidate';

import type { Route } from './+types/admin-gallery';

/** 관리자 갤러리입니다. 작품과 사진만 다룹니다. */
export const loader = async ({ request }: Route.LoaderArgs) => {
  await requireAdmin();

  // 코드는 권한 화면으로 옮겼습니다. 저장해 둔 예전 주소도 같은 자리로 보냅니다.
  if (new URL(request.url).searchParams.get('view') === 'codes') throw redirect('/admin/access');

  return getAdminGalleryData();
};

export const shouldRevalidate = keepOnSearchChange;

const AdminGalleryRoute = ({ loaderData }: Route.ComponentProps) => (
  <AdminGalleryPage {...loaderData} />
);

export default AdminGalleryRoute;
