import { redirect } from 'react-router';

import { buildAdminPath } from '@/features/admin-session/model/admin-path';
import { requireAdmin } from '@/shared/lib/auth/require-admin';

/** 예전 분석 주소입니다(src/app/admin/analytics/page.tsx와 같습니다). 대시보드로 보냅니다. */
export const loader = async () => {
  await requireAdmin();

  return redirect(buildAdminPath({}));
};
