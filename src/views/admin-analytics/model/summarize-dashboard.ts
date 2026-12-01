import type { AdminArticleListItem } from '@/entities/article/model/types';
import type { GalleryTicket } from '@/entities/gallery/model/schema';
import type { PdfFileDownloadLog } from '@/entities/pdf-file/model/types';
import { getTicketStatus } from '@/features/manage-gallery/model/ticket-status';
import { isPubliclyVisible } from '@/shared/lib/content/public-content';

export type ExpiringTicket = Pick<GalleryTicket, 'expiresOn' | 'expiresTime' | 'id' | 'label'>;

const PERIOD_MS = 28 * 24 * 60 * 60 * 1000;

/**
 * 최근 28일 동안의 PDF 다운로드 수입니다.
 * 읽어온 기록이 모두 기간 안이면 더 있을 수 있어, 읽어온 만큼 이상이라고 적습니다.
 */
export const countRecentDownloads = (
  logs: readonly Pick<PdfFileDownloadLog, 'created_at'>[],
  { limit, now }: { limit: number; now: number },
): string => {
  const count = logs.filter(({ created_at }) => now - Date.parse(created_at) <= PERIOD_MS).length;

  return count >= limit ? `${limit}+` : String(count);
};

/**
 * 글 전체의 조회수를 더하고, 방문자가 지금 볼 수 있는 글의 수를 셉니다.
 */
export const summarizeArticles = (
  articles: readonly Pick<AdminArticleListItem, 'publish_at' | 'view_count' | 'visibility'>[],
  now: number,
) => ({
  publicCount: articles.filter(article => isPubliclyVisible(article, now)).length,
  viewCount: articles.reduce((sum, { view_count }) => sum + (view_count ?? 0), 0),
});

/**
 * 곧 만료되는 코드만 고르고, 화면에 필요한 값만 남깁니다. 코드 값과 서명 키는 남기지 않습니다.
 */
export const pickExpiringTickets = (
  tickets: readonly GalleryTicket[],
  now: number,
): ExpiringTicket[] =>
  tickets
    .filter(ticket => getTicketStatus(ticket, now) === 'expiring')
    .map(({ expiresOn, expiresTime, id, label }) => ({ expiresOn, expiresTime, id, label }));

/**
 * 눈금의 끝을 읽기 쉬운 수로 올립니다. 값이 모두 0이어도 선이 바닥에 놓이도록 1을 씁니다.
 */
export const getNiceMax = (values: readonly number[]): number => {
  const max = Math.max(1, ...values);
  const unit = 10 ** Math.floor(Math.log10(max));

  return unit * ([1, 2, 3, 4, 5, 6, 8, 10].find(step => step * unit >= max) ?? 10);
};
