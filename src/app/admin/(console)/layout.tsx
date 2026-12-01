import React, { type ReactNode } from 'react';

import { buildAdminPath } from '@/features/admin-session';
import { AdminConsoleFrame } from '@/widgets/admin-console';

/**
 * 관리자 목록 화면들이 함께 쓰는 틀입니다. 화면을 옮겨도 사이드바를 다시 그리지 않습니다.
 * 이 틀은 화면끼리 옮길 때 다시 실행되지 않으므로, 권한은 각 페이지가 확인합니다.
 */
const AdminConsoleLayout = ({ children }: Readonly<{ children: ReactNode }>) => (
  <AdminConsoleFrame signOutRedirectPath={buildAdminPath({ section: 'login' })}>
    {children}
  </AdminConsoleFrame>
);

export default AdminConsoleLayout;
