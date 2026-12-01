import { getAdminArticleStats } from '@/entities/article/api/list/get-admin-article-stats';
import { getAdminTopArticles } from '@/entities/article/api/list/get-admin-articles';
import { getAdminGoogleArticleTraffic } from '@/entities/article/api/list/get-admin-google-article-traffic';
import type { AdminGoogleArticleTraffic } from '@/entities/article/model/types';
import { getEditorDraftSummaries } from '@/entities/editor/api/editor-read';
import { readGalleryStateForAdmin } from '@/entities/gallery/api/gallery-store';
import { getAdminPdfDownloadLogs } from '@/entities/pdf-file/api/get-admin-pdf-download-logs';
import {
  countRecentDownloads,
  pickExpiringTickets,
  summarizeArticles,
} from '@/views/admin-analytics/model/summarize-dashboard';

import 'server-only';

const TOP_ARTICLE_LIMIT = 5;
const PDF_LOG_LIMIT = 100;
const PDF_LOG_SHOWN_COUNT = 20;

const FALLBACK_GOOGLE_ARTICLE_TRAFFIC: AdminGoogleArticleTraffic = {
  daily: null,
  items: [],
  message: 'Google 아티클 유입 데이터를 불러오지 못했습니다.',
  status: 'error',
};

/**
 * 한 곳을 불러오지 못해도 나머지는 보여주도록, 실패하면 기록하고 대신할 값을 씁니다.
 */
const loadOr = <T, F>(name: string, request: Promise<T>, fallback: F): Promise<F | T> =>
  request.catch((error: unknown) => {
    console.error(`[admin] ${name} failed`, error);

    return fallback;
  });

/**
 * 대시보드에 필요한 값을 모읍니다. 코드 값과 서명 키는 여기서 걸러 브라우저로 내려보내지 않습니다.
 * 합계를 낼 수 없으면 0으로 보이지 않도록 `null`을 돌려줍니다.
 */
export const getDashboardPageData = async (now = Date.now()) => {
  const [articleStats, topArticles, pdfLogs, googleArticleTraffic, drafts, tickets] =
    await Promise.all([
      loadOr('getAdminArticleStats', getAdminArticleStats(), null),
      loadOr('getAdminTopArticles', getAdminTopArticles({ limit: TOP_ARTICLE_LIMIT }), []),
      loadOr('getAdminPdfDownloadLogs', getAdminPdfDownloadLogs({ limit: PDF_LOG_LIMIT }), null),
      loadOr(
        'getAdminGoogleArticleTraffic',
        getAdminGoogleArticleTraffic({ limit: TOP_ARTICLE_LIMIT }),
        FALLBACK_GOOGLE_ARTICLE_TRAFFIC,
      ),
      loadOr('getEditorDraftSummaries', getEditorDraftSummaries(), []),
      loadOr(
        'readGalleryStateForAdmin',
        readGalleryStateForAdmin().then(state => state.tickets),
        [],
      ),
    ]);

  return {
    articleSummary: articleStats && summarizeArticles(articleStats, now),
    drafts,
    expiringTickets: pickExpiringTickets(tickets, now),
    googleArticleTraffic,
    now,
    pdfDownloadCount: pdfLogs && countRecentDownloads(pdfLogs, { limit: PDF_LOG_LIMIT, now }),
    pdfLogs: (pdfLogs ?? []).slice(0, PDF_LOG_SHOWN_COUNT),
    topArticles,
  };
};
