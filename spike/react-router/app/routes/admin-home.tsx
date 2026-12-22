import { requireAdmin } from '@/shared/lib/auth/require-admin';
import { getDashboardPageData } from '@/views/admin-analytics/model/get-dashboard-page-data';
import { AdminAnalyticsPage } from '@/views/admin-analytics/ui/admin-analytics-page';

import type { Route } from './+types/admin-home';

/**
 * 관리자 대시보드입니다. 갤러리 코드, PDF 기록, Google 유입은 아직 옮기지 않아
 * 각자 실패를 기록하고 빈 값으로 보입니다(get-dashboard-page-data의 loadOr).
 */
export const loader = async () => {
  await requireAdmin();

  return getDashboardPageData();
};

const AdminHome = ({ loaderData }: Route.ComponentProps) => <AdminAnalyticsPage {...loaderData} />;

export default AdminHome;
