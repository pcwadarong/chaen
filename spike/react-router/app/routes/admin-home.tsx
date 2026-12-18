import { buildAdminPath } from '@/features/admin-session';
import { requireAdmin } from '@/shared/lib/auth/require-admin';
import { AdminConsoleFrame } from '@/widgets/admin-console';

/** 관리자가 아니면 로그인 화면으로 보냅니다. */
export const loader = async () => {
  await requireAdmin();

  return null;
};

/** 관리자 화면 자리입니다. 글·프로젝트 관리와 대시보드는 다음 단계에서 이 틀 안으로 옮깁니다. */
const AdminHome = () => (
  <AdminConsoleFrame signOutRedirectPath={buildAdminPath({ section: 'login' })}>
    <p>관리자로 로그인했습니다.</p>
  </AdminConsoleFrame>
);

export default AdminHome;
