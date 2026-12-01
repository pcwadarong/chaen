import type { Metadata } from 'next';
import React from 'react';

import { buildAdminPath } from '@/features/admin-session';
import { requireAdmin } from '@/shared/lib/auth/require-admin';
import { AdminAnalyticsPage } from '@/views/admin-analytics';
import { getDashboardPageData } from '@/views/admin-analytics/model/get-dashboard-page-data';

export const metadata: Metadata = {
  robots: {
    follow: false,
    index: false,
  },
};

/**
 * 관리자 보호 페이지 엔트리입니다.
 */
const AdminRoute = async () => {
  await requireAdmin();

  return (
    <AdminAnalyticsPage
      {...await getDashboardPageData()}
      signOutRedirectPath={buildAdminPath({ section: 'login' })}
    />
  );
};

export default AdminRoute;
