import React from 'react';

import type { AdminConsoleSection } from '@/widgets/admin-console/model/navigation-config';
import { AdminConsoleFrame } from '@/widgets/admin-console/ui/admin-console-frame';
import {
  AdminConsolePage,
  type AdminConsolePageProps,
} from '@/widgets/admin-console/ui/admin-console-page';

type AdminConsoleShellProps = AdminConsolePageProps & {
  activeSection: AdminConsoleSection;
  signOutRedirectPath: string;
};

/**
 * 틀과 화면을 함께 그립니다. 공용 틀의 바깥에 있는 편집 화면에서만 씁니다.
 */
export const AdminConsoleShell = ({
  activeSection: _activeSection,
  signOutRedirectPath,
  ...pageProps
}: AdminConsoleShellProps) => (
  <AdminConsoleFrame signOutRedirectPath={signOutRedirectPath}>
    <AdminConsolePage {...pageProps} />
  </AdminConsoleFrame>
);
