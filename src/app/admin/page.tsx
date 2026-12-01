import type { Metadata } from 'next';
import React from 'react';

import {
  getAdminArticles,
  getAdminTopArticles,
} from '@/entities/article/api/list/get-admin-articles';
import { getAdminGoogleArticleTraffic } from '@/entities/article/api/list/get-admin-google-article-traffic';
import type { AdminGoogleArticleTraffic } from '@/entities/article/model/types';
import { getEditorDraftSummaries } from '@/entities/editor/api/editor-read';
import { readGalleryStateForAdmin } from '@/entities/gallery/api/gallery-store';
import { getAdminPdfDownloadLogs } from '@/entities/pdf-file/api/get-admin-pdf-download-logs';
import { buildAdminPath } from '@/features/admin-session';
import { getTicketStatus } from '@/features/manage-gallery/model/ticket-status';
import { requireAdmin } from '@/shared/lib/auth/require-admin';
import { AdminAnalyticsPage } from '@/views/admin-analytics';
import {
  countRecentDownloads,
  summarizeArticles,
} from '@/views/admin-analytics/model/summarize-dashboard';

export const metadata: Metadata = {
  robots: {
    follow: false,
    index: false,
  },
};

const PDF_LOG_LIMIT = 100;

const FALLBACK_GOOGLE_ARTICLE_TRAFFIC: AdminGoogleArticleTraffic = {
  daily: [],
  items: [],
  message: 'Google 아티클 유입 데이터를 불러오지 못했습니다.',
  status: 'error',
};

/**
 * 한 곳을 불러오지 못해도 나머지는 보여주도록, 실패하면 기록하고 대신할 값을 씁니다.
 */
const loadOr = <T,>(name: string, request: Promise<T>, fallback: T): Promise<T> =>
  request.catch(error => {
    console.error(`[admin] ${name} failed`, error);

    return fallback;
  });

/**
 * 관리자 보호 페이지 엔트리입니다.
 */
const AdminRoute = async () => {
  await requireAdmin();

  const now = Date.now();

  const [articles, topArticles, pdfLogs, googleArticleTraffic, drafts, tickets] = await Promise.all(
    [
      loadOr('getAdminArticles', getAdminArticles({ limit: 100 }), []),
      loadOr('getAdminTopArticles', getAdminTopArticles({ limit: 5 }), []),
      loadOr('getAdminPdfDownloadLogs', getAdminPdfDownloadLogs({ limit: PDF_LOG_LIMIT }), []),
      loadOr(
        'getAdminGoogleArticleTraffic',
        getAdminGoogleArticleTraffic({ limit: 5 }),
        FALLBACK_GOOGLE_ARTICLE_TRAFFIC,
      ),
      loadOr('getEditorDraftSummaries', getEditorDraftSummaries(), []),
      loadOr(
        'readGalleryStateForAdmin',
        readGalleryStateForAdmin().then(state => state.tickets),
        [],
      ),
    ],
  );

  return (
    <AdminAnalyticsPage
      articleSummary={summarizeArticles(articles)}
      drafts={drafts}
      // 코드와 서명 키는 이 화면에 필요하지 않으므로 브라우저로 내려보내지 않습니다.
      expiringTickets={tickets
        .filter(ticket => getTicketStatus(ticket, now) === 'expiring')
        .map(({ expiresOn, expiresTime, id, label }) => ({ expiresOn, expiresTime, id, label }))}
      googleArticleTraffic={googleArticleTraffic}
      now={now}
      pdfDownloadCount={countRecentDownloads(pdfLogs, { limit: PDF_LOG_LIMIT, now })}
      pdfLogs={pdfLogs.slice(0, 20)}
      signOutRedirectPath={buildAdminPath({ section: 'login' })}
      topArticles={topArticles}
    />
  );
};

export default AdminRoute;
