import { Outlet } from 'react-router';

import { buildAdminPath } from '@/features/admin-session';
import { AdminConsoleFrame } from '@/widgets/admin-console';

/**
 * 관리자 목록 화면들이 함께 쓰는 틀입니다(src/app/admin/(console)/layout.tsx와 같습니다).
 * 화면끼리 옮겨도 이 틀의 loader는 다시 돌지 않을 수 있어, 권한은 각 화면의 loader가 확인합니다.
 */
const AdminConsoleLayout = () => (
  <AdminConsoleFrame signOutRedirectPath={buildAdminPath({ section: 'login' })}>
    <Outlet />
  </AdminConsoleFrame>
);

export default AdminConsoleLayout;
